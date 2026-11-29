// Citations: [1], [1][2], [1, 2], and [web:1] become markers the app can act on, with the citations option.
import { describe, expect, it } from 'vitest';
import { createRenderer, type Options } from '../src/index';
import { renderToString } from '../src/server';
import { render, renderOpen, renderTwoPart, type Split } from './helpers/util';

const on: Options = { citations: true };
const R = (md: string, o: Options = on) => render(md, 'whole', o).innerHTML;
const O = (md: string, o: Options = on) => renderOpen(md, o).innerHTML;
const cite = (id: string, px = 'limmat', word = 'Source') => {
  const n = id.replace('web:', '');
  return (
    '<sup class="' +
    px +
    '-citation"><button type="button" data-cite="' +
    id +
    '" aria-label="' +
    word +
    ' ' +
    n +
    '">' +
    n +
    '</button></sup>'
  );
};

describe('citations, finished text', () => {
  it('is off by default', () => {
    expect(R('A[1] and [1, 2].\n', {})).toBe('<p>A[1] and [1, 2].</p>');
  });

  const cases: [string, string][] = [
    ['Paris[1].', '<p>Paris' + cite('1') + '.</p>'],
    ['Paris [12] here', '<p>Paris ' + cite('12') + ' here</p>'],
    ['two[1][2]', '<p>two' + cite('1') + cite('2') + '</p>'],
    ['list[1, 2,3]', '<p>list' + cite('1') + cite('2') + cite('3') + '</p>'],
    ['web[web:4]', '<p>web' + cite('web:4') + '</p>'],
    ['mixed[1, web:2]', '<p>mixed' + cite('1') + cite('web:2') + '</p>'],
    ['top[999]', '<p>top' + cite('999') + '</p>'],
    ['**bold[1]**', '<p><strong>bold' + cite('1') + '</strong></p>'],
  ];
  for (const [md, html] of cases) it(JSON.stringify(md), () => expect(R(md + '\n')).toBe(html));

  it('anything else in brackets stays text', () => {
    for (const md of ['[0]', '[01]', '[1000]', '[1-3]', '[ 1]', '[1 ]', '[1, ]', '[web:]', '[web:0]', '[x]', '[1]: a source line'])
      expect(R(md + '\n'), md).toBe('<p>' + md + '</p>');
    expect(R('\\[1]\n')).toBe('<p>[1]</p>');
  });

  it('a link, link text, inline code, and a code block keep their brackets', () => {
    const link = render('[1](https://example.com)\n', 'whole', on);
    expect(link.querySelector('button')).toBeNull();
    expect(link.querySelector('a')!.textContent).toBe('1');
    const inner = render('[see [1, 2]](https://example.com)\n', 'whole', on);
    expect(inner.querySelector('button')).toBeNull();
    expect(inner.querySelector('a')!.textContent).toBe('see [1, 2]');
    for (const md of ['\x60a[1]\x60\n', '\x60\x60\x60\nx[1]\n\x60\x60\x60\n', '    x[1]\n']) {
      const el = render(md, 'whole', on);
      expect(el.querySelector('button[data-cite]'), md).toBeNull();
      expect(el.textContent, md).toContain('[1]');
    }
  });

  it('works next to footnotes', () => {
    const el = render('A[^1][2]\n\n[^1]: n\n', 'whole', { citations: true, footnotes: true });
    expect(el.querySelectorAll('.limmat-footnote-ref').length).toBe(1);
    expect(Array.from(el.querySelectorAll('button[data-cite]')).map((b) => b.getAttribute('data-cite'))).toEqual(['2']);
  });

  it('hostile text in brackets never reaches an attribute', () => {
    for (const md of ['[1" onclick="alert(1)]', '[web:1"><img src=x>]', '[1]<img src=x onerror=alert(1)>']) {
      const el = render(md + '\n', 'whole', on);
      expect(el.querySelector('img, [onclick], [onerror]'), md).toBeNull();
      for (const b of Array.from(el.querySelectorAll('button'))) expect(b.getAttribute('data-cite'), md).toMatch(/^(web:)?[1-9]\d{0,2}$/);
    }
  });

  it('uses the label and the class prefix', () => {
    expect(R('a[1]\n', { citations: true, classPrefix: 'x', labels: { citation: 'Bron' } })).toBe('<p>a' + cite('1', 'x', 'Bron') + '</p>');
  });

  it('a click calls onCitationClick with the id, and not onLinkClick', () => {
    const got: string[] = [];
    const links: string[] = [];
    const el = render('A[web:2] [b](https://example.com)\n', 'whole', {
      citations: true,
      onCitationClick: (id, ev) => {
        got.push(id + ' ' + ev.type);
      },
      onLinkClick: (h) => {
        links.push(h);
        return true;
      },
    });
    document.body.append(el);
    (el.querySelector('button') as HTMLButtonElement).click();
    expect(got).toEqual(['web:2 click']);
    expect(links).toEqual([]);
    el.remove();
  });

  it('renders on the server', () => {
    expect(renderToString('A[1]\n', on)).toBe('<p>A' + cite('1') + '</p>');
  });
});

