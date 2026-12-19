// The one way this tool prints a JSON line. JSON.stringify leaves the C1 controls and the
// line, paragraph and bidirectional-text characters as they are; on a terminal they can move
// the cursor or reorder the text. They are written as \uXXXX escapes, which is still JSON.
// SPDX-License-Identifier: Apache-2.0

const RISKY = /[\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;

export const safeJson = (x: unknown): string =>
  JSON.stringify(x).replace(RISKY, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
