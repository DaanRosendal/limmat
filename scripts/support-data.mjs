// The one reader of docs/support.json, shared by the README generator and the demo build.
// Rows are shown best first (supported, partial, not yet, will not). Inside a status they keep the file's order.
import { readFileSync } from 'node:fs';

export const LABEL = { supported: 'Supported', partial: 'Partial', 'not-yet': 'Not yet', wont: 'Will not' };
const ORDER = Object.keys(LABEL);

export const sections = JSON.parse(readFileSync('test/fixtures/commonmark-sections.json', 'utf8'));

export const rows = JSON.parse(readFileSync('docs/support.json', 'utf8'))
  .map((r, i) => ({ r, i }))
  .sort((a, b) => ORDER.indexOf(a.r.status) - ORDER.indexOf(b.r.status) || a.i - b.i)
  .map(({ r }) => r);

// The CommonMark examples limmat fails on purpose, grouped by reason, each with a test that shows the behavior.
export const deliberate = JSON.parse(readFileSync('docs/deliberate.json', 'utf8'));
export const knownFailures = JSON.parse(readFileSync('test/fixtures/commonmark-known-failures.json', 'utf8'));
const examples = JSON.parse(readFileSync('test/fixtures/commonmark-spec.json', 'utf8'));
const why = new Map(deliberate.flatMap((d) => d.examples.map((n) => [n, d])));

/** The reasons for a row's failing CommonMark examples, with the examples each covers, and the failing examples with no reason. */
export function specReasons(r) {
  const failing = examples.filter((e) => r.cm?.includes(e.section) && knownFailures.includes(e.example)).map((e) => e.example);
  const reasons = [];
  for (const n of failing) {
    const d = why.get(n);
    if (!d) continue;
    let g = reasons.find((x) => x.reason === d.reason);
    if (!g) reasons.push((g = { reason: d.reason, examples: [] }));
    g.examples.push(n);
  }
  return { reasons, unexplained: failing.filter((n) => !why.has(n)) };
}

/** Passing and total CommonMark examples for a row, or null when the row cites no sections. A missing section counts as 0. */
export function specCounts(r) {
  if (!r.cm?.length) return null;
  let pass = 0;
  let total = 0;
  for (const name of r.cm) {
    pass += sections[name]?.pass ?? 0;
    total += sections[name]?.total ?? 0;
  }
  return { pass, total };
}
