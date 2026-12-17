// The one-page summary of an answer to a proof request, for a lawyer, an examiner or a court
// (proof-request.ts; the pattern of evidence/examiner.ts EXAMINER-SUMMARY.html): what is proved,
// what isn't, the transactions, and how to check it without VeilCore. Written in the check page's
// language from what that page found in this browser; it checks nothing when opened.
//
// Text only: the file has no script, loads nothing and links nowhere (its Content-Security-Policy
// forbids scripts and every request), and every value in it is HTML-escaped here, so a
// requester's name or a lab's can never become markup.
// SPDX-License-Identifier: Apache-2.0

/**
 * Every character that could start markup or end an attribute, as an entity; every control or
 * format character as a space. The same rule as evidence/examiner.ts escapeHtml, kept here so the
 * check page doesn't load the evidence bundle's code.
 */
export const escapeHtml = (v: unknown): string =>
  String(v)
    .replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ')
    .replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);

export const REQUEST_SUMMARY_FILE = 'REQUEST-ANSWER-SUMMARY.html';

export type SummaryRow = { readonly label: string; readonly value: string; readonly mono?: boolean };

/** Everything the summary says, already in the reader's language (the check page words it). */
export type RequestSummary = {
  readonly lang: string;
  readonly title: string;
  /** "Built, not yet run on Midnight's main network", or that it has. */
  readonly status: string;
  /** When and where it was made, and that it is a printout. */
  readonly made: string;
  /** The check page's top line, as it was when the file was made. */
  readonly result: string;
  readonly provedTitle: string;
  /** Only what was proved; empty when not every check passed, and then `notProved` is said. */
  readonly proved: readonly string[];
  readonly notProved: string;
  /** Said on a test network: practice data. */
  readonly practice?: string;
  readonly checkedTitle: string;
  /** Every check with its mark, passed or failed. */
  readonly checked: readonly string[];
  readonly notTitle: string;
  readonly not: readonly string[];
  readonly txTitle: string;
  readonly txs: readonly SummaryRow[];
  readonly requestTitle: string;
  readonly request: readonly SummaryRow[];
  readonly verifyTitle: string;
  readonly verify: readonly string[];
  /** The request's sealed fields, as the link carries them: recompute its proof code from these. */
  readonly fieldsTitle: string;
  readonly fields: string;
};

const list = (items: readonly string[], ordered = false) =>
  `<${ordered ? 'ol' : 'ul'}>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`;

const rows = (r: readonly SummaryRow[]) =>
  `<table>${r
    .map(
      (x) =>
        `<tr><th scope="row">${escapeHtml(x.label)}</th><td${x.mono ? ' class="m"' : ''}>${escapeHtml(x.value)}</td></tr>`,
    )
    .join('')}</table>`;

/** The summary as one self-contained HTML file. */
export const requestSummaryHtml = (s: RequestSummary): string =>
  [
    '<!doctype html>',
    `<html lang="${escapeHtml(s.lang)}">`,
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(s.title)}</title>`,
    '<style>',
    '@page{size:auto;margin:12mm}',
    'body{font:10.5pt/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#111;background:#fff;max-width:760px;margin:0 auto;padding:16px}',
    'h1{font-size:15pt;margin:0 0 4px}h2{font-size:11pt;margin:12px 0 4px;border-bottom:1px solid #999}',
    'p,li{margin:2px 0}ul,ol{margin:2px 0;padding-left:18px}',
    'table{border-collapse:collapse;width:100%}th{text-align:left;font-weight:600;padding:1px 8px 1px 0;vertical-align:top;width:34%}td{padding:1px 0;vertical-align:top}',
    'body{overflow-wrap:anywhere}ul.c{list-style:none;padding-left:0}',
    '@media (max-width:600px){th,td{display:block;width:auto;padding-right:0}td{margin-bottom:4px}}',
    '.m{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:8.5pt;word-break:break-all}',
    '.r{font-weight:700;font-size:11.5pt;margin:6px 0}.s{color:#333}pre{white-space:pre-wrap;word-break:break-all;font-size:7.5pt;margin:2px 0}',
    '</style>',
    '</head>',
    '<body>',
    `<h1>${escapeHtml(s.title)}</h1>`,
    `<p class="s">${escapeHtml(s.status)}</p>`,
    `<p class="s">${escapeHtml(s.made)}</p>`,
    `<p class="r">${escapeHtml(s.result)}</p>`,
    ...(s.practice ? [`<p class="r">${escapeHtml(s.practice)}</p>`] : []),
    `<h2>${escapeHtml(s.provedTitle)}</h2>`,
    s.proved.length ? list(s.proved) : `<p>${escapeHtml(s.notProved)}</p>`,
    `<h2>${escapeHtml(s.checkedTitle)}</h2>`,
    `<ul class="c">${s.checked.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`,
    `<h2>${escapeHtml(s.notTitle)}</h2>`,
    list(s.not),
    `<h2>${escapeHtml(s.requestTitle)}</h2>`,
    rows(s.request),
    `<h2>${escapeHtml(s.txTitle)}</h2>`,
    rows(s.txs),
    `<h2>${escapeHtml(s.verifyTitle)}</h2>`,
    list(s.verify, true),
    `<h2>${escapeHtml(s.fieldsTitle)}</h2>`,
    `<pre>${escapeHtml(s.fields)}</pre>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
