// Reads a plain marker file (CSV) into the 16 allele pairs the demo's panel form takes.
// RESEARCH DEMO. The panel is the example form in fixtures.ts (16 SSR loci, SSR01 to SSR16);
// it is not a real crop panel and not adopted by any body.
//
//   locus,allele1,allele2        (the header line is optional)
//   SSR01,233,233
//   SSR05,,                      (blank: the marker did not read; counted as absent)
//
// Allele sizes are whole numbers from 1 to 1023 (the demo's binding takes 10 bits). The
// smaller is put first, so "184,180" and "180,184" are the same marker. "180/184" in one
// cell is accepted too. Rows may come in any order; every locus name must be one of the 16;
// none may repeat. Lines starting with # and empty lines are ignored.
// SPDX-License-Identifier: Apache-2.0

export const PANEL_LOCI: readonly string[] = Array.from({ length: 16 }, (_, i) => `SSR${String(i + 1).padStart(2, "0")}`);

const SIZE = /^[1-9][0-9]{0,3}$/;

/** The allele pair of each of the 16 loci in panel order ("a/b", smaller first) or null (absent). Throws with the line number, never the value. */
export const parseMarkers = (text: string): (string | null)[] => {
  const out: (string | null)[] = PANEL_LOCI.map(() => null);
  const seen = new Set<string>();
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) return;
    const cells = line.split(/[,;\t]/).map((c) => c.trim());
    if (/^locus$/i.test(cells[0] ?? "")) return; // header
    const at = `line ${i + 1}`;
    const name = (cells[0] ?? "").toUpperCase();
    const idx = PANEL_LOCI.indexOf(name);
    if (idx < 0) throw new Error(`${at}: the first cell must be a locus name from SSR01 to SSR16`);
    if (seen.has(name)) throw new Error(`${at}: ${name} appears twice`);
    seen.add(name);
    let a: string | undefined;
    let b: string | undefined;
    if (cells.length === 2 && cells[1]?.includes("/")) [a, b] = cells[1].split("/").map((c) => c.trim());
    else if (cells.length === 3) [a, b] = [cells[1], cells[2]];
    else throw new Error(`${at}: expected "locus,allele1,allele2"`);
    if (a === "" && b === "") return; // not read
    if (!a || !b || !SIZE.test(a) || !SIZE.test(b)) throw new Error(`${at}: both allele sizes must be whole numbers from 1 to 1023, or both blank`);
    let [x, y] = [Number(a), Number(b)];
    if (x > 1023 || y > 1023) throw new Error(`${at}: allele sizes go up to 1023`);
    if (x > y) [x, y] = [y, x];
    out[idx] = `${x}/${y}`;
  });
  return out;
};

export const presentCount = (loci: (string | null)[]): number => loci.filter((l) => l !== null).length;
