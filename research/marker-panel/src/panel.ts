// The panel definition: the published document that says which loci a panel has, which allele
// bins each locus can be called into, and the rules two records on the panel are compared by.
// A record names its panel by id, version and the digest of this document; a verifier takes the
// document from its publisher and recomputes the digest (like a field schema, SPEC 4.5).
//
// RESEARCH DRAFT. The example panel below is invented: not a real panel, not adopted by any body.
// SPDX-License-Identifier: Apache-2.0

import { type FieldSchema, canonicalise } from "../../../contract/src/field-schema.ts";
import { hex, isOneLine, sha256 } from "./util.ts";

export const PANEL_FORMAT = "veilcore/marker-panel-def/v1";
/** The payload type a signed panel definition carries (DSSE), distinct from a statement's so one cannot be read as the other. */
export const PANEL_PAYLOAD_TYPE = "application/vnd.veilcore.marker-panel-def.v1+json";

export type Locus = {
  slot: number;
  /** Upper-case letters and digits, at most 16. */
  name: string;
  /** The fluorescent dye the locus's primer carries (for example 6FAM), upper-case letters and digits, at most 16. Peaks of other dyes are not this locus. */
  dye: string;
  /** Length of the repeat unit in bases (2 for a dinucleotide SSR). */
  repeat: number;
  /**
   * The closest two neighbouring bins of this locus may be, in thousandths of a base: from two windows up to one repeat.
   * A locus whose kit reports microvariants one base from the allele they come from declares it here (for a 2-base repeat,
   * 1000), and that is the whole cost: the panel's `maxShiftMilli` must then be under half of it, so a locus with one-base
   * microvariants allows a ladder shift of under 0.5 base, not under 1 base. Nothing makes a bin absent silently: a panel
   * with bins closer than this is refused, and a panel that wants closer bins says so here.
   */
  minSpacingMilli: number;
  /** The bins of the allelic ladder, ascending by name and by expected size. */
  bins: Bin[];
};

/**
 * One bin of the allelic ladder. The NAME is the allele code a record carries (a whole number, 1 to 1023: for a plain
 * kit its size in bases, for a kit with microvariants whatever the panel's owner says, for example 121 for
 * "12.1"). The EXPECTED SIZE is where the ladder's peak for this bin is expected to run on the panel's reference
 * platform, in thousandths of a base, and is NOT the name times 1000: real kits report bins at sizes such as 233.34
 * (dye, polymer and size standard move them). A run's ladder is compared with the expected size (`ladderShiftMilli`).
 */
export type Bin = { name: number; expectedMilli: number };

export type PanelDef = {
  format: typeof PANEL_FORMAT;
  id: string;
  version: string;
  publisher: string;
  status: "example" | "draft" | "adopted";
  organism: string;
  /** Names the published primer sequences (and their dye labels) the loci are amplified with. Two labs on other primers do not produce the same sizes. */
  primerSet: string;
  kind: "ssr";
  /**
   * Half-width of a bin, in thousandths of a base: 500 is plus or minus 0.5 base. The window is half-open: [size - w, size + w).
   * Sizes are LADDER-RELATIVE: a peak is compared with where the allelic ladder's own peak for that bin ran in the same run
   * (see `callLocus`), not with the bin's expected size taken as a fixed number.
   */
  windowMilli: number;
  /**
   * The most a ladder peak may sit from its bin's EXPECTED size, in thousandths of a base. A run whose
   * ladder is further out than this is not called: every locus whose ladder is out is absent. Because
   * the window follows the ladder, an unbounded shift could put a peak into the wrong bin (a ladder
   * mislabelled by one repeat looks like a clean shift of one repeat); the bound must be under half of
   * every locus's `minSpacingMilli` (so under half a repeat), so that such a mislabel is always out of bound.
   * This is also the whole of what a different instrument may move the sizes by: a platform whose ladder
   * runs further from the expected sizes than this is not on the panel (section 1.3 of the spec).
   */
  maxShiftMilli: number;
  /** Bits an allele code needs when packed for the comparison engine. */
  alleleBits: 10;
  /**
   * How a record's calls were calibrated. v1 has one kind that can be called: `allelic-ladder`, a ladder
   * run with the sample. `reference-dna` is reserved for a later version and a v1 definition that says it
   * is refused (a call needs a per-bin ladder, `callLocus`).
   */
  calibration: { kind: "allelic-ladder" | "reference-dna"; id: string };
  loci: Locus[];
  /** "Same" is: at least `minPresent` loci present in both records and at most `maxDiffering` of them differ. */
  same: { maxDiffering: number; minPresent: number };
  /** "Different" is: at least `minPresent` loci present in both and at least `minDiffering` of them differ. */
  different: { minDiffering: number; minPresent: number };
  /** How many bins a call may be off by and still count as equal. Always 0 in v1: bins are the tolerance. */
  binTolerance: 0;
};

