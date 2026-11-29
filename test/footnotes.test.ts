// Opt-in footnotes: [^label] references and [^label]: text definitions, numbered by first reference as in GFM (expected output
// from cmark-gfm 0.29 with the footnotes extension). Ids carry a number per renderer, so N replaces it below.

import { describe, expect, it } from 'vitest';
import { createRenderer, type Options } from '../src/index';
import { renderToString } from '../src/server';
import { chunks, html, mk, render, renderOpen, renderTwoPart, type Split } from './helpers/util';

const on: Options = { footnotes: true };
const norm = (s: string) => s.replace(/(limmat|x)-\d+-fn/g, '$1-N-fn');
const R = (md: string, o: Options = {}) => norm(html(render(md, 'whole', { ...on, ...o })));
const O = (md: string, o: Options = {}) => norm(html(renderOpen(md, { ...on, ...o })));
const ref = (n: number, k = 1) =>
  '<sup><a href="#limmat-N-fn-' + n + '" id="limmat-N-fnref-' + n + (k > 1 ? '-' + k : '') + '">' + n + '</a></sup>';
const back = (n: number, k = 1) =>
  '<a href="#limmat-N-fnref-' +
  n +
  (k > 1 ? '-' + k : '') +
  '" aria-label="Back to reference ' +
  n +
  (k > 1 ? '-' + k : '') +
  '">↩' +
  (k > 1 ? '<sup>' + k + '</sup>' : '') +
  '</a>';
const item = (n: number, body: string, value?: number) =>
  '<li id="limmat-N-fn-' + n + '" tabindex="-1"' + (value ? ' value="' + value + '"' : '') + '>' + body + '</li>';
const section = (items: string) => '<section aria-label="Footnotes"><ol>' + items + '</ol></section>';

