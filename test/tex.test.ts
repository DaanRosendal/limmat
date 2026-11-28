// closeTex() turns partial tex into tex a math library can draw, for formulas that are still streaming.
import { describe, expect, it } from 'vitest';
import { closeTex } from '../src/tex';

describe('closeTex', () => {
  const cases: [string, string, string][] = [
    ['complete tex is unchanged', 'x^2 + \\frac{a}{b}', 'x^2 + \\frac{a}{b}'],
    ['an open brace is closed', '\\text{ab', '\\text{ab}'],
    ['a missing fraction argument is empty', '\\frac{a}', '\\frac{a}{}'],
    ['an open first argument closes and the second is empty', '\\frac{\\partial', '\\frac{}{}'],
    ['a single token counts as an argument', '\\frac12', '\\frac12'],
    ['a dangling superscript', 'x^', 'x^{}'],
    ['a dangling subscript after a group', '\\sum_{i=1}^', '\\sum_{i=1}^{}'],
    ['a half-typed command at the end is dropped', 'x + \\alp', 'x +'],
    ['a lone backslash at the end is dropped', 'x \\', 'x'],
    ['a row break at the end is dropped', '\\begin{aligned} a &= b \\\\', '\\begin{aligned} a &= b\\end{aligned}'],
    ['a column break at the end is dropped', '\\begin{pmatrix} 1 &', '\\begin{pmatrix} 1\\end{pmatrix}'],
    ['an escaped ampersand stays', 'a \\&', 'a \\&'],
    ['a row break in the middle stays', 'a \\\\ b', 'a \\\\ b'],
    ['a left delimiter is closed with right dot', '\\left( x', '\\left( x\\right.'],
    ['a closed left and right pair is left alone', '\\left( x \\right) y', '\\left( x \\right) y'],
    ['a left with a command delimiter', '\\left\\{ x', '\\left\\{ x\\right.'],
    ['a left whose delimiter has not arrived is dropped', 'a \\left', 'a'],
    ['a half-typed command delimiter is dropped with its left', 'a \\left\\lang', 'a'],
    ['a half-typed right is dropped and the left closed', '\\left( x \\rig', '\\left( x\\right.'],
    ['an environment is closed', '\\begin{cases} a', '\\begin{cases} a\\end{cases}'],
    ['a starred environment is closed', '\\begin{align*} a', '\\begin{align*} a\\end{align*}'],
    ['a half-typed environment name is dropped', 'x \\begin{ali', 'x'],
    ['a half-typed end is dropped and the environment closed', '\\begin{cases} a \\end{ca', '\\begin{cases} a\\end{cases}'],
    ['nested groups close inside out', '\\begin{bmatrix} \\frac{a', '\\begin{bmatrix} \\frac{a}{}\\end{bmatrix}'],
    ['an array waits for its column spec', '\\begin{array}', '\\begin{array}{}\\end{array}'],
    ['an open column spec is closed', '\\begin{array}{c', '\\begin{array}{c}\\end{array}'],
    ['an open optional root argument', '\\sqrt[3', '\\sqrt[3]{}'],
    ['a bracket that is not an optional argument stays text', '[0, 1', '[0, 1'],
    ['an escaped brace is not a group', '\\{ x', '\\{ x'],
    ['a comment with no line end is dropped', 'x % note', 'x'],
    ['an escaped space before a dropped command stays', 'a\\ \\exi', 'a\\ '],
    ['a stray closing brace is left alone', 'x }', 'x }'],
    ['empty tex', '', ''],
  ];
  for (const [name, tex, out] of cases) it(name, () => expect(closeTex(tex)).toBe(out));

  it('stays linear on hostile input', () => {
    const t0 = performance.now();
    for (const s of [
      '{'.repeat(2000),
      '\\left('.repeat(300),
      '\\frac'.repeat(300) + 'x',
      '\\'.repeat(2001),
      '&'.repeat(2000),
      '\\begin{a}'.repeat(200),
    ])
      closeTex(s);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
