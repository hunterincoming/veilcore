// Reads LevelDB's files the way someone with a copy of the folder would, for the CLI's tests.
// SPDX-License-Identifier: Apache-2.0
//
// The private-state store is LevelDB (classic-level). Its values reach disk in two places:
// the write-ahead log (*.log), cut into 32 KiB blocks with a 7-byte header at every block
// boundary, and sorted tables (*.ldb, *.sst), whose blocks are Snappy-compressed by default.
// A plain text search of the raw files misses a value split by a log block header, and a
// value in a compressed table (Snappy turns the salt every value starts with into a
// back-reference). So the tests read every value out of both formats, live or deleted, and
// also keep the raw bytes and the decompressed blocks for a text search, so a value is found
// whether or not compression is on and whatever the format around it.
// Formats: https://github.com/google/leveldb/blob/main/doc/log_format.md and table_format.md,
// https://github.com/google/snappy/blob/main/format_description.txt
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const varint = (b: Buffer, at: number): [value: number, next: number] => {
  let value = 0;
  let shift = 0;
  for (let i = at; i < b.length; i++) {
    value += (b[i] & 0x7f) * 2 ** shift;
    if ((b[i] & 0x80) === 0) return [value, i + 1];
    shift += 7;
  }
  throw new Error('truncated varint');
};

/** Snappy's raw block format (what LevelDB writes for a table block marked type 1). */
export const snappyDecompress = (src: Buffer): Buffer => {
  const [length, start] = varint(src, 0);
  const out = Buffer.alloc(length);
  let o = 0;
  let i = start;
  while (i < src.length) {
    const tag = src[i++];
    let len: number;
    let offset: number;
    switch (tag & 3) {
      case 0: {
        len = (tag >> 2) + 1;
        if (len > 60) {
          const bytes = len - 60;
          len = src.readUIntLE(i, bytes) + 1;
          i += bytes;
        }
        src.copy(out, o, i, i + len);
        i += len;
        o += len;
        continue;
      }
      case 1:
        len = ((tag >> 2) & 7) + 4;
        offset = ((tag >> 5) << 8) | src[i++];
        break;
      case 2:
        len = (tag >> 2) + 1;
        offset = src.readUInt16LE(i);
        i += 2;
        break;
      default:
        len = (tag >> 2) + 1;
        offset = src.readUInt32LE(i);
        i += 4;
    }
    if (offset === 0 || offset > o) throw new Error('bad snappy copy');
    for (let k = 0; k < len; k++, o++) out[o] = out[o - offset]; // copies may overlap
  }
  if (o !== length) throw new Error('bad snappy length');
  return out;
};

/** A table block's entries (keys are prefix-shared; values are stored whole). */
const blockEntries = (block: Buffer): Array<{ key: Buffer; value: Buffer }> => {
  const restarts = block.readUInt32LE(block.length - 4);
  const end = block.length - 4 - 4 * restarts;
  const out: Array<{ key: Buffer; value: Buffer }> = [];
  let key = Buffer.alloc(0);
  let i = 0;
  while (i < end) {
    const [shared, a] = varint(block, i);
    const [unshared, b] = varint(block, a);
    const [valueLength, c] = varint(block, b);
    if (shared > key.length || c + unshared + valueLength > end) throw new Error('table entry runs past its block');
    key = Buffer.concat([key.subarray(0, shared), block.subarray(c, c + unshared)]);
    const value = block.subarray(c + unshared, c + unshared + valueLength);
    out.push({ key, value });
    i = c + unshared + valueLength;
  }
  return out;
};

/** A block handle (offset, size) read at `at`. */
const handleAt = (b: Buffer, at: number): { offset: number; size: number; next: number } => {
  const [offset, a] = varint(b, at);
  const [size, next] = varint(b, a);
  return { offset, size, next };
};

/** A table's block, decompressed if it was compressed (the trailer after it: type, then a CRC). */
const tableBlock = (file: Buffer, { offset, size }: { offset: number; size: number }): Buffer => {
  const raw = file.subarray(offset, offset + size);
  const type = file[offset + size];
  if (type === 0) return raw;
  if (type === 1) return snappyDecompress(raw);
  throw new Error(`table block compression ${type} is not read by this scanner`);
};

const TABLE_MAGIC = Buffer.from('57fb808b247547db', 'hex'); // 0xdb4775248b80fb57, little-endian