describe('footnotes, finished text', () => {
  const cases: [string, string, string][] = [
    [
      'references are numbered in order and definitions link back',
      'A[^1] and B[^note].\n\n[^1]: First.\n[^note]: Second\n    continued.\n',
      '<p>A' +
        ref(1) +
        ' and B' +
        ref(2) +
        '.</p>' +
        section(item(1, '<p>First. ' + back(1) + '</p>') + item(2, '<p>Second\ncontinued. ' + back(2) + '</p>')),
    ],
    [
      'a second reference gets its own id and back link',
      'A[^1] B[^1]\n\n[^1]: d\n',
      '<p>A' + ref(1) + ' B' + ref(1, 2) + '</p>' + section(item(1, '<p>d ' + back(1) + ' ' + back(1, 2) + '</p>')),
    ],
    ['labels ignore case', 'A[^Note]\n\n[^note]: d\n', '<p>A' + ref(1) + '</p>' + section(item(1, '<p>d ' + back(1) + '</p>'))],
    [
      'a definition can interrupt a paragraph',
      'A[^1]\nmore\n[^1]: d\n',
      '<p>A' + ref(1) + '\nmore</p>' + section(item(1, '<p>d ' + back(1) + '</p>')),
    ],
    [
      'a definition may have more paragraphs, indented four spaces',
      'A[^1]\n\n[^1]: one\n\n    two\n',
      '<p>A' + ref(1) + '</p>' + section(item(1, '<p>one</p><p>two ' + back(1) + '</p>')),
    ],
    [
      'a lazy line continues a definition',
      'A[^1]\n\n[^1]: one\nlazy\n',
      '<p>A' + ref(1) + '</p>' + section(item(1, '<p>one\nlazy ' + back(1) + '</p>')),
    ],
    ['an empty definition holds only its back link', 'A[^1]\n\n[^1]:\n', '<p>A' + ref(1) + '</p>' + section(item(1, back(1)))],
    [
      'definitions with blank lines between them share one list',
      'A[^1] B[^2]\n\n[^1]: one\n\n[^2]: two\n',
      '<p>A' + ref(1) + ' B' + ref(2) + '</p>' + section(item(1, '<p>one ' + back(1) + '</p>') + item(2, '<p>two ' + back(2) + '</p>')),
    ],
    [
      'a link after the brackets makes a link',
      'A[^1](https://x.com)\n',
      '<p>A<a href="https://x.com" target="_blank" rel="noopener noreferrer">^1</a></p>',
    ],
    [
      'a reference in link text is not a second link',
      '[see [^1]](https://x.com)\n',
      '<p><a href="https://x.com" target="_blank" rel="noopener noreferrer">see <sup>1</sup></a></p>',
    ],
    ['an empty or spaced label is text', 'x^2 and [^] and [^ a] and [^a b]\n', '<p>x^2 and [^] and [^ a] and [^a b]</p>'],
    ['an escaped bracket is text', '\\[^1] and \x60[^2]\x60\n', '<p>[^1] and <code>[^2]</code></p>'],
    [
      'a definition in a list item stays there',
      '- A[^1]\n\n  [^1]: d\n',
      '<ul><li><p>A' + ref(1) + '</p>' + section(item(1, '<p>d ' + back(1) + '</p>')) + '</li></ul>',
    ],
  ];
  for (const [name, md, want] of cases) it(name, () => expect(R(md)).toBe(want));

  it('is off by default', () => {
    expect(norm(html(render('A[^1]\n\n[^1]: d\n')))).toBe('<p>A[^1]</p><p>[^1]: d</p>');
  });

  it('deliberate: a reference with no definition still shows its number, because it is drawn before the end is known', () => {
    expect(R('A[^x] here.\n')).toBe('<p>A' + ref(1) + ' here.</p>');
  });

  it('deliberate: definitions stay where they are written, because text above them is already on the page', () => {
    expect(R('A[^1]\n\n[^1]: d\n\nMore.\n')).toBe('<p>A' + ref(1) + '</p>' + section(item(1, '<p>d ' + back(1) + '</p>')) + '<p>More.</p>');
  });

  it('deliberate: a definition out of order keeps its number, and one with no reference before it is shown', () => {
    expect(R('A[^2] then[^1].\n\n[^1]: one\n[^2]: two\n')).toBe(
      '<p>A' +
        ref(1) +
        ' then' +
        ref(2) +
        '.</p>' +
        section(item(2, '<p>one ' + back(2) + '</p>', 2) + item(1, '<p>two ' + back(1) + '</p>', 1)),
    );
    expect(R('A.\n\n[^1]: lonely\n')).toBe('<p>A.</p>' + section(item(1, '<p>lonely</p>')));
  });

  it('a hostile label never reaches an attribute', () => {
    const out = R('A[^"onmouseover=alert(1)]\n\n[^"onmouseover=alert(1)]: d\n');
    expect(out).toBe('<p>A' + ref(1) + '</p>' + section(item(1, '<p>d ' + back(1) + '</p>')));
  });

  it('uses the labels and the class prefix', () => {
    const el = render('A[^1]\n\n[^1]: d\n', 'whole', {
      ...on,
      classPrefix: 'x',
      labels: { footnoteBackref: 'Zurück zu', footnotes: 'Fußnoten' },
    });
    const out = norm(el.innerHTML);
    expect(out).toContain('<section class="x-footnotes" aria-label="Fußnoten">');
    expect(out).toContain('<sup class="x-footnote-ref"><a href="#x-N-fn-1" id="x-N-fnref-1">1</a></sup>');
    expect(out).toContain('aria-label="Zurück zu 1"');
  });

  it('gives each renderer its own ids', () => {
    const a = render('A[^1]\n', 'whole', on).innerHTML;
    const b = render('A[^1]\n', 'whole', on).innerHTML;
    expect(a).not.toBe(b);
    expect(norm(a)).toBe(norm(b));
  });

  it('a click on a footnote link moves focus inside the container, without onLinkClick', () => {
    const calls: string[] = [];
    const el = render('A[^1]\n\n[^1]: d\n', 'whole', {
      ...on,
      onLinkClick: (h) => {
        calls.push(h);
        return true;
      },
    });
    document.body.append(el);
    el.querySelector('sup a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(document.activeElement?.tagName).toBe('LI');
    (el.querySelector('li a') as HTMLElement).click();
    expect(document.activeElement?.id).toMatch(/fnref-1$/);
    expect(calls).toEqual([]);
    el.remove();
  });

  it('renders on the server', () => {
    expect(norm(renderToString('A[^1]\n\n[^1]: d\n', on)).replace(/ class="[^"]*"/g, '')).toBe(
      '<p>A' + ref(1) + '</p>' + section(item(1, '<p>d ' + back(1) + '</p>')),
    );
  });
});

describe('footnotes while streaming', () => {
  const cases: [string, string][] = [
    ['A[^', '<p>A</p>'],
    ['A[^1', '<p>A</p>'],
    ['A[^1]', '<p>A' + ref(1) + '</p>'],
    ['A[^1] b', '<p>A' + ref(1) + ' b</p>'],
    ['A\n\n[^', '<p>A</p>'],
    ['A\n\n[^1]', '<p>A</p>'],
    ['A\nmore\n[^1]', '<p>A\nmore</p>'],
    ['A[^1]\n\n[^1]:', '<p>A' + ref(1) + '</p>' + section(item(1, back(1)))],
    ['A[^1]\n\n[^1]: Fi', '<p>A' + ref(1) + '</p>' + section(item(1, '<p>Fi ' + back(1) + '</p>'))],
    ['A\n\n[^1] is', '<p>A</p><p>' + ref(1) + ' is</p>'],
  ];
  for (const [md, want] of cases) it(JSON.stringify(md), () => expect(O(md)).toBe(want));
});

const DOCS = [
  'A[^1] and B[^note].\n\n[^1]: First.\n[^note]: Second\n    continued.\n',
  'Intro[^a] then[^b] and[^a] again.\n\n- item[^c]\n- more\n\n[^b]: bee\n\n[^a]: ay **bold**\n\n    second para\n[^c]: see\n',
  '> quoted[^1]\n\n| a | b |\n|---|---|\n| x[^2] | y |\n\n[^1]: q\n[^2]: t\n',
  'Text[^1](https://x.com) and [^ a] and [^1]\n\n[^1]:\n\n[^2]: unreferenced\n\nAfter[^2].\n',
];

describe('footnotes: chunked output equals whole output', () => {
  DOCS.forEach((md, i) => {
    it('doc ' + i + ' at several chunk sizes and random splits', () => {
      const whole = norm(render(md, 'whole', on).innerHTML);
      for (const s of ['char', 2, 3, 5, 7, 12] as Split[]) expect(norm(render(md, s, on).innerHTML), 'split ' + s).toBe(whole);
      for (let seed = 1; seed <= 12; seed++) expect(norm(render(md, 'random', on, seed).innerHTML), 'seed ' + seed).toBe(whole);
    });
  });

  it('two-part splits at every index', () => {
    for (const md of DOCS) {
      const whole = norm(render(md, 'whole', on).innerHTML);
      for (let i = 1; i < md.length; i++) expect(norm(renderTwoPart(md, i, on).innerHTML), JSON.stringify(md.slice(0, i))).toBe(whole);
    }
  });

  it('never shows a raw [^ while streaming, and every prefix renders like the whole of that prefix', () => {
    for (const md of DOCS.slice(0, 3)) {
      const { root: el, r } = mk(on);
      let i = 0;
      for (const c of chunks(md, 'random', 3)) {
        r.write(c);
        i += c.length;
        expect(el.textContent, JSON.stringify(md.slice(0, i))).not.toContain('[^');
        expect(norm(el.innerHTML)).toBe(norm(renderOpen(md.slice(0, i), on).innerHTML));
      }
    }
  });

  it('stays linear on hostile input', () => {
    const t = (md: string) => {
      const s = performance.now();
      createRenderer(document.createElement('div'), { ...on, throttleMs: 0 }).write(md);
      return performance.now() - s;
    };
    expect(t('[^'.repeat(20000))).toBeLessThan(1000);
    expect(t('[^a'.repeat(20000))).toBeLessThan(1000);
    expect(t(('[^' + 'a'.repeat(50) + ']').repeat(5000))).toBeLessThan(1000);
    expect(t('[^1]: x\n'.repeat(5000))).toBeLessThan(2000);
  });
});