const KEYS = [
  "format", "id", "version", "publisher", "status", "organism", "primerSet", "kind", "windowMilli", "maxShiftMilli", "alleleBits",
  "calibration", "loci", "same", "different", "binTolerance",
].sort();

const isInt = (n: unknown, lo: number, hi: number): n is number => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
const sameKeys = (o: object, want: string[]): boolean => {
  const k = Object.keys(o).sort();
  return k.length === want.length && k.every((x, i) => x === [...want].sort()[i]);
};

/** Why this panel definition is refused, or undefined. */
export const refusePanel = (p: unknown): string | undefined => {
  if (!p || typeof p !== "object" || Array.isArray(p)) return "a panel definition is an object";
  const d = p as Record<string, unknown>;
  if (!sameKeys(d, KEYS)) return "a panel definition has exactly its published fields";
  if (d.format !== PANEL_FORMAT) return "not a marker-panel-def/v1 document";
  for (const k of ["id", "version", "publisher", "organism", "primerSet"]) if (!isOneLine(d[k], 120)) return `${k} is one line of text`;
  if (!/^[a-z0-9][a-z0-9._-]{0,62}$/.test(d.id as string)) return "id is lower-case letters, digits, . _ -";
  if (!["example", "draft", "adopted"].includes(d.status as string)) return "status is example, draft or adopted";
  if (d.kind !== "ssr") return "v1 panels are SSR panels";
  if (!isInt(d.windowMilli, 1, 1000)) return "windowMilli is 1 to 1000";
  if (!isInt(d.maxShiftMilli, 0, 1000)) return "maxShiftMilli is 0 to 1000";
  if (d.alleleBits !== 10) return "alleleBits is 10 in v1";
  if (d.binTolerance !== 0) return "binTolerance is 0 in v1";
  const c = d.calibration as { kind?: unknown; id?: unknown } | null;
  if (!c || typeof c !== "object" || !sameKeys(c, ["kind", "id"]) || !["allelic-ladder", "reference-dna"].includes(c.kind as string) || !isOneLine(c.id, 120))
    return "calibration is { kind, id }";
  if (c.kind === "reference-dna") return "calibration kind reference-dna is not supported in v1: a call needs a per-bin allelic ladder, so only allelic-ladder can be used";
  const loci = d.loci;
  if (!Array.isArray(loci) || loci.length < 1 || loci.length > 16) return "a panel has 1 to 16 loci";
  const names = new Set<string>();
  for (const [i, l] of loci.entries()) {
    if (!l || typeof l !== "object" || !sameKeys(l, ["slot", "name", "dye", "repeat", "minSpacingMilli", "bins"])) return `locus ${i} has exactly slot, name, dye, repeat, minSpacingMilli, bins`;
    const x = l as Locus;
    if (x.slot !== i) return `locus ${i} is in slot ${i}, in order`;
    if (typeof x.name !== "string" || !/^[A-Z0-9]{1,16}$/.test(x.name) || names.has(x.name)) return `locus ${i} has a name of 1 to 16 capitals or digits, not used twice`;
    names.add(x.name);
    if (typeof x.dye !== "string" || !/^[A-Z0-9]{1,16}$/.test(x.dye)) return `locus ${i} has a dye of 1 to 16 capitals or digits`;
    if (!isInt(x.repeat, 1, 6)) return `locus ${i}: repeat is 1 to 6`;
    // The spacing a locus declares: at least two windows (so windows never overlap), at most one repeat, and above twice the shift bound.
    if (!isInt(x.minSpacingMilli, 2 * (d.windowMilli as number), x.repeat * 1000)) return `locus ${i}: minSpacingMilli is from two windows (${2 * (d.windowMilli as number)}) to one repeat (${x.repeat * 1000})`;
    if (2 * (d.maxShiftMilli as number) >= x.minSpacingMilli) return `locus ${i}: maxShiftMilli must be under half of the locus's minSpacingMilli (${x.minSpacingMilli}), or a ladder mislabelled by one bin would look like a clean shift`;
    if (!Array.isArray(x.bins) || x.bins.length < 1 || x.bins.length > 64) return `locus ${i}: 1 to 64 bins`;
    for (const [j, b] of x.bins.entries()) {
      if (!b || typeof b !== "object" || !sameKeys(b, ["name", "expectedMilli"])) return `locus ${i}: a bin is exactly { name, expectedMilli }`;
      if (!isInt(b.name, 1, 1023)) return `locus ${i}: a bin's name is a whole number from 1 to 1023`;
      if (!isInt(b.expectedMilli, 1000, 2_000_000)) return `locus ${i}: a bin's expected size is a whole number of thousandths of a base, from 1000 to 2000000`;
      if (j > 0 && b.name <= x.bins[j - 1].name) return `locus ${i}: bin names are strictly ascending`;
      // Neighbouring bins are at least the declared spacing apart, which is at least two windows: half-open windows never share a size,
      // and a ladder mislabelled by one BIN is at least that far out, which the shift bound (under half of it) always refuses.
      if (j > 0 && b.expectedMilli - x.bins[j - 1].expectedMilli < x.minSpacingMilli) return `locus ${i}: neighbouring bins are at least minSpacingMilli (${x.minSpacingMilli}) apart, in ascending order of expected size`;
    }
  }
  const n = loci.length;
  const s = d.same as { maxDiffering?: unknown; minPresent?: unknown } | null;
  const f = d.different as { minDiffering?: unknown; minPresent?: unknown } | null;
  if (!s || !sameKeys(s, ["maxDiffering", "minPresent"]) || !isInt(s.maxDiffering, 0, n) || !isInt(s.minPresent, 1, n) || (s.maxDiffering as number) >= (s.minPresent as number))
    return "same is { maxDiffering, minPresent } with maxDiffering below minPresent";
  if (!f || !sameKeys(f, ["minDiffering", "minPresent"]) || !isInt(f.minDiffering, 1, n) || !isInt(f.minPresent, 1, n) || (f.minDiffering as number) > (f.minPresent as number))
    return "different is { minDiffering, minPresent } with minDiffering at most minPresent";
  if ((s.maxDiffering as number) >= (f.minDiffering as number)) return "maxDiffering is below minDiffering: between them the answer is neither";
  return undefined;
};