/** Every block of a sorted table, decompressed, and every value in its data blocks. */
const readTable = (file: Buffer): { blocks: Buffer[]; values: Buffer[] } => {
  if (file.length < 48 || !file.subarray(file.length - 8).equals(TABLE_MAGIC)) throw new Error('not a LevelDB table');
  const meta = handleAt(file, file.length - 48);
  const index = tableBlock(file, handleAt(file, meta.next));
  const blocks = [tableBlock(file, meta), index];
  const values: Buffer[] = [];
  for (const { value: handle } of blockEntries(index)) {
    const block = tableBlock(file, handleAt(handle, 0));
    blocks.push(block);
    for (const { value } of blockEntries(block)) values.push(value);
  }
  return { blocks, values };
};

/**
 * The write-ahead log's records, put back together across block boundaries, and the pieces
 * of a record that was never finished (a FIRST or MIDDLE with no LAST: a torn write).
 */
const logRecords = (file: Buffer): { records: Buffer[]; unfinished: Buffer | undefined } => {
  const BLOCK = 32768;
  const records: Buffer[] = [];
  let pending: Buffer[] = [];
  let i = 0;
  while (i + 7 <= file.length) {
    const left = BLOCK - (i % BLOCK);
    if (left < 7) {
      i += left; // the zeroed trailer of a block
      continue;
    }
    const length = file.readUInt16LE(i + 4);
    const type = file[i + 6];
    const data = file.subarray(i + 7, i + 7 + length);
    i += 7 + length;
    if (type === 1) records.push(data);
    else if (type === 2) pending = [data];
    else if (type === 3) pending.push(data);
    else if (type === 4) {
      pending.push(data);
      records.push(Buffer.concat(pending));
      pending = [];
    }
  }
  return { records, unfinished: pending.length > 0 ? Buffer.concat(pending) : undefined };
};

/** The values a write batch puts (deletions carry none). */
const batchValues = (batch: Buffer): Buffer[] => {
  const values: Buffer[] = [];
  const count = batch.readUInt32LE(8);
  let i = 12;
  for (let n = 0; n < count; n++) {
    if (i >= batch.length) throw new Error('write batch ends before its count');
    const tag = batch[i++];
    if (tag !== 0 && tag !== 1) throw new Error(`write batch entry of kind ${tag}`);
    const [keyLength, a] = varint(batch, i);
    i = a + keyLength;
    if (tag === 1) {
      const [valueLength, b] = varint(batch, i);
      if (b + valueLength > batch.length) throw new Error('write batch value runs past its record');
      values.push(batch.subarray(b, b + valueLength));
      i = b + valueLength;
    }
  }
  return values;
};

const filesUnder = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    const s = statSync(p);
    return s.isDirectory() ? filesUnder(p) : s.isFile() ? [p] : [];
  });

/**
 * Everything in a LevelDB folder (and any folder under it) that could hold a value:
 * `values`, each value read out of a log or table, live or deleted; and `text`, the raw
 * bytes of every file plus every decompressed table block and reassembled log record,
 * for a plain search. A log or table that is not read whole (a table that does not parse, a
 * log record that does not, or a torn record) is still searched as raw bytes, and is named in
 * `fellBack`: in a closed store that list should be empty, and a test can say so, so a
 * parsing fault cannot quietly turn the scanner back into a raw text search.
 */
export const levelDbOnDisk = (dir: string): { values: Buffer[]; text: Buffer[]; fellBack: string[] } => {
  const values: Buffer[] = [];
  const text: Buffer[] = [];
  const fellBack = new Set<string>();
  const unreadable = (e: unknown, file: string): void => {
    // A compression this scanner cannot read is never searched past.
    if (e instanceof Error && e.message.includes('not read by this scanner')) throw e;
    fellBack.add(file);
  };
  for (const file of filesUnder(dir)) {
    const bytes = readFileSync(file);
    text.push(bytes);
    if (/\.(ldb|sst)$/.test(file)) {
      try {
        const table = readTable(bytes);
        text.push(...table.blocks);
        values.push(...table.values);
      } catch (e) {
        unreadable(e, file);
      }
    } else if (/\.log$/.test(file)) {
      const { records, unfinished } = logRecords(bytes);
      for (const record of records) {
        text.push(record);
        try {
          values.push(...batchValues(record)); // one bad record does not drop the ones after it
        } catch (e) {
          unreadable(e, file);
        }
      }
      if (unfinished !== undefined) {
        text.push(unfinished);
        fellBack.add(file);
      }
    }
  }
  return { values, text, fellBack: [...fellBack] };
};