describe('citations while streaming', () => {
  const T: [string, string][] = [
    ['A[1', '<p>A</p>'],
    ['A[1,', '<p>A</p>'],
    ['A[1, 2', '<p>A</p>'],
    ['A[w', '<p>A</p>'],
    ['A[web:', '<p>A</p>'],
    ['A[web:3', '<p>A</p>'],
    ['A[1]', '<p>A' + cite('1') + '</p>'],
    ['A[1][2', '<p>A' + cite('1') + '</p>'],
    ['A[1, 2]', '<p>A' + cite('1') + cite('2') + '</p>'],
  ];
  for (const [md, html] of T) it(JSON.stringify(md), () => expect(O(md)).toBe(html));

  const CLEAN = [
    'Paris is big[1]. It has [2, 3] parks[web:4], and more[5][6].\n',
    '- item[1]\n- item[2][3]\n\n> quote[4]\n\n| a | b |\n|---|---|\n| x[5] | y |\n',
    '# Head[1]\n\nThen **bold[2]** and *it[3, 4]* end[7]',
  ];
  const DOCS = [...CLEAN, 'Code \x60a[1]\x60 and [link [5]](https://example.com), not [0] or [1000] or [1-2], but [7].\n'];

  DOCS.forEach((md, i) => {
    it('doc ' + i + ' renders the same however it is chunked', () => {
      const whole = render(md, 'whole', on).innerHTML;
      for (const s of ['char', 2, 3, 5, 7] as Split[]) expect(render(md, s, on).innerHTML, 'split ' + s).toBe(whole);
      for (let seed = 1; seed <= 8; seed++) expect(render(md, 'random', on, seed).innerHTML, 'seed ' + seed).toBe(whole);
    });
  });

  it('two-part splits at every index', () => {
    for (const md of DOCS) {
      const whole = render(md, 'whole', on).innerHTML;
      for (let i = 1; i < md.length; i++) expect(renderTwoPart(md, i, on).innerHTML, JSON.stringify(md.slice(0, i))).toBe(whole);
    }
  });

  it('never shows a bracket while streaming, and every prefix renders like the whole of that prefix', () => {
    for (const md of CLEAN) {
      const root = document.createElement('div');
      const r = createRenderer(root, { ...on, throttleMs: 0 });
      for (let n = 1; n <= md.length; n++) {
        r.write(md[n - 1]);
        const p = md.slice(0, n);
        expect(/[[\]]/.test(root.textContent ?? ''), JSON.stringify(p)).toBe(false);
        expect(root.innerHTML, JSON.stringify(p)).toBe(O(p));
      }
    }
  });

  it('stays linear on hostile input', () => {
    for (const md of [
      '[1, '.repeat(30000),
      '[1'.repeat(30000),
      '[web:'.repeat(20000),
      // These two build one button per citation, and creating 10000 elements already takes a while in jsdom on a slow runner.
      // A quadratic scan would still take minutes at this size.
      'a[1]'.repeat(10000),
      '[1]['.repeat(10000),
      '[1,'.repeat(30000) + ']',
    ]) {
      const t = performance.now();
      render(md, 'whole', on);
      renderOpen(md, on);
      expect(performance.now() - t, md.slice(0, 8)).toBeLessThan(3000);
    }
  });
});