/** The panel's digest: SHA-256 of its canonical JSON. A record names its panel by this. */
export const panelDigest = (p: PanelDef): string => {
  const why = refusePanel(p);
  if (why) throw new Error(`panel definition refused: ${why}`);
  return hex(sha256(canonicalise(p)));
};

/**
 * The SPEC 4.5 field schema a record on this panel is sealed under. One comparable allele-pair
 * slot per locus; k is the panel's `different.minDiffering`, so the threshold is the panel
 * owner's and is inside the schema id. The title carries the panel digest, so the schema id
 * commits to the whole panel definition.
 */
export const schemaOf = (p: PanelDef): FieldSchema => ({
  id: `veilcore/marker-panel/${p.id}/${p.version}`,
  title:
    `Marker panel ${p.id} version ${p.version}: one allele pair per locus, each allele the bin code of the panel's ladder ` +
    `(smaller first), a locus not called left absent. Panel definition digest ${panelDigest(p)}. ` +
    `Published by ${p.publisher}.`,
  slots: p.loci.map((l) => ({
    slot: l.slot,
    path: `loci.${l.name}`,
    type: "text" as const,
    format: "allele-pair" as const,
    comparable: true,
  })),
  k: p.different.minDiffering,
});

/** The ladder of a run that sized everything exactly as the panel expects: each bin's peak at its expected size. */
export const expectedLadder = (bins: readonly Bin[]): number[] => bins.map((b) => b.expectedMilli);

/**
 * How far this run's ladder sits from the bins' expected sizes: the largest distance between a
 * ladder peak and its bin, in thousandths of a base, or null when the ladder cannot be used. A ladder
 * cannot be used when it is missing, is not one whole, non-negative size per bin (a bin whose peak
 * was not seen is `null`, or the list is short), or has two peaks closer than two windows (the
 * windows would overlap). Never throws: an unusable ladder is a value, so the lab's code cannot
 * turn it into a crash or, worse, a guess.
 */
export const ladderShiftMilli = (bins: readonly Bin[], ladderMilli: unknown, windowMilli: number): number | null => {
  if (!Array.isArray(ladderMilli) || ladderMilli.length !== bins.length) return null;
  let worst = 0;
  for (const [j, c] of ladderMilli.entries()) {
    if (typeof c !== "number" || !Number.isInteger(c) || c < 0) return null;
    if (j > 0 && c - (ladderMilli[j - 1] as number) < 2 * windowMilli) return null;
    worst = Math.max(worst, Math.abs(c - bins[j].expectedMilli));
  }
  return worst;
};

/**
 * Put one measured peak into a bin: the bin whose window holds the size, or null (off the ladder).
 * Sizes are in thousandths of a base so that no floating point is involved. `ladderMilli` is where
 * the allelic ladder's peak for each bin ran IN THIS RUN (same order as `bins`; `null` for a peak
 * that was not seen). It is required: there is no fall-back to the expected sizes (an exact run passes
 * `expectedLadder`). A window is centred on the ladder peak, so a run that sizes everything 0.8
 * bases above the expected sizes still calls correctly, because the ladder ran 0.8 bases high with it. The call is
 * null, never a nearest-bin guess, when the ladder is missing or unusable (`ladderShiftMilli`) or
 * sits further than `maxShiftMilli` from the expected sizes.
 */
export const binOf = (sizeMilli: number, bins: readonly Bin[], windowMilli: number, ladderMilli: unknown, maxShiftMilli: number): number | null => {
  if (!Number.isInteger(sizeMilli) || sizeMilli < 0) throw new Error("a size is a whole number of thousandths of a base");
  const shift = ladderShiftMilli(bins, ladderMilli, windowMilli);
  if (shift === null || shift > maxShiftMilli) return null;
  const centres = ladderMilli as number[];
  for (const [j, b] of bins.entries()) if (centres[j] - windowMilli <= sizeMilli && sizeMilli < centres[j] + windowMilli) return b.name;
  return null;
};

/**
 * What the lab reports for one locus from its peaks: an allele pair of bin codes, smaller first,
 * or null when the locus is not read cleanly. Null, never a nearest-bin guess, when any peak is
 * off the ladder, when there is no peak, when there are more than two, or when this locus's ladder
 * is missing, incomplete, too close together or shifted beyond the panel's bound. The ladder is per
 * locus (each locus's ladder alleles are its own peaks, in its own dye): a locus with a bad ladder
 * is absent and does not make the other loci absent.
 */
export const callLocus = (peaksMilli: readonly number[], bins: readonly Bin[], windowMilli: number, ladderMilli: unknown, maxShiftMilli: number): string | null => {
  if (peaksMilli.length < 1 || peaksMilli.length > 2) return null;
  const codes = peaksMilli.map((s) => binOf(s, bins, windowMilli, ladderMilli, maxShiftMilli));
  if (codes.some((c) => c === null)) return null;
  const [a, b] = (codes as number[]).sort((x, y) => x - y);
  return `${a}/${b ?? a}`;
};

/** An invented 16-locus SSR panel for the vectors and tests. Not a real panel. */
export const EXAMPLE_PANEL: PanelDef = (() => {
  const centres = [233, 182, 201, 157, 315, 140, 224, 199, 262, 175, 290, 135, 150, 301, 212, 189];
  return {
    format: PANEL_FORMAT,
    id: "example-ssr16",
    version: "0.1",
    publisher: "EXAMPLE ONLY, invented for research: not a real panel and not adopted by any body",
    status: "example",
    organism: "EXAMPLE plant (no real species is meant)",
    primerSet: "EXAMPLE primer set, invented: no real primers are named",
    kind: "ssr",
    windowMilli: 500,
    // PROVISIONAL, invented: 0.8 base, under half of the example's two-base repeat. A real panel's owner sets it from ladder data.
    maxShiftMilli: 800,
    alleleBits: 10,
    calibration: { kind: "allelic-ladder", id: "EXAMPLE ladder, invented" },
    loci: centres.map((c, i) => {
      const dye = ["6FAM", "VIC", "NED", "PET"][i % 4];
      // Invented expected sizes that are NOT whole numbers: each dye runs a little off the allele's name, as real kits do
      // (the offsets are made up). The name is the allele code; the expected size is where the ladder peak is expected to run.
      const dyeOffset = { "6FAM": 0, VIC: -330, NED: 270, PET: 140 }[dye] as number;
      return {
        slot: i,
        name: `SSR${String(i + 1).padStart(2, "0")}`,
        dye,
        repeat: 2,
        minSpacingMilli: 2000,
        bins: Array.from({ length: 11 }, (_, j) => ({ name: c - 10 + 2 * j, expectedMilli: (c - 10 + 2 * j) * 1000 + dyeOffset })),
      };
    }),
    // PROVISIONAL numbers, from the independence model in docs/marker-panel-v1.md section 2.4, not from lab data.
    same: { maxDiffering: 2, minPresent: 14 },
    different: { minDiffering: 4, minPresent: 14 },
    binTolerance: 0,
  };
})();
