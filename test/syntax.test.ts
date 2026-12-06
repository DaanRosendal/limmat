import { describe, expect, it } from 'vitest';
import { createRenderer } from '../src/index';
import { renderToString } from '../src/server';
import { audit, html, render, renderOpen } from './helpers/util';

const EXT = '<a href="https://x.com" target="_blank" rel="noopener noreferrer">';
const cases: [string, string][] = [
  ['*a*', '<p><em>a</em></p>'],
  ['_a_', '<p><em>a</em></p>'],
  ['**a**', '<p><strong>a</strong></p>'],
  ['__a__', '<p><strong>a</strong></p>'],
  ['***a***', '<p><em><strong>a</strong></em></p>'],
  ['~~a~~', '<p><del>a</del></p>'],
  ['**a *b* c**', '<p><strong>a <em>b</em> c</strong></p>'],
  ['*a **b** c*', '<p><em>a <strong>b</strong> c</em></p>'],
  ['snake_case_name and my_var', '<p>snake_case_name and my_var</p>'],
  ['__init__.py is a file', '<p><strong>init</strong>.py is a file</p>'],
  ['a * b * c', '<p>a * b * c</p>'],
  ['2 * 3 = 6', '<p>2 * 3 = 6</p>'],
  ['~100 ms and ~5', '<p>~100 ms and ~5</p>'],
  ['`a`', '<p><code>a</code></p>'],
  ['`` a`b ``', '<p><code>a`b</code></p>'],
  ['`*not em*`', '<p><code>*not em*</code></p>'],
  ['\\*a\\*', '<p>*a*</p>'],
  ['a \\# b', '<p>a # b</p>'],
  ['[a](https://x.com)', `<p>${EXT}a</a></p>`],
  ['[a](https://x.com "title")', '<p><a href="https://x.com" title="title" target="_blank" rel="noopener noreferrer">a</a></p>'],
  ['[a](<https://x.com>)', `<p>${EXT}a</a></p>`],
  ['[a](https://x.com/a_(b))', '<p><a href="https://x.com/a_(b)" target="_blank" rel="noopener noreferrer">a</a></p>'],
  ['[a](https://x.com/a_(b)) and more', '<p><a href="https://x.com/a_(b)" target="_blank" rel="noopener noreferrer">a</a> and more</p>'],
  ['([a](https://x.com))', `<p>(${EXT}a</a>)</p>`],
  ['[a](/p/)', '<p><a href="/p/">a</a></p>'],
  ['[*a*](https://x.com)', `<p>${EXT}<em>a</em></a></p>`],
  ['[1] and [2]', '<p>[1] and [2]</p>'],
  ['[a] (b)', '<p>[a] (b)</p>'],
  ['[a](b c', '<p>[a](b c</p>'],
  ['<https://x.com>', `<p>${EXT}https://x.com</a></p>`],
  ['see https://x.com.', `<p>see ${EXT}https://x.com</a>.</p>`],
  ['(https://x.com)', `<p>(${EXT}https://x.com</a>)</p>`],
  ['https://x.com/a_b_c now', '<p><a href="https://x.com/a_b_c" target="_blank" rel="noopener noreferrer">https://x.com/a_b_c</a> now</p>'],
  ['**https://x.com**', `<p><strong>${EXT}https://x.com</a></strong></p>`],
  ['www.example.com', '<p><a href="https://www.example.com" target="_blank" rel="noopener noreferrer">www.example.com</a></p>'],
  ['mail me a.b+c@ex-ample.co.uk.', '<p>mail me <a href="mailto:a.b+c@ex-ample.co.uk">a.b+c@ex-ample.co.uk</a>.</p>'],
  ['not@email', '<p>not@email</p>'],
  ['a  \nb', '<p>a<br>b</p>'],
  ['a\\\nb', '<p>a<br>b</p>'],
  ['a<br>b<br/>c', '<p>a<br>b<br>c</p>'],
  ['a\nb', '<p>a\nb</p>'],
  ['<div>x</div>', '<p>&lt;div&gt;x&lt;/div&gt;</p>'],
  ['a < b && c > d', '<p>a &lt; b &amp;&amp; c &gt; d</p>'],
  ['# H', '<h1>H</h1>'],
  ['###### H', '<h6>H</h6>'],
  ['####### x', '<p>####### x</p>'],
  ['# H #', '<h1>H</h1>'],
  ['## *a* `b`', '<h2><em>a</em> <code>b</code></h2>'],
  ['---', '<hr>'],
  ['***', '<hr>'],
  ['a\n\nb', '<p>a</p><p>b</p>'],
  ['- a\n- b', '<ul><li>a</li><li>b</li></ul>'],
  ['* a\n* b', '<ul><li>a</li><li>b</li></ul>'],
  ['+ a', '<ul><li>a</li></ul>'],
  ['1. a\n2. b', '<ol><li>a</li><li>b</li></ol>'],
  ['1) a\n2) b', '<ol><li>a</li><li>b</li></ol>'],
  ['3. a\n4. b', '<ol start="3"><li>a</li><li>b</li></ol>'],
  ['- a\n\n- b', '<ul><li><p>a</p></li><li><p>b</p></li></ul>'],
  ['- a\n- b\n\npara', '<ul><li>a</li><li>b</li></ul><p>para</p>'],
  ['text\n- a\n- b', '<p>text</p><ul><li>a</li><li>b</li></ul>'],
  ['- a\n  - b', '<ul><li>a<ul><li>b</li></ul></li></ul>'],
  ['1. a\n   - b\n2. c', '<ol><li>a<ul><li>b</li></ul></li><li>c</li></ol>'],
  ['- a\n    - b\n        - c', '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li></ul>'],
  ['- a\n  b', '<ul><li>a\nb</li></ul>'],
  ['- Bar\n  ---\n  baz', '<ul><li><h2>Bar</h2>baz</li></ul>'],
  ['-\n\n  foo', '<ul><li></li></ul><p>foo</p>'],
  ['-\n  foo', '<ul><li>foo</li></ul>'],
  ['1.\n\n   foo', '<ol><li></li></ol><p>foo</p>'],
  ['foo \n baz', '<p>foo\nbaz</p>'],
  ['foo \nbar', '<p>foo\nbar</p>'],
  ['foo  \nbar', '<p>foo<br>bar</p>'],
  ['**foo** \nbar', '<p><strong>foo</strong>\nbar</p>'],
  ['> foo \n> bar', '<blockquote><p>foo\nbar</p></blockquote>'],
  ['- foo \n  bar', '<ul><li>foo\nbar</li></ul>'],
  ['- a\n\n  second', '<ul><li><p>a</p><p>second</p></li></ul>'],
  ['1. a\n- b', '<ol><li>a</li></ol><ul><li>b</li></ul>'],
  ['> a\n> b', '<blockquote><p>a\nb</p></blockquote>'],
  ['> a\n\n> b', '<blockquote><p>a</p></blockquote><blockquote><p>b</p></blockquote>'],
  ['> # h\n> - x', '<blockquote><h1>h</h1><ul><li>x</li></ul></blockquote>'],
  ['> a\n> > b', '<blockquote><p>a</p><blockquote><p>b</p></blockquote></blockquote>'],
  ['', ''],
  ['   \n\n  ', ''],
];

describe('conformance, own cases for the supported subset', () => {
  for (const [md, expected] of cases) {
    it(JSON.stringify(md), () => {
      expect(html(render(md))).toBe(expected);
      expect(html(render(md, 'char'))).toBe(expected);
    });
  }

  it('task lists', () => {
    const li = render('- [x] done\n- [ ] todo').querySelectorAll('li');
    const boxes = Array.from(li).map((l) => l.querySelector('input') as HTMLInputElement);
    expect(boxes.map((b) => [b.type, b.disabled, b.defaultChecked])).toEqual([
      ['checkbox', true, true],
      ['checkbox', true, false],
    ]);
    expect(li[0].textContent).toBe('done');
  });

  it('fenced code', () => {
    const root = render('```ts\nlet a = 1;\n  b\n```\nafter');
    const code = root.querySelector('pre code')!;
    expect(code.textContent).toBe('let a = 1;\n  b');
    expect(root.querySelector('button')!.getAttribute('aria-label')).toBe('Copy ts');
    expect(root.querySelector('button')!.textContent).toBe('Copy');
    expect(root.querySelector('pre')!.getAttribute('tabindex')).toBe('0');
    expect(root.querySelector('[aria-hidden="true"]')!.textContent).toBe('ts');
    expect(root.lastElementChild!.tagName).toBe('P');
  });
  it('tilde fences and fence lengths', () => {
    expect(render('~~~\na\n~~~').querySelector('code')!.textContent).toBe('a');
    const longer = render('```\na\n````\nb');
    expect(longer.querySelector('code')!.textContent).toBe('a');
    expect(longer.lastElementChild!.textContent).toBe('b');
    expect(render('````\na\n```\nb\n````').querySelector('code')!.textContent).toBe('a\n```\nb');
  });
  it('fence inside a list item stays in the item', () => {
    const root = render('1. Step:\n   ```js\n   x()\n   ```\n2. Next');
    expect(root.querySelectorAll('ol').length).toBe(1);
    expect(root.querySelector('li pre code')!.textContent).toBe('x()');
    expect(root.querySelectorAll('li').length).toBe(2);
  });
  it('tables with alignment and a keyboard-scrollable wrapper', () => {
    const root = render('| A | B | C |\n|:--|:-:|--:|\n| 1 | 2 | 3 |\n| x | y |');
    const wrap = root.firstElementChild!;
    expect(wrap.getAttribute('tabindex')).toBe('0');
    expect(wrap.getAttribute('role')).toBe('group');
    const al = (e: Element) => (e as HTMLElement).style.textAlign;
    expect(Array.from(root.querySelectorAll('th')).map(al)).toEqual(['left', 'center', 'right']);
    expect(root.querySelectorAll('tbody tr').length).toBe(2);
    expect(Array.from(root.querySelectorAll('tbody tr')[1].children).map((c) => c.textContent)).toEqual(['x', 'y', '']);
    expect(root.querySelectorAll('thead')[0].textContent).toBe('ABC');
  });
  it('tables without leading pipes and with inline markup and escaped pipes', () => {
    const root = render('a | b\n--|--\n*x* | `y\\|z`');
    expect(root.querySelectorAll('td')[0].innerHTML).toBe('<em>x</em>');
    expect(root.querySelectorAll('td')[1].textContent).toBe('y|z');
  });
  it('a lone pipe line is not a table once finished', () => {
    expect(html(render('| just text'))).toBe('<p>| just text</p>');
    expect(html(render('| a |\nnot a delimiter'))).toBe('<p>| a |\nnot a delimiter</p>');
  });
  it('table ends at a blank line or other block', () => {
    const root = render('| A |\n|---|\n| 1 |\n\npara\n\n| B |\n|---|\n# h');
    expect(root.querySelectorAll('table').length).toBe(2);
    expect(root.querySelector('h1')).not.toBeNull();
  });
  it('a reference definition shows nothing, and the reference to it is a link', () => {
    const root = render('[ref]: http://x.com\n\n[ref]');
    expect(root.children.length).toBe(1);
    expect(root.children[0].innerHTML).toBe('<a class="limmat-link" href="http://x.com" target="_blank" rel="noopener noreferrer">ref</a>');
  });
});

describe('tables and nesting', () => {
  const al = (md: string) => Array.from(render(md).querySelectorAll('th')).map((e) => (e as HTMLElement).style.textAlign);
  it('alignment edge cases', () => {
    expect(al('| a |\n|:-:|')).toEqual(['center']);
    expect(al('| a | b |\n| :- | -: |')).toEqual(['left', 'right']);
    expect(al('a | b\n:-:|--')).toEqual(['center', '']);
    expect(al('| a | b |\n|---|---|')).toEqual(['', '']);
    expect(al('| a |\n|:|')).toEqual([]); // not a delimiter row
  });
  it('rows with extra cells drop them, header with escaped pipe', () => {
    const root = render('| a \\| b | c |\n|--|--|\n| 1 | 2 | 3 |');
    expect(root.querySelectorAll('th')[0].textContent).toBe('a | b');
    expect(root.querySelectorAll('tbody tr')[0].children.length).toBe(2);
  });
  it('a table right after a blank line is a new table with its own alignment (ctx reset)', () => {
    const root = render('| a |\n|:-:|\n| 1 |\n\n| b |\n|---|\n| 2 |');
    const tds = root.querySelectorAll('td');
    expect((tds[0] as HTMLElement).style.textAlign).toBe('center');
    expect((tds[1] as HTMLElement).style.textAlign).toBe('');
  });
  it('a pipe row after a blank line is a paragraph, not a table row, even when streamed', () => {
    const md = '| a |\n|---|\n| 1 |\n\n| not a row |\n\nend';
    expect(render(md, 'char').innerHTML).toBe(render(md).innerHTML);
    expect(render(md).querySelectorAll('tbody tr').length).toBe(1);
  });
  it('nested blockquote plus list plus code', () => {
    expect(html(render('> - a\n>   - b\n> > c'))).toBe(
      '<blockquote><ul><li>a<ul><li>b</li></ul></li></ul><blockquote><p>c</p></blockquote></blockquote>',
    );
    const r2 = render('- a\n  > q1\n  > q2\n- b');
    expect(r2.querySelectorAll('li').length).toBe(2);
    expect(r2.querySelector('li blockquote')).not.toBeNull();
    expect(render('> ```js\n> x\n> ```').querySelector('blockquote pre code')!.textContent).toBe('x');
  });
  it('depth caps: 13+ nested lists and quotes stay safe and keep text', () => {
    const q = render('> '.repeat(40) + 'deep');
    expect(audit(q)).toEqual([]);
    expect(q.textContent).toContain('deep');
    expect(q.querySelectorAll('blockquote').length).toBeLessThanOrEqual(13);
    const l = render(Array.from({ length: 40 }, (_, i) => ' '.repeat(i * 2) + '- x' + i).join('\n'));
    expect(l.textContent).toContain('x39');
    expect(l.querySelectorAll('ul').length).toBeLessThanOrEqual(13);
  });
  it('inline depth cap keeps text and stays safe', () => {
    const s = '*a '.repeat(80) + 'z' + ' b*'.repeat(80);
    const root = render(s);
    expect(root.textContent).toContain('z');
    let d = 0;
    for (let e: Element | null = root.querySelector('em'); e; e = e.querySelector('em')) d++;
    expect(d).toBeLessThanOrEqual(31);
  });
  it('td cells get the column alignment', () => {
    const tds = Array.from(render('| a | b |\n|:-:|--:|\n| 1 | 2 |').querySelectorAll('td')).map((e) => (e as HTMLElement).style.textAlign);
    expect(tds).toEqual(['center', 'right']);
  });
  it('header and delimiter column counts must match for a table without leading pipe', () => {
    expect(render('a | b\n--|--|--\nc | d').querySelector('table')).toBeNull();
  });
});

describe('edge cases', () => {
  it('a partial closing fence marker is not shown as code while streaming', () => {
    expect(renderOpen('```\nx\n``').querySelector('code')!.textContent).toBe('x');
    expect(renderOpen('~~~\nx\n~~').querySelector('code')!.textContent).toBe('x');
  });
  it('a link inside a link label is not nested', () => {
    expect(render('[a [b](https://b.com) c](https://a.com)').querySelectorAll('a a').length).toBe(0);
  });
  it('uppercase [X] task checkbox', () => {
    expect((render('- [X] a').querySelector('input') as HTMLInputElement).defaultChecked).toBe(true);
  });
  it('a single trailing space before a newline is dropped and is not a hard break; two are a hard break', () => {
    expect(html(render('a \nb'))).toBe('<p>a\nb</p>');
    expect(html(render('a  \nb'))).toBe('<p>a<br>b</p>');
  });
  it('urls only autolink at a word boundary', () => {
    expect(render('xhttp://a.com and Xwww.a.com').querySelectorAll('a').length).toBe(0);
  });
  it('an angle-bracket autolink that is refused keeps its brackets', () => {
    expect(html(render('Run on <host:port> now'))).toBe('<p>Run on &lt;host:port&gt; now</p>');
    expect(html(render('<user:name>'))).toBe('<p>&lt;user:name&gt;</p>');
    expect(html(render('<javascript:alert(1)>'))).toBe('<p>&lt;javascript:alert(1)&gt;</p>');
    expect(html(render('<a@b.co>', 'whole', { allowedProtocols: ['https'] }))).toBe('<p>&lt;a@b.co&gt;</p>');
    expect(html(render('[x <host:port>](https://a.com)'))).toBe(
      `<p>${EXT.replace('https://x.com', 'https://a.com')}x &lt;host:port&gt;</a></p>`,
    );
    expect(html(render('<https://a.com>'))).toContain('<a href="https://a.com"');
  });
  it('emphasis next to an astral emoji', () => {
    expect(html(render('\u{1F600}**a**'))).toBe('<p>\u{1F600}<strong>a</strong></p>');
    expect(html(render('**a**\u{1F600}'))).toBe('<p><strong>a</strong>\u{1F600}</p>');
  });
  it('email local part is capped, quote strip keeps extra indent', () => {
    expect(render('a'.repeat(200) + '@b.com').querySelector('a')!.textContent!.length).toBeLessThan(100);
    expect(html(render('>  a'))).toBe('<blockquote><p>a</p></blockquote>');
  });
  it('single tilde is literal inside text and strikethrough needs two on both sides', () => {
    expect(html(render('a ~b~ c'))).toBe('<p>a ~b~ c</p>');
    expect(html(render('a ~~b~ c'))).toBe('<p>a ~~b~ c</p>');
  });
  it('deliberate: a link with an empty destination is its text, where the spec links to href=""', () => {
    // An empty href reloads the page on a click, which in a chat is worse than no link.
    expect(html(render('[link]() [a](<>) []()'))).toBe('<p>link a </p>');
    expect(html(render('[foo]\n\n[foo]: <>'))).toBe('<p>foo</p>');
  });
  it('very long language and trailing-pipe escape', () => {
    expect(render('```' + 'a'.repeat(21) + '\nx\n```').querySelector('code')!.className).toBe('');
    expect(render('| a \\|\n|--|\n| b \\|').querySelectorAll('th')[0].textContent).toBe('a |');
  });
  it('a task marker with no text after it still renders its checkbox', () => {
    expect(html(render('- [ ]'))).toBe('<ul><li><input type="checkbox" disabled="" aria-label="Not completed"></li></ul>');
    expect(html(render('- [x] '))).toBe('<ul><li><input type="checkbox" disabled="" checked="" aria-label="Completed"></li></ul>');
  });
  it('a line break inside image alt text becomes a space, and other tags stay text', () => {
    expect(render('![a<br>b](/x.png)').querySelector('img')!.getAttribute('alt')).toBe('a b');
    expect(render('![a<b>c](/x.png)').querySelector('img')!.getAttribute('alt')).toBe('a<b>c');
  });
  it('emphasis after an earlier match still finds its opener (the unmatched-closer cache follows the stack)', () => {
    expect(html(render('~~**`g` a** b~~ **`d`**.'))).toBe(
      '<p><del><strong><code>g</code> a</strong> b</del> <strong><code>d</code></strong>.</p>',
    );
    expect(html(render('**a** b **c**.'))).toBe('<p><strong>a</strong> b <strong>c</strong>.</p>');
    expect(html(render('*a **b** c* **d**'))).toBe('<p><em>a <strong>b</strong> c</em> <strong>d</strong></p>');
  });
});

describe('line endings', () => {
  const lf = '# H\n\n```js\ncode\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- x\n- y\n';
  it('CRLF and CR render like LF, whole and split anywhere, including between CR and LF', () => {
    const want = render(lf).innerHTML;
    expect(render(lf.replace(/\n/g, '\r\n')).innerHTML).toBe(want);
    expect(render(lf.replace(/\n/g, '\r')).innerHTML).toBe(want);
    const crlf = lf.replace(/\n/g, '\r\n');
    for (let i = 1; i < crlf.length; i++) {
      const root = document.createElement('div');
      const r = createRenderer(root, { throttleMs: 0 });
      r.write(crlf.slice(0, i));
      r.write(crlf.slice(i));
      r.end();
      expect(root.innerHTML).toBe(want);
    }
  });
  it('a lone CR at the very end becomes a newline when the stream ends', () => {
    expect(html(render('a\r'))).toBe('<p>a</p>');
    expect(html(render('a\rb'))).toBe('<p>a\nb</p>');
  });
});

describe('block structure while streaming', () => {
  it('lazy blockquote continuation only follows paragraph text', () => {
    expect(html(render('> ```\n> a\n> ```\nafter'))).toBe(
      '<blockquote><pre><code>a</code></pre></blockquote><p>after</p>'.replace(/<pre><code>a<\/code><\/pre>/, html(render('```\na\n```'))),
    );
    expect(html(render('> # h\ntext'))).toBe('<blockquote><h1>h</h1></blockquote><p>text</p>');
    expect(html(render('> a\nb'))).toBe('<blockquote><p>a\nb</p></blockquote>');
    expect(html(render('> bar\n>\nbaz'))).toBe('<blockquote><p>bar</p></blockquote><p>baz</p>');
  });
  it('speculative styling applies only to the last nested block', () => {
    expect(html(renderOpen('> **a\n>\n> b'))).not.toContain('<strong>');
    expect(html(renderOpen('- a **x\n  - b'))).not.toContain('<strong>');
    expect(html(renderOpen('> a\n>\n> **b'))).toContain('<strong>b</strong>');
  });
  it('a bare list marker at the end of the text is withheld until it is known', () => {
    for (const m of ['*', '-', '+', '1.', '1)', 'text\n-']) {
      const root = renderOpen(m);
      expect(root.querySelector('ul,ol'), JSON.stringify(m)).toBeNull();
    }
    expect(renderOpen('- a\n-').querySelectorAll('li').length).toBe(1);
    expect(html(render('-'))).toBe('<ul><li></li></ul>');
  });
  it('list scanning: indent decides interruption, and an unclosed fence does not swallow the next item', () => {
    expect(html(render('para\n        - x'))).toBe('<p>para\n- x</p>');
    const root = render('- a\n  ```\n  code\n- b');
    expect(root.querySelectorAll('li').length).toBe(2);
    expect(root.querySelectorAll('code').length).toBe(1);
    expect(root.querySelectorAll('li')[1].textContent).toBe('b');
  });
  const ul = (...items: string[]) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
  const ol = (start: number, ...items: string[]) =>
    `<ol${start === 1 ? '' : ` start="${start}"`}>${items.map((i) => `<li>${i}</li>`).join('')}</ol>`;
  const listCases: [string, string, string][] = [
    ['a different bullet starts a new list', '- a\n+ b\n* c', ul('a') + ul('b') + ul('c')],
    ['a different bullet after a blank line starts a new list', '- a\n\n+ b', ul('a') + ul('b')],
    ['the same bullet continues the list', '- a\n- b\n\n- c', '<ul><li>a</li><li><p>b</p></li><li><p>c</p></li></ul>'],
    ['a different number delimiter starts a new list at its own number', '1. a\n2. b\n3) c\n4) d', ol(1, 'a', 'b') + ol(3, 'c', 'd')],
    ['a different delimiter on the second item', '1) a\n2. b', ol(1, 'a') + ol(2, 'b')],
    ['the same delimiter continues the list', '1) a\n2) b\n3) c', ol(1, 'a', 'b', 'c')],
    [
      'a nested list may use another bullet than its parent',
      '- a\n  + b\n  + c\n- d',
      '<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>',
    ],
    ['a bullet list after a numbered list is still a new list', '1. a\n- b', ol(1, 'a') + ul('b')],
    ['a number other than 1 does not interrupt a paragraph', 'text\n14. not a list', '<p>text\n14. not a list</p>'],
    [
      'a number up to 99 at the start of a wrapped line stays in the paragraph',
      'It was on page\n42. Nobody noticed.',
      '<p>It was on page\n42. Nobody noticed.</p>',
    ],
    [
      'a long number at the start of a wrapped line stays in the paragraph',
      'The war ended in\n1945. Then the peace began.',
      '<p>The war ended in\n1945. Then the peace began.</p>',
    ],
    ['2) does not interrupt a paragraph either', 'text\n2) not a list', '<p>text\n2) not a list</p>'],
    ['1. interrupts a paragraph', 'text\n1. a list', '<p>text</p>' + ol(1, 'a list')],
    ['1) interrupts a paragraph', 'text\n1) a list', '<p>text</p>' + ol(1, 'a list')],
    ['a bullet interrupts a paragraph', 'text\n- a list', '<p>text</p>' + ul('a list')],
    ['a number other than 1 starts a list after a blank line', 'text\n\n2. now a list', '<p>text</p>' + ol(2, 'now a list')],
    ['a number other than 1 right after a list item starts a new list', '- item\n5. other', ul('item') + ol(5, 'other')],
    ['a number other than 1 does not interrupt a paragraph in a quote', '> text\n> 2. x', '<blockquote><p>text\n2. x</p></blockquote>'],
    ['a number other than 1 does not interrupt a paragraph in a list item', '- a\n  2. b', '<ul><li>a\n2. b</li></ul>'],
    ['1. interrupts a paragraph in a list item', '- a\n  1. b', '<ul><li>a<ol><li>b</li></ol></li></ul>'],
  ];
  it.each(listCases)('%s', (_name, md, want) => {
    expect(html(render(md))).toBe(want);
    expect(html(render(md, 'char'))).toBe(want);
  });
  const IMG = '<img alt="b" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://e.com/i.png">';
  const TBL_OPEN = (head: string[]) =>
    `<div tabindex="0" role="group" aria-label="Table"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  const TBL = (head: string[], row: string[]) =>
    `<div tabindex="0" role="group" aria-label="Table"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody><tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr></tbody></table></div>`;
  const gfmCases: [string, string, string][] = [
    ['a link inside link text wins and the outer brackets stay text', '[a [b](/u)](/v)', '<p>[a <a href="/u">b</a>](/v)</p>'],
    ['the inner link wins in the middle of a sentence', 'see [x [y](/a) z](/b) end', '<p>see [x <a href="/a">y</a> z](/b) end</p>'],
    ['two links side by side are both links', '[a](/u) and [b](/v)', '<p><a href="/u">a</a> and <a href="/v">b</a></p>'],
    ['a link around an image is still a link', '[a ![b](https://e.com/i.png)](/v)', `<p><a href="/v">a ${IMG}</a></p>`],
    [
      'a link inside a deeper pair stays a link and every outer pair is text',
      '[a [b [c](/u)](/v)](/w)',
      '<p>[a [b <a href="/u">c</a>](/v)](/w)</p>',
    ],
    [
      'a delimiter row with fewer cells than the header is not a table',
      '| a | b | c |\n|---|---|\n| 1 | 2 | 3 |',
      '<p>| a | b | c |\n|---|---|\n| 1 | 2 | 3 |</p>',
    ],
    [
      'a delimiter row with more cells than the header is not a table',
      '| a | b |\n|---|---|---|\n| 1 | 2 |',
      '<p>| a | b |\n|---|---|---|\n| 1 | 2 |</p>',
    ],
    ['a delimiter row with the same number of cells makes a table', '| a | b |\n|---|---|\n| 1 | 2 |', TBL(['a', 'b'], ['1', '2'])],
    ['a run of three tildes is text', 'text ~~~x~~~ text', '<p>text ~~~x~~~ text</p>'],
    ['a longer run of tildes is text', 'a ~~~~x~~~~ b', '<p>a ~~~~x~~~~ b</p>'],
    ['two tildes still strike text out', 'a ~~x~~ b', '<p>a <del>x</del> b</p>'],
    ['three tildes at the end are shown at once', 'a ~~~', '<p>a ~~~</p>'],
  ];
  it.each(gfmCases)('%s', (_name, md, want) => {
    expect(html(render(md))).toBe(want);
    expect(html(render(md, 'char'))).toBe(want);
  });
  const titleCases: [string, string, string][] = [
    ['a title with an escaped double quote', '[a](/u "ti\\"tle")', '<p><a href="/u" title="ti&quot;tle">a</a></p>'],
    ['a single-quoted title with an escaped quote', "[a](/u 'it\\'s')", '<p><a href="/u" title="it\'s">a</a></p>'],
    ['a parenthesized title with an escaped parenthesis', '[a](/u (x\\)y))', '<p><a href="/u" title="x)y">a</a></p>'],
    ['an escaped backslash does not escape the closing quote', '[a](/u "x\\\\")', '<p><a href="/u" title="x\\">a</a></p>'],
    ['a title decodes entities', '[a](/u "a &amp; b &#33;")', '<p><a href="/u" title="a &amp; b !">a</a></p>'],
    ['an empty title is kept', '[a](/u "")', '<p><a href="/u" title="">a</a></p>'],
    [
      'an image title',
      '![x](https://x.com/i.png "T")',
      '<p><img alt="x" loading="lazy" decoding="async" referrerpolicy="no-referrer" title="T" src="https://x.com/i.png"></p>',
    ],
    ['a title whose quote is escaped to the end never closes, so the link is text', '[a](/u "x\\")', '<p>[a](/u "x")</p>'],
    ['a plain title', '[a](/u "title")', '<p><a href="/u" title="title">a</a></p>'],
  ];
  it.each(titleCases)('%s', (_name, md, want) => {
    expect(html(render(md))).toBe(want);
    expect(html(render(md, 'char'))).toBe(want);
  });
  const indentCases: [string, string, string][] = [
    ['two spaces under "1. " is not enough to nest', '1. a\n  - b', '<ol><li>a</li></ol><ul><li>b</li></ul>'],
    ['three spaces under "10. " is not enough to nest', '10. a\n   - b', '<ol start="10"><li>a</li></ol><ul><li>b</li></ul>'],
    ['a quote at two spaces under "1. " is not part of the item', '1. a\n  > q', '<ol><li>a</li></ol><blockquote><p>q</p></blockquote>'],
    ['text at two spaces after a blank line under "1. " is not part of the item', '1. a\n\n  more', '<ol><li>a</li></ol><p>more</p>'],
    ['three spaces under "1. " nest', '1. a\n   - b', '<ol><li>a<ul><li>b</li></ul></li></ol>'],
    ['four spaces under "10. " nest', '10. a\n    - b', '<ol start="10"><li>a<ul><li>b</li></ul></li></ol>'],
    ['five spaces under "10. " still nest', '10. a\n     - b', '<ol start="10"><li>a<ul><li>b</li></ul></li></ol>'],
    ['two spaces under "- " nest', '- a\n  - b', '<ul><li>a<ul><li>b</li></ul></li></ul>'],
    ['one space under "- " is a sibling', '- a\n - b', '<ul><li>a</li><li>b</li></ul>'],
    ['a less indented line of paragraph text continues the paragraph', '1. a\n  b', '<ol><li>a\nb</li></ol>'],
    [
      'two nested levels under numbers',
      '1. a\n   - b\n     - c\n   - d\n2. e',
      '<ol><li>a<ul><li>b<ul><li>c</li></ul></li><li>d</li></ul></li><li>e</li></ol>',
    ],
  ];
  it.each(indentCases)('%s', (_name, md, want) => {
    expect(html(render(md))).toBe(want);
    expect(html(render(md, 'char'))).toBe(want);
  });
  it('a line less indented than the item content ends a fence inside the item', () => {
    for (const split of ['whole', 'char'] as const) {
      const root = render('1. a\n   ```\n  x\n', split);
      expect(root.querySelector('ol code')?.textContent, split).toBe('');
      expect(root.querySelector(':scope > p')?.textContent, split).toBe('x');
    }
  });
  it('pipe lines without a valid delimiter row stay in one paragraph, as in GFM', () => {
    const cases: [string, string][] = [
      ['| a | b |\n| c | d |', '<p>| a | b |\n| c | d |</p>'],
      ['text\n| a | b |', '<p>text\n| a | b |</p>'],
      ['| a | b | c |\n|---|---|\n| 1 | 2 | 3 |', '<p>| a | b | c |\n|---|---|\n| 1 | 2 | 3 |</p>'],
      ['| a | b |\n|---|---|---|\n| 1 | 2 |', '<p>| a | b |\n|---|---|---|\n| 1 | 2 |</p>'],
      ['text\n| a | b |\n| c | d |\nmore', '<p>text\n| a | b |\n| c | d |\nmore</p>'],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a table right after a line of text still splits off from it', () => {
    const want = `<p>Here is the data:</p>${TBL(['a', 'b'], ['1', '2'])}`;
    for (const split of ['whole', 'char'] as const)
      expect(html(render('Here is the data:\n| a | b |\n|---|---|\n| 1 | 2 |', split)), split).toBe(want);
  });
  it('a table whose header has no outer pipes splits off from the text above it, as in GFM', () => {
    const cases: [string, string][] = [
      ['Here:\na | b\n--|--\n1 | 2', `<p>Here:</p>${TBL(['a', 'b'], ['1', '2'])}`],
      ['Here:\na | b\n-|-\n1 | 2', `<p>Here:</p>${TBL(['a', 'b'], ['1', '2'])}`],
      ['Intro\n\nHere:\na | b | c\n--|--|--\n1 | 2 | 3', `<p>Intro</p><p>Here:</p>${TBL(['a', 'b', 'c'], ['1', '2', '3'])}`],
      ['Here:\na | b | c\n--|--\n1 | 2', '<p>Here:\na | b | c\n--|--\n1 | 2</p>'],
      ['Here:\nuse a | b in prose', '<p>Here:\nuse a | b in prose</p>'],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
    expect(render('Here:\nfoo |\n---\nx').querySelector('table')).toBeNull();
  });
  it('an unindented pipe line after a list item or quote line continues its paragraph, as in GFM', () => {
    const cases: [string, string][] = [
      ['- item\n| a | b |\n|---|---|\n| 1 | 2 |', '<ul><li>item\n| a | b |\n|---|---|\n| 1 | 2 |</li></ul>'],
      ['- item\n| x |', '<ul><li>item\n| x |</li></ul>'],
      ['1. item\n| a | b |', '<ol><li>item\n| a | b |</li></ol>'],
      ['- a\n- b\n| x |\n- c', '<ul><li>a</li><li>b\n| x |</li><li>c</li></ul>'],
      ['- item\nmore\n| a | b |\n|---|---|\n| 1 | 2 |', '<ul><li>item\nmore\n| a | b |\n|---|---|\n| 1 | 2 |</li></ul>'],
      ['- item\n|---|---|', '<ul><li>item\n|---|---|</li></ul>'],
      ['- a\n  - b\n| x |', '<ul><li>a<ul><li>b\n| x |</li></ul></li></ul>'],
      ['> quote\n| a | b |\n|---|---|\n| 1 | 2 |', '<blockquote><p>quote\n| a | b |\n|---|---|\n| 1 | 2 |</p></blockquote>'],
      ['> quote\n| x |', '<blockquote><p>quote\n| x |</p></blockquote>'],
      ['> > a\n| x |', '<blockquote><blockquote><p>a\n| x |</p></blockquote></blockquote>'],
      ['> a\n| x |\n\n| a | b |\n|---|---|\n| 1 | 2 |', `<blockquote><p>a\n| x |</p></blockquote>${TBL(['a', 'b'], ['1', '2'])}`],
      ['- item\n\n| a | b |\n|---|---|\n| 1 | 2 |', `<ul><li>item</li></ul>${TBL(['a', 'b'], ['1', '2'])}`],
      ['- item\n  | a | b |\n  |---|---|\n  | 1 | 2 |', `<ul><li>item${TBL(['a', 'b'], ['1', '2'])}</li></ul>`],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a lazy line is not part of a table head or delimiter row inside an item or quote', () => {
    const cases: [string, string][] = [
      ['- | a | b |\n|---|---|\n| 1 | 2 |', '<ul><li>| a | b |\n|---|---|\n| 1 | 2 |</li></ul>'],
      ['- item\n  | a | b |\n|---|---|', '<ul><li>item\n| a | b |\n|---|---|</li></ul>'],
      ['> | a | b |\n|---|---|', '<blockquote><p>| a | b |\n|---|---|</p></blockquote>'],
      ['> a\n| b | c |\n|---|---|\n| 1 | 2 |', '<blockquote><p>a\n| b | c |\n|---|---|\n| 1 | 2 |</p></blockquote>'],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a table in an item or quote ends before a line that is not part of it, as in GFM', () => {
    const cases: [string, string][] = [
      ['> | a | b |\n> |---|---|\n> | 1 | 2 |\nlazy', `<blockquote>${TBL(['a', 'b'], ['1', '2'])}</blockquote><p>lazy</p>`],
      ['> a | b\n> --|--\nlazy', `<blockquote>${TBL_OPEN(['a', 'b'])}</blockquote><p>lazy</p>`],
      ['- | a | b |\n  |---|---|\n  | 1 | 2 |\nlazy', `<ul><li>${TBL(['a', 'b'], ['1', '2'])}</li></ul><p>lazy</p>`],
      ['> | a | b |\n> |---|---|\n| 1 | 2 |', `<blockquote>${TBL_OPEN(['a', 'b'])}</blockquote><p>| 1 | 2 |</p>`],
      ['- | a | b |\n  |---|---|\n| 1 | 2 |', `<ul><li>${TBL_OPEN(['a', 'b'])}</li></ul><p>| 1 | 2 |</p>`],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a table two containers deep ends before a lazy line, as in GFM', () => {
    const q = (x: string) => `<blockquote>${x}</blockquote>`;
    const li = (x: string) => `<ul><li>${x}</li></ul>`;
    const T = TBL_OPEN(['a', 'b']);
    const cases: [string, string][] = [
      ['> > | a | b |\n> > |---|---|\nlazy', `${q(q(T))}<p>lazy</p>`],
      ['> - | a | b |\n>   |---|---|\nlazy', `${q(li(T))}<p>lazy</p>`],
      ['- > | a | b |\n  > |---|---|\nlazy', `${li(q(T))}<p>lazy</p>`],
      ['> > | a | b |\n> > |---|---|\n> > | 1 | 2 |\nlazy', `${q(q(TBL(['a', 'b'], ['1', '2'])))}<p>lazy</p>`],
      ['> > | a | b |\n> > |---|---|\n> lazy', `${q(`${q(T)}<p>lazy</p>`)}`],
      ['> - - | a | b |\n>     |---|---|\nlazy', `${q(li(li(T)))}<p>lazy</p>`],
      ['> > a\nlazy', '<blockquote><blockquote><p>a\nlazy</p></blockquote></blockquote>'],
      ['> - a\nlazy', '<blockquote><ul><li>a\nlazy</li></ul></blockquote>'],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a delimiter row that starts with a list marker is a list item, as in GFM', () => {
    const cases: [string, string][] = [
      ['| | a | b |\n- |---|---|', '<p>| | a | b |</p><ul><li>|---|---|</li></ul>'],
      ['a | b\n- |---|', '<p>a | b</p><ul><li>|---|</li></ul>'],
      ['> | a | b |\n> - |---|---|', '<blockquote><p>| a | b |</p><ul><li>|---|---|</li></ul></blockquote>'],
      ['| a | b |\n-|-', `${TBL_OPEN(['a', 'b'])}`],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a lazy line that starts with a pipe waits for the next line like any pipe line after text, then stays text', () => {
    expect(html(renderOpen('- item\n| a | b |'))).toBe('<ul><li>item</li></ul>');
    expect(html(renderOpen('> quote\n| a'))).toBe('<blockquote><p>quote</p></blockquote>');
    expect(html(renderOpen('- item\n| a | b |\nmore'))).toBe('<ul><li>item\n| a | b |\nmore</li></ul>');
    expect(html(renderOpen('- item\n| a | b |\n|---'))).toBe('<ul><li>item\n| a | b |\n|---</li></ul>');
  });
  it('a lazy header over a delimiter row that is inside the item or quote is a table, as in GFM', () => {
    const cases: [string, string][] = [
      ['> a\n| b | c |\n> |---|---|\n> | 1 | 2 |', `<blockquote><p>a</p>${TBL(['b', 'c'], ['1', '2'])}</blockquote>`],
      ['> a\nfoo | bar\n> --|--\n> 1 | 2', `<blockquote><p>a</p>${TBL(['foo', 'bar'], ['1', '2'])}</blockquote>`],
      ['- a\n| b | c |\n  |---|---|\n  | 1 | 2 |', `<ul><li>a${TBL(['b', 'c'], ['1', '2'])}</li></ul>`],
    ];
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(html(render(md, split)), `${JSON.stringify(md)} ${split}`).toBe(want);
  });
  it('a line with a pipe stays visible while it is the last line, and is hidden only while a delimiter row is arriving', () => {
    expect(html(renderOpen('Intro\nuse a | b here'))).toBe('<p>Intro\nuse a | b here</p>');
    for (const open of ['Intro\na | b\n-', 'Intro\na | b\n--|', 'Intro\na | b\n--|--'])
      expect(html(renderOpen(open)), JSON.stringify(open)).toBe('<p>Intro</p>');
    expect(html(renderOpen('Intro\na | b\n--|--\n'))).toBe(`<p>Intro</p>${TBL_OPEN(['a', 'b'])}`);
    expect(html(renderOpen('Intro\na | b\nmore'))).toBe('<p>Intro\na | b\nmore</p>');
  });
  it('a pipe line after text waits for the next line before it is shown, and then becomes a table head or text', () => {
    for (const open of ['Intro\n| a | b |', 'Intro\n| a | b |\n|', 'Intro\n| a | b |\n|--', 'Intro\n| a | b |\n| -'])
      expect(html(renderOpen(open)), JSON.stringify(open)).toBe('<p>Intro</p>');
    expect(html(renderOpen('Intro\n| a | b |\n|---|---|'))).toBe('<p>Intro</p>');
    expect(html(renderOpen('Intro\n| a | b |\n|---|---|\n'))).toBe(`<p>Intro</p>${TBL_OPEN(['a', 'b'])}`);
    expect(html(renderOpen('Intro\n| a | b |\nmore'))).toBe('<p>Intro\n| a | b |\nmore</p>');
  });
  it('while a delimiter row is still arriving and can still grow to the header width, the table head shows', () => {
    const head =
      '<div tabindex="0" role="group" aria-label="Table"><table><thead><tr><th>a</th><th>b</th><th>c</th></tr></thead><tbody></tbody></table></div>';
    for (const row of ['|---', '|---|--', '|---|---|', '|---|---|---']) expect(html(renderOpen(`| a | b | c |\n${row}`)), row).toBe(head);
    expect(html(renderOpen('| a | b |\n|---|---|---'))).toBe('<p>| a | b |\n|---|---|---</p>');
  });
  it('a header that can no longer be a table becomes text once its delimiter row ends', () => {
    expect(html(renderOpen('| a | b | c |\n|---|---|\n'))).toBe('<p>| a | b | c |\n|---|---|</p>');
  });
  it('three tildes never strike text out, even while the text is still open', () => {
    expect(html(renderOpen('a ~~~x'))).toBe('<p>a ~~~x</p>');
  });
});

describe('alerts', () => {
  const A = (kind: string, title: string, body = '') =>
    `<blockquote class="limmat-alert limmat-alert-${kind}"><p class="limmat-alert-title">${title}</p>${body}</blockquote>`;
  const raw = (md: string, split: 'whole' | 'char' = 'whole') => render(md, split).innerHTML;
  const both = (cases: [string, string][], fn: (s: string, split: 'whole' | 'char') => string = raw) => {
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(fn(md, split), `${JSON.stringify(md)} ${split}`).toBe(want);
  };
  it('a block quote that starts with [!TYPE] on its own line is an alert, for all five types and any letter case', () => {
    both([
      ['> [!NOTE]\n> Useful', A('note', 'Note', '<p>Useful</p>')],
      ['> [!TIP]\n> Useful', A('tip', 'Tip', '<p>Useful</p>')],
      ['> [!IMPORTANT]\n> Useful', A('important', 'Important', '<p>Useful</p>')],
      ['> [!WARNING]\n> Useful', A('warning', 'Warning', '<p>Useful</p>')],
      ['> [!CAUTION]\n> Useful', A('caution', 'Caution', '<p>Useful</p>')],
      ['> [!note]\n> Useful', A('note', 'Note', '<p>Useful</p>')],
      ['> [!Warning]  \n> Useful', A('warning', 'Warning', '<p>Useful</p>')],
      ['>[!NOTE]\n>Useful', A('note', 'Note', '<p>Useful</p>')],
    ]);
  });
  it('the body can hold any blocks, and a lazy line continues its paragraph', () => {
    both([
      ['> [!WARNING]\n> - a\n> - b', A('warning', 'Warning', '<ul class="limmat-list"><li>a</li><li>b</li></ul>')],
      ['> [!NOTE]\n> a\n>\n> b', A('note', 'Note', '<p>a</p><p>b</p>')],
      ['> [!NOTE]\n> **a** and `b`', A('note', 'Note', '<p><strong>a</strong> and <code class="limmat-inline-code">b</code></p>')],
      ['> [!NOTE]\nlazy', A('note', 'Note', '<p>lazy</p>')],
      ['> [!NOTE]\n> a\n\nafter', `${A('note', 'Note', '<p>a</p>')}<p>after</p>`],
    ]);
  });
  it('a marker with no content after it is no alert, as on GitHub', () => {
    const q = (x: string) => `<blockquote>${x}</blockquote>`;
    both([
      ['> [!NOTE]', q('<p>[!NOTE]</p>')],
      ['> [!NOTE]\n', q('<p>[!NOTE]</p>')],
      ['> [!NOTE]\n>', q('<p>[!NOTE]</p>')],
      ['> [!NOTE]\n> ', q('<p>[!NOTE]</p>')],
      ['> [!NOTE]\n\nafter', `${q('<p>[!NOTE]</p>')}<p>after</p>`],
      ['> [!NOTE]\n> \n> x', A('note', 'Note', '<p>x</p>')],
    ]);
  });
  it('anything else stays a plain block quote, as before', () => {
    const q = (x: string) => `<blockquote>${x}</blockquote>`;
    both([
      ['> [!NOTE] same line', q('<p>[!NOTE] same line</p>')],
      ['> [!NOTES]\n> x', q('<p>[!NOTES]\nx</p>')],
      ['> [!INFO]\n> x', q('<p>[!INFO]\nx</p>')],
      ['> [!NOTE\n> x', q('<p>[!NOTE\nx</p>')],
      ['> [! NOTE]\n> x', q('<p>[! NOTE]\nx</p>')],
      ['> text\n> [!NOTE]', q('<p>text\n[!NOTE]</p>')],
      ['> [!NOTE', q('<p>[!NOTE</p>')],
      ['[!NOTE]\n> x', `<p>[!NOTE]</p>${q('<p>x</p>')}`],
      ['> > [!NOTE]\n> > x', q(q('<p>[!NOTE]\nx</p>'))],
      ['- > [!NOTE]\n  > x', `<ul class="limmat-list"><li>${q('<p>[!NOTE]\nx</p>')}</li></ul>`],
    ]);
  });
  it('an alert inside another quote, a list item, or a details block is a plain quote, as on GitHub', () => {
    expect(render('> a\n>\n> > [!NOTE]\n> > x').innerHTML).not.toContain('alert');
    expect(render('<details>\n\n> [!NOTE]\n> x\n\n</details>').innerHTML).not.toContain('alert');
  });
  it('the title uses labels, and a blank label keeps the English word', () => {
    const r = (labels: Record<string, string>) => {
      const root = document.createElement('div');
      const x = createRenderer(root, { throttleMs: 0, labels });
      x.write('> [!TIP]\n> a\n\n> [!CAUTION]\n> b');
      x.end();
      return Array.from(root.querySelectorAll('.limmat-alert-title')).map((e) => e.textContent);
    };
    expect(r({ tip: 'Tipp', caution: 'Achtung' })).toEqual(['Tipp', 'Achtung']);
    expect(r({ tip: '', caution: '  ' })).toEqual(['Tip', 'Caution']);
  });
  it('a title with a custom classPrefix uses it', () => {
    const root = document.createElement('div');
    const x = createRenderer(root, { throttleMs: 0, classPrefix: 'zz' });
    x.write('> [!NOTE]\n> a');
    x.end();
    expect(root.innerHTML).toBe('<blockquote class="zz-alert zz-alert-note"><p class="zz-alert-title">Note</p><p>a</p></blockquote>');
  });
  it('while the marker is still arriving or has no content yet, nothing of it shows, and the title appears with the first content', () => {
    const q = (x = '') => `<blockquote>${x}</blockquote>`;
    const open = (md: string) => renderOpen(md).innerHTML;
    for (const md of [
      '> [',
      '> [!',
      '> [!N',
      '> [!NOTE',
      '> [!NOTE]',
      '> [!NOTE]  ',
      '> [!caut',
      '> [!NOTE]\n',
      '> [!NOTE]\n>',
      '> [!NOTE]\n> ',
    ]) {
      expect(open(md), JSON.stringify(md)).toBe(q());
    }
    expect(open('> [!NOTE]\n> te')).toBe(A('note', 'Note', '<p>te</p>'));
    expect(open('> [!NOTE] t')).toBe(q('<p>[!NOTE] t</p>'));
    // An open bracket is not shown while it can still become a link, so these two lose their `[` until the reply ends.
    expect(open('> [!NOTEX')).toBe(q('<p>!NOTEX</p>'));
    expect(open('> [x')).toBe(q('<p>x</p>'));
  });
  it('a held first line is the same one-character-at-a-time as in one write, and at the end it becomes text if it is no alert', () => {
    for (const md of ['> [!NOTE', '> [!', '> [', '> [!NOTE] x\n> y', '> [!NOTE]\n> y\n']) {
      expect(raw(md, 'char'), JSON.stringify(md)).toBe(raw(md, 'whole'));
    }
  });
});

describe('entities', () => {
  // Expected output comes from cmark-gfm 0.29 (numeric references, and the names amp, lt, gt, quot, apos, nbsp).
  const raw = (md: string, split: 'whole' | 'char' = 'whole') => html(render(md, split));
  const both = (cases: [string, string][], fn: (s: string, split: 'whole' | 'char') => string = raw) => {
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(fn(md, split), `${JSON.stringify(md)} ${split}`).toBe(want);
  };
  it('numeric references and the names amp, lt, gt, quot, apos, and nbsp become their character', () => {
    both([
      ['&amp; &lt; &gt; &quot; &apos;', '<p>&amp; &lt; &gt; " \'</p>'],
      ['a&nbsp;b', '<p>a&nbsp;b</p>'],
      ['&#35; &#x23; &#X23; &#0000065; &#x1F600;', '<p># # # A \u{1F600}</p>'],
      ['AT&amp;T and R&#38;D', '<p>AT&amp;T and R&amp;D</p>'],
    ]);
  });
  it('deliberate: other named references, like &copy;, &auml;, or &AMP;, stay literal, where the spec decodes all of HTML5', () => {
    // The full HTML5 table costs several kB, and a model writes the character itself. Numeric references always decode.
    both([['&copy; &auml; &AMP;', '<p>&amp;copy; &amp;auml; &amp;AMP;</p>']]);
  });
  it('a code point that does not exist becomes the replacement character', () => {
    both([
      ['&#0; &#xD800; &#x110000; &#1234567;', '<p>\uFFFD \uFFFD \uFFFD \uFFFD</p>'],
      ['&#xDFFF; &#xD7FF;', '<p>\uFFFD \uD7FF</p>'],
    ]);
  });
  it('a reference that is not valid stays literal, as in the spec', () => {
    both([
      ['&foo; &amp &Amp; &#; &#x; &#xZ; &#abc;', '<p>&amp;foo; &amp;amp &amp;Amp; &amp;#; &amp;#x; &amp;#xZ; &amp;#abc;</p>'],
      ['&#12345678; &#x1234567;', '<p>&amp;#12345678; &amp;#x1234567;</p>'],
      ['\\&amp; \\\\&amp;', '<p>&amp;amp; \\&amp;</p>'],
    ]);
  });
  it('a decoded character is only text: it never starts markup, a block, or a tag', () => {
    both([
      ['&lt;b&gt;x&lt;/b&gt;', '<p>&lt;b&gt;x&lt;/b&gt;</p>'],
      ['&#42;foo&#42; and &#95;bar&#95;', '<p>*foo* and _bar_</p>'],
      ['&#35; not a heading', '<p># not a heading</p>'],
      ['&#45; not a list', '<p>- not a list</p>'],
      ['&gt; not a quote', '<p>&gt; not a quote</p>'],
      ['&#96;not code&#96;', '<p>`not code`</p>'],
      ['&#91;a&#93;(/p/)', '<p>[a](/p/)</p>'],
      ['&#60;script&#62;alert(1)&#60;/script&#62;', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
    ]);
  });
  it('code spans and fenced code keep the text as written', () => {
    both([
      ['`&amp; &#35;`', '<p><code>&amp;amp; &amp;#35;</code></p>'],
      ['``&lt;``', '<p><code>&amp;lt;</code></p>'],
    ]);
    const code = (md: string) => render(md).querySelector('code')!.textContent;
    expect(code('```\n&amp; &#35;\n```')).toBe('&amp; &#35;');
  });
  it('they decode inside headings, emphasis, list items, quotes, tables, link text, and details', () => {
    both([
      ['# a &amp; b', '<h1>a &amp; b</h1>'],
      ['**a &lt; b**', '<p><strong>a &lt; b</strong></p>'],
      ['- a &gt; b', '<ul><li>a &gt; b</li></ul>'],
      ['> a &amp; b', '<blockquote><p>a &amp; b</p></blockquote>'],
      ['[a &amp; b](/p/)', '<p><a href="/p/">a &amp; b</a></p>'],
    ]);
    const cell = render('| a |\n|---|\n| x &amp; y |').querySelector('td')!.textContent;
    expect(cell).toBe('x & y');
    const sum = render('<details>\n<summary>a &amp; b</summary>\n\nbody\n\n</details>').querySelector('summary')!.textContent;
    expect(sum).toBe('a & b');
  });
  it('a link destination decodes them before the URL check, so a disguised javascript: is still refused', () => {
    both([
      ['[a](https://x.com/?a=1&amp;b=2)', '<p><a href="https://x.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">a</a></p>'],
      ['[a](<https://x.com/?a&#38;b>)', '<p><a href="https://x.com/?a&amp;b" target="_blank" rel="noopener noreferrer">a</a></p>'],
      ['[a](&#106;avascript:alert(1))', '<p>a</p>'],
      ['[a](&#x6A;avascript&colon;alert(1))', '<p>a</p>'],
      ['[a](java&#9;script:alert(1))', '<p>a</p>'],
      ['[a](java&#10;script:alert(1))', '<p>a</p>'],
      ['[a](&#47;&#47;evil.example)', '<p>a</p>'],
      ['![a](&#106;avascript:alert(1))', '<p><span>Image not shown: a</span></p>'],
    ]);
  });
  it('an autolink and a bare URL are not decoded', () => {
    both([
      [
        '<https://x.com/?a&amp;b>',
        '<p><a href="https://x.com/?a&amp;amp;b" target="_blank" rel="noopener noreferrer">https://x.com/?a&amp;amp;b</a></p>',
      ],
      [
        'https://x.com/?a&amp;b',
        '<p><a href="https://x.com/?a&amp;amp;b" target="_blank" rel="noopener noreferrer">https://x.com/?a&amp;amp;b</a></p>',
      ],
    ]);
  });
  it('while streaming, a reference that is still arriving is held back, and it shows as written once it cannot complete', () => {
    const open = (md: string) => html(renderOpen(md));
    for (const [md, want] of [
      ['a &', '<p>a </p>'],
      ['a &a', '<p>a </p>'],
      ['a &am', '<p>a </p>'],
      ['a &amp', '<p>a </p>'],
      ['a &amp;', '<p>a &amp;</p>'],
      ['a &#', '<p>a </p>'],
      ['a &#12', '<p>a </p>'],
      ['a &#x', '<p>a </p>'],
      ['a &#x1F60', '<p>a </p>'],
      ['a &#x1F600;', '<p>a \u{1F600}</p>'],
      ['AT&T', '<p>AT&amp;T</p>'],
      ['a &foo', '<p>a &amp;foo</p>'],
      ['a &#12345678', '<p>a &amp;#12345678</p>'],
      ['a &#xZ', '<p>a &amp;#xZ</p>'],
      ['**a &am', '<p><strong>a </strong></p>'],
      ['- a &am', '<ul><li>a </li></ul>'],
      ['> a &am', '<blockquote><p>a </p></blockquote>'],
    ] as [string, string][])
      expect(open(md), JSON.stringify(md)).toBe(want);
  });
  it('at the end of the message a half-typed reference is plain text', () => {
    expect(html(render('a &am'))).toBe('<p>a &amp;am</p>');
    expect(html(render('a &#12'))).toBe('<p>a &amp;#12</p>');
    expect(html(render('a &'))).toBe('<p>a &amp;</p>');
  });
});

describe('setext headings', () => {
  // Expected output comes from cmark-gfm 0.29.
  const raw = (md: string, split: 'whole' | 'char' = 'whole') => html(render(md, split));
  const both = (cases: [string, string][], fn: (s: string, split: 'whole' | 'char') => string = raw) => {
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(fn(md, split), `${JSON.stringify(md)} ${split}`).toBe(want);
  };
  it('a paragraph over a line of = is a level 1 heading, and over a line of - a level 2 heading', () => {
    both([
      ['Foo\n===', '<h1>Foo</h1>'],
      ['Foo\n---', '<h2>Foo</h2>'],
      ['Foo\n=', '<h1>Foo</h1>'],
      ['Foo\n-', '<h2>Foo</h2>'],
      ['Foo\n--', '<h2>Foo</h2>'],
      ['Foo\n==========', '<h1>Foo</h1>'],
      ['Foo\n===\n', '<h1>Foo</h1>'],
    ]);
  });
  it('the heading holds every line of the paragraph, with inline markup across them', () => {
    both([
      ['Foo\nbar\n---', '<h2>Foo\nbar</h2>'],
      ['Foo *bar\nbaz*\n====', '<h1>Foo <em>bar\nbaz</em></h1>'],
      ['  Foo\n  bar\n  ===', '<h1>Foo\nbar</h1>'],
      ['Foo  \n===', '<h1>Foo</h1>'],
      ['Foo\\\n===', '<h1>Foo\\</h1>'],
    ]);
  });
  it('the underline may be indented up to three spaces and followed by spaces', () => {
    both([
      ['Foo\n ===', '<h1>Foo</h1>'],
      ['Foo\n   ---', '<h2>Foo</h2>'],
      ['Foo\n===   ', '<h1>Foo</h1>'],
      ['Foo\n    ===', '<p>Foo\n===</p>'],
    ]);
  });
  it('anything else on the underline line keeps it paragraph text', () => {
    both([
      ['Foo\n= =', '<p>Foo\n= =</p>'],
      ['Foo\n==x', '<p>Foo\n==x</p>'],
      ['Foo\n=-=', '<p>Foo\n=-=</p>'],
      ['Foo\n--- x', '<p>Foo\n--- x</p>'],
      ['Foo\n***', '<p>Foo</p><hr>'],
      ['Foo\n___', '<p>Foo</p><hr>'],
    ]);
  });
  it('a line of --- with no paragraph above is still a rule, and a blank line keeps it one', () => {
    both([
      ['---', '<hr>'],
      ['Foo\n\n---', '<p>Foo</p><hr>'],
      ['Foo\n\n===', '<p>Foo</p><p>===</p>'],
      ['===', '<p>===</p>'],
      ['# Foo\n===', '<h1>Foo</h1><p>===</p>'],
      ['# Foo\n---', '<h1>Foo</h1><hr>'],
    ]);
  });
  it('the blocks around a setext heading are unchanged', () => {
    both([
      ['Foo\n---\nbar', '<h2>Foo</h2><p>bar</p>'],
      ['Foo\n===\nbar\nbaz\n---', '<h1>Foo</h1><h2>bar\nbaz</h2>'],
      ['Foo\n---\n\nbar', '<h2>Foo</h2><p>bar</p>'],
      ['before\n\nFoo\n===\n\n- a', '<p>before</p><h1>Foo</h1><ul><li>a</li></ul>'],
    ]);
  });
  it('it works inside a quote, a list item, and a details block, but a lazy line is never an underline', () => {
    both([
      ['> Foo\n> ===', '<blockquote><h1>Foo</h1></blockquote>'],
      ['> Foo\n===', '<blockquote><p>Foo\n===</p></blockquote>'],
      ['> foo\nbar\n===', '<blockquote><p>foo\nbar\n===</p></blockquote>'],
      ['> a\n---', '<blockquote><p>a</p></blockquote><hr>'],
      ['- Foo\n  ===', '<ul><li><h1>Foo</h1></li></ul>'],
      ['- Foo\n  ---', '<ul><li><h2>Foo</h2></li></ul>'],
      ['- Foo\n---', '<ul><li>Foo</li></ul><hr>'],
      ['- Foo\n===', '<ul><li>Foo\n===</li></ul>'],
      ['<details>\n<summary>S</summary>\n\nFoo\n---\n\n</details>', '<details><summary>S</summary><h2>Foo</h2></details>'],
      ['- Foo\n  ===\nbar', '<ul><li><h1>Foo</h1></li></ul><p>bar</p>'],
      ['> Foo\n> ===\nbar', '<blockquote><h1>Foo</h1></blockquote><p>bar</p>'],
    ]);
  });
  it('a line with a pipe over one run of dashes is a heading, and a real table is still a table', () => {
    both([
      ['a | b\n---', '<h2>a | b</h2>'],
      ['a | b\n-', '<h2>a | b</h2>'],
    ]);
    expect(render('a | b\n--|--\n1 | 2').querySelector('table')).not.toBeNull();
    expect(render('| a | b |\n|---|---|\n| 1 | 2 |').querySelector('table')).not.toBeNull();
  });
  it('while the underline is still arriving it is held back, so no = or - shows', () => {
    const open = (md: string) => html(renderOpen(md));
    for (const [md, want] of [
      ['Foo\n=', '<p>Foo</p>'],
      ['Foo\n==', '<p>Foo</p>'],
      ['Foo\n-', '<p>Foo</p>'],
      ['Foo\n--', '<p>Foo</p>'],
      ['Foo\n---', '<p>Foo</p>'],
      ['Foo\nbar\n==', '<p>Foo\nbar</p>'],
      ['Foo\n  ==', '<p>Foo</p>'],
      ['Foo\n==\n', '<h1>Foo</h1>'],
      ['Foo\n---\n', '<h2>Foo</h2>'],
      ['Foo\n==x', '<p>Foo\n==x</p>'],
      ['Foo\n--- x', '<p>Foo\n--- x</p>'],
      ['> Foo\n> ==', '<blockquote><p>Foo</p></blockquote>'],
      ['- Foo\n  --', '<ul><li>Foo</li></ul>'],
    ] as [string, string][])
      expect(open(md), JSON.stringify(md)).toBe(want);
  });
  it('when the message ends on an underline, it is a heading', () => {
    expect(html(render('Foo\n=='))).toBe('<h1>Foo</h1>');
    expect(html(render('Foo\n--'))).toBe('<h2>Foo</h2>');
  });
});

describe('indented code and tabs', () => {
  // Expected output comes from cmark-gfm 0.29. A code block is written as <pre>text</pre> to keep the strings short.
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const shape = (n: Node): string => {
    if (n.nodeType === 3) return esc(n.textContent ?? '');
    const e = n as Element;
    const tag = e.tagName.toLowerCase();
    if (e.classList.contains('limmat-code-block')) return `<pre>${esc(e.querySelector('code')!.textContent ?? '')}</pre>`;
    const kids = Array.from(e.childNodes).map(shape).join('');
    return tag === 'hr' || tag === 'br' ? `<${tag}>` : `<${tag}>${kids}</${tag}>`;
  };
  const kids = (root: Element) => Array.from(root.childNodes).map(shape).join('');
  const view = (md: string, split: 'whole' | 'char' = 'whole') => kids(render(md, split));
  const both = (cases: [string, string][]) => {
    for (const [md, want] of cases)
      for (const split of ['whole', 'char'] as const) expect(view(md, split), `${JSON.stringify(md)} ${split}`).toBe(want);
  };
  it('a list item whose text starts five columns or more after the marker opens with a code block', () => {
    // CommonMark examples 273, 274, and 7: the content starts one column after the marker, and the rest is indent.
    both([
      [
        '1.     indented code\n\n   paragraph\n\n       more code',
        '<ol><li><pre>indented code</pre><p>paragraph</p><pre>more code</pre></li></ol>',
      ],
      [
        '1.      indented code\n\n   paragraph\n\n       more code',
        '<ol><li><pre> indented code</pre><p>paragraph</p><pre>more code</pre></li></ol>',
      ],
      ['-\t\tfoo', '<ul><li><pre>  foo</pre></li></ul>'],
      ['-    four spaces is still text', '<ul><li>four spaces is still text</li></ul>'],
    ]);
  });
  it('a line indented four spaces or more, after a blank line or a block, is a code block', () => {
    both([
      ['    a simple\n      indented code block', '<pre>a simple\n  indented code block</pre>'],
      ['Paragraph\n\n    code\n\nAfter', '<p>Paragraph</p><pre>code</pre><p>After</p>'],
      ['# Heading\n    foo\nHeading\n------\n    foo\n----', '<h1>Heading</h1><pre>foo</pre><h2>Heading</h2><pre>foo</pre><hr>'],
      ['```\ncode\n```\n    after', '<pre>code</pre><pre>after</pre>'],
      ['a\n\n        deep', '<p>a</p><pre>    deep</pre>'],
      ['    code\n- list', '<pre>code</pre><ul><li>list</li></ul>'],
      [
        '| a |\n|---|\n| 1 |\n    x',
        '<div><table><thead><tr><th>a</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div><pre>x</pre>',
      ],
    ]);
  });
  it('the text is taken as written: no markup, no entities, trailing spaces kept', () => {
    both([
      ['    <a/>\n    *hi*\n\n    - one', '<pre>&lt;a/&gt;\n*hi*\n\n- one</pre>'],
      ['    # not a heading', '<pre># not a heading</pre>'],
      ['    > not a quote', '<pre>&gt; not a quote</pre>'],
      ['    | a | b |\n    |---|---|', '<pre>| a | b |\n|---|---|</pre>'],
      ['    ```\n    x\n    ```', '<pre>```\nx\n```</pre>'],
      ['    foo  ', '<pre>foo  </pre>'],
      ['    &amp; &#35;', '<pre>&amp;amp; &amp;#35;</pre>'],
      ['Options:\n\n    - a\n    - b', '<p>Options:</p><pre>- a\n- b</pre>'],
    ]);
  });
  it('blank lines stay inside the block, and the blank lines around it are dropped', () => {
    both([
      ['    chunk1\n\n    chunk2\n  \n \n \n    chunk3', '<pre>chunk1\n\nchunk2\n\n\n\nchunk3</pre>'],
      ['    a\n\n\n    b\nx', '<pre>a\n\n\nb</pre><p>x</p>'],
      ['\n    \n    foo\n    \n', '<pre>foo</pre>'],
      ['para\n\n    code\n    more\n\nafter\n\n    again', '<p>para</p><pre>code\nmore</pre><p>after</p><pre>again</pre>'],
      ['    code\n\n- list', '<pre>code</pre><ul><li>list</li></ul>'],
      ['    foo\nbar', '<pre>foo</pre><p>bar</p>'],
    ]);
  });
  it('an indented line cannot interrupt a paragraph, so it continues it', () => {
    both([
      ['Foo\n    bar', '<p>Foo\nbar</p>'],
      ['text\n    ===', '<p>text\n===</p>'],
      ['> a\n    lazy', '<blockquote><p>a\nlazy</p></blockquote>'],
    ]);
  });
  it('it works in a quote, and a line without > does not continue it', () => {
    both([
      ['>     code', '<blockquote><pre>code</pre></blockquote>'],
      ['> a\n>\n>     code', '<blockquote><p>a</p><pre>code</pre></blockquote>'],
      ['>     code\nlazy', '<blockquote><pre>code</pre></blockquote><p>lazy</p>'],
      ['>- --\n    1. -', '<blockquote><hr></blockquote><pre>1. -</pre>'],
    ]);
  });
  it('in a list item the code needs four more columns than the item text, and 4-space nesting still nests', () => {
    both([
      ['1. a\n    - b', '<ol><li>a<ul><li>b</li></ul></li></ol>'],
      ['- a\n    - b', '<ul><li>a<ul><li>b</li></ul></li></ul>'],
      ['   - x\n    *', '<ul><li>x\n*</li></ul>'],
      ['  1. x\n    -', '<ol><li>x\n-</li></ol>'],
      ['  1. x\n    - x', '<ol><li>x\n- x</li></ol>'],
      ['  1. x\n    # head', '<ol><li>x\n# head</li></ol>'],
      ['  1. x\n    ---', '<ol><li>x\n---</li></ol>'],
      ['  1. x\n    >', '<ol><li>x\n&gt;</li></ol>'],
      ['> * x\n    >', '<blockquote><ul><li>x\n&gt;</li></ul></blockquote>'],
    ]);
    const code = (md: string) => render(md).querySelector('li .limmat-code-block code')?.textContent;
    expect(code('- a\n\n      - b')).toBe('- b');
    expect(code('- a\n\n    text')).toBeUndefined();
  });
  it('a tab counts to the next multiple of four columns when it decides whether a line is indented code', () => {
    both([
      ['\tfoo\tbaz\t\tbim', '<pre>foo\tbaz\t\tbim</pre>'],
      ['  \tfoo\tbaz\t\tbim', '<pre>foo\tbaz\t\tbim</pre>'],
      ['    a\ta\n    \u1f50\ta', '<pre>a\ta\n\u1f50\ta</pre>'],
      ['    foo\n\tbar', '<pre>foo\nbar</pre>'],
      ['\t\tfoo', '<pre>\tfoo</pre>'],
      ['  \t  foo', '<pre>  foo</pre>'],
      ['Foo\n\tbar', '<p>Foo\nbar</p>'],
      ['    a\n\t\n\tb', '<pre>a\n\nb</pre>'],
    ]);
  });
  it('a tab inside code is kept, in a fence at the top level, in a list item, in a quote, and in details', () => {
    both([
      ['```\n\tx\n```', '<pre>\tx</pre>'],
      ['- a\n  ```\n  \tx\n  ```', '<ul><li>a<pre>\tx</pre></li></ul>'],
      ['> ```\n> \tx\n> ```', '<blockquote><pre>\tx</pre></blockquote>'],
      ['```make\nall:\n\tgcc x.c\n```', '<pre>all:\n\tgcc x.c</pre>'],
    ]);
    const details = render('<details>\n<summary>S</summary>\n\n```\n\tx\n```\n\n</details>').querySelector('code')!.textContent;
    expect(details).toBe('\tx');
  });
  it('while it is arriving: one to three spaces show nothing, the fourth space and a character make code', () => {
    const open = (md: string) => kids(renderOpen(md));
    for (const [md, want] of [
      ['a\n\n ', '<p>a</p>'],
      ['a\n\n   ', '<p>a</p>'],
      ['a\n\n    ', '<p>a</p>'],
      ['a\n\n    x', '<p>a</p><pre>x</pre>'],
      ['a\n\n    x\n\n', '<p>a</p><pre>x</pre>'],
      ['a\n\n    x\n  ', '<p>a</p><pre>x</pre>'],
      ['a\n\n    x\n\n    y', '<p>a</p><pre>x\n\ny</pre>'],
      ['a\n\n    x\nb', '<p>a</p><pre>x</pre><p>b</p>'],
      ['a\n    x', '<p>a\nx</p>'],
      ['\tfoo', '<pre>foo</pre>'],
    ] as [string, string][])
      expect(open(md), JSON.stringify(md)).toBe(want);
  });
  it('the Copy button copies the text without the indent', () => {
    const root = render('    a\n      b');
    expect(root.querySelector('.limmat-code-block code')!.textContent).toBe('a\n  b');
    expect(root.querySelector('.limmat-copy')).not.toBeNull();
  });
});

describe('loose lists', () => {
  // A blank line makes an item loose: its paragraphs get <p>. The spec makes the whole list loose, but an earlier item
  // is frozen before a later blank line arrives, so here an item is loose from the first blank line on (see `deliberate:`).
  const P = (t: string) => `<p>${t}</p>`;
  const flat = (md: string, split: 'whole' | 'char' = 'whole') =>
    html(render(md, split)).replace(
      /<div><div><button.*?<\/button><span role="status"><\/span><\/div><pre[^>]*><code>(.*?)<\/code><\/pre><\/div>/gs,
      '<pre>$1</pre>',
    );
  it.each([
    ['a blank line between two blocks of an item', '- a\n\n  b', `<ul><li>${P('a')}${P('b')}</li></ul>`],
    ['two blank lines between two blocks of an item', '- foo\n\n\n  bar', `<ul><li>${P('foo')}${P('bar')}</li></ul>`],
    ['an ordered item with a nested list after a blank line', '1.  foo\n\n    - bar', `<ol><li>${P('foo')}<ul><li>bar</li></ul></li></ol>`],
    ['a blank line between two items', '- a\n\n- b', `<ul><li>${P('a')}</li><li>${P('b')}</li></ul>`],
    ['items that come after a loose item stay loose', '- a\n\n- b\n- c', `<ul><li>${P('a')}</li><li>${P('b')}</li><li>${P('c')}</li></ul>`],
    [
      'an inner list that is loose does not make the item loose',
      '- a\n  - b\n\n  - c',
      `<ul><li>a<ul><li>${P('b')}</li><li>${P('c')}</li></ul></li></ul>`,
    ],
    [
      'a blank line before a new block of the item after a nested list',
      '- a\n  - b\n\n  c',
      `<ul><li>${P('a')}<ul><li>b</li></ul>${P('c')}</li></ul>`,
    ],
    [
      'the first paragraph of an item with a fence after a blank line',
      '1.  foo\n\n    ```\n    bar\n    ```\n\n    baz',
      `<ol><li>${P('foo')}<pre>bar</pre>${P('baz')}</li></ol>`,
    ],
    ['a quote in a loose item', '- a\n\n  > q', `<ul><li>${P('a')}<blockquote>${P('q')}</blockquote></li></ul>`],
    [
      'a task item that is loose keeps its box in the paragraph',
      '- [ ] a\n\n- [x] b',
      `<ul><li><p><input type="checkbox" disabled="" aria-label="Not completed">a</p></li><li><p><input type="checkbox" disabled="" checked="" aria-label="Completed">b</p></li></ul>`,
    ],
  ])('%s', (_name, md, expected) => {
    expect(flat(md)).toBe(expected);
    expect(flat(md, 'char')).toBe(expected);
  });

  it.each([
    ['a blank line after the last item', '- a\n- b\n\npara', `<ul><li>a</li><li>b</li></ul>${P('para')}`],
    ['a blank line inside a fence', '- a\n  ```\n  x\n\n  y\n  ```', '<ul><li>a<pre>x\n\ny</pre></li></ul>'],
    ['a blank line before a different kind of list', '- a\n\n1. b', `<ul><li>a</li></ul><ol><li>b</li></ol>`],
    ['a blank line before a list with another bullet', '- a\n\n* b', `<ul><li>a</li></ul><ul><li>b</li></ul>`],
    [
      'a blank line inside a nested list does not reach the outer item',
      '- a\n  - b\n\n  - c\n- d',
      `<ul><li>a<ul><li>${P('b')}</li><li>${P('c')}</li></ul></li><li>d</li></ul>`,
    ],
    ['lines of one paragraph', '- a\n  b\n- c', '<ul><li>a\nb</li><li>c</li></ul>'],
    ['a paragraph after a heading', '- Bar\n  ---\n  baz', '<ul><li><h2>Bar</h2>baz</li></ul>'],
    ['a paragraph after a fence', '- a\n  ```\n  x\n  ```\n  after', '<ul><li>a<pre>x</pre>after</li></ul>'],
    ['a paragraph after a rule', '- a\n  ***\n  b', '<ul><li>a<hr>b</li></ul>'],
  ])('stays tight: %s', (_name, md, expected) => {
    expect(flat(md)).toBe(expected);
    expect(flat(md, 'char')).toBe(expected);
  });

  it('deliberate: an item before the first blank line stays tight, where the spec makes the whole list loose', () => {
    // Item a is frozen when item b starts, before the blank line between b and c arrives.
    const md = '- a\n- b\n\n- c';
    expect(html(render(md))).toBe(`<ul><li>a</li><li>${P('b')}</li><li>${P('c')}</li></ul>`);
    expect(html(render(md, 'char'))).toBe(html(render(md)));
  });

  it('a list item turns loose when the blank line and the next item arrive, while streaming', () => {
    expect(html(renderOpen('- a\n'))).toBe('<ul><li>a</li></ul>');
    expect(html(renderOpen('- a\n\n'))).toBe('<ul><li>a</li></ul>');
    expect(html(renderOpen('- a\n\n-'))).toBe('<ul><li>a</li></ul>');
    expect(html(renderOpen('- a\n\n- b'))).toBe(`<ul><li>${P('a')}</li><li>${P('b')}</li></ul>`);
    expect(html(renderOpen('- a\n\n  b'))).toBe(`<ul><li>${P('a')}<p>b</p></li></ul>`);
  });

  it('an item stays tight when the line after its blank line is a rule, not an item', () => {
    for (const split of ['whole', 'char'] as const) expect(html(render('- a\n\n- - -', split))).toBe('<ul><li>a</li></ul><hr>');
  });
});

describe('tabs count to the next multiple of four columns, wherever a line is indented (#25)', () => {
  const W = (md: string) => render(md, 'whole').innerHTML;
  it('after a list marker, before a nested item, and on a continuation line', () => {
    expect(W('-\tfoo\n')).toBe('<ul class="limmat-list"><li>foo</li></ul>');
    expect(W('- a\n\t- b\n')).toBe('<ul class="limmat-list"><li>a<ul class="limmat-list"><li>b</li></ul></li></ul>');
    expect(W(' - foo\n   - bar\n\t - baz\n')).toBe(
      '<ul class="limmat-list"><li>foo<ul class="limmat-list"><li>bar<ul class="limmat-list"><li>baz</li></ul></li></ul></li></ul>',
    );
    expect(W('  - foo\n\n\tbar\n')).toBe('<ul class="limmat-list"><li><p>foo</p><p>bar</p></li></ul>');
  });
  it('a tab that is only partly used by a container leaves the rest of its columns', () => {
    const q = render('>\t\tfoo\n', 'whole');
    expect(q.querySelector('blockquote code')?.textContent).toBe('  foo');
    const li = render('- foo\n\n\t\tbar\n', 'whole');
    expect(li.querySelector('li > p')?.textContent).toBe('foo');
    expect(li.querySelector('li code')?.textContent).toBe('  bar');
  });
  it('a tab inside a fenced code block in a list item stays a tab', () => {
    const a = render('- x\n\n  \x60\x60\x60make\n  all:\n  \techo hi\n  \x60\x60\x60\n', 'whole');
    expect(a.querySelector('li code')?.textContent).toBe('all:\n\techo hi');
    const b = render('1. y\n\n   \x60\x60\x60\n   \tz\n   \x60\x60\x60\n', 'whole');
    expect(b.querySelector('li code')?.textContent).toBe('\tz');
  });
});

describe('CommonMark conformance fixes (#37)', () => {
  describe('link and image URLs are percent-encoded (#31)', () => {
    it.each([
      ['non-ASCII in a site path', '[a](/φου)', '<p><a href="/%CF%86%CE%BF%CF%85">a</a></p>'],
      [
        'non-ASCII in an absolute URL',
        '[a](https://x.com/Zürich)',
        '<p><a href="https://x.com/Z%C3%BCrich" target="_blank" rel="noopener noreferrer">a</a></p>',
      ],
      [
        'brackets in an autolink',
        '<https://x.com/?s=][r]>',
        '<p><a href="https://x.com/?s=%5D%5Br%5D" target="_blank" rel="noopener noreferrer">https://x.com/?s=][r]</a></p>',
      ],
      [
        'a backtick in an autolink',
        '<https://x.com/a`b>',
        '<p><a href="https://x.com/a%60b" target="_blank" rel="noopener noreferrer">https://x.com/a`b</a></p>',
      ],
      ['an existing %XX stays and a stray % is encoded', '[a](/a%20b%zz)', '<p><a href="/a%20b%25zz">a</a></p>'],
      [
        'deliberate: an IPv6 host keeps its brackets, which commonmark.js encodes into a URL no browser opens',
        '[a](http://[::1]:8080/x[1])',
        '<p><a href="http://[::1]:8080/x%5B1%5D" target="_blank" rel="noopener noreferrer">a</a></p>',
      ],
      ['a reference definition', '[a]\n\n[a]: /ü', '<p><a href="/%C3%BC">a</a></p>'],
    ])('%s', (_, md, want) => {
      expect(html(render(md))).toBe(want);
    });

    it('an image src is encoded too', () => {
      expect(render('![a](https://e.com/ü.png)').querySelector('img')?.getAttribute('src')).toBe('https://e.com/%C3%BC.png');
    });

    it('isPathAllowed sees the raw path and onLinkClick the encoded href', () => {
      const paths = new Set<string>();
      const clicks: string[] = [];
      const root = render('[a](/ü)', 'whole', {
        isPathAllowed: (p) => (paths.add(p), true),
        onLinkClick: (href) => (clicks.push(href), true),
      });
      root.querySelector('a')?.click();
      expect([...paths]).toEqual(['/ü']);
      expect(clicks).toEqual(['/%C3%BC']);
    });
  });

  describe('a shortcut reference may hold emphasis that pairs inside its brackets (#32)', () => {
    it.each([
      ['emphasis inside', '[*foo* bar]\n\n[*foo* bar]: /url', '<p><a href="/url"><em>foo</em> bar</a></p>'],
      ['strong inside', '[**foo** bar]\n\n[**foo** bar]: /url', '<p><a href="/url"><strong>foo</strong> bar</a></p>'],
      ['inside more brackets', '[[*foo* bar]]\n\n[*foo* bar]: /url', '<p>[<a href="/url"><em>foo</em> bar</a>]</p>'],
      [
        'an image',
        '![*foo* bar]\n\n[*foo* bar]: https://e.com/a.png',
        '<p><img alt="foo bar" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://e.com/a.png"></p>',
      ],
      ['deliberate: emphasis that reaches outside stays text', '*x [a*b]\n\n[a*b]: /url', '<p><em>x [a</em>b]</p>'],
      ['emphasis on both sides of the brackets', '*a [*b*] c*\n\n[*b*]: /url', '<p><em>a <a href="/url"><em>b</em></a> c</em></p>'],
      ['deliberate: a run that is only partly used inside stays text', '[**a*]\n\n[**a*]: /url', '<p>[*<em>a</em>]</p>'],
      ['with no definition it is the text as written', '[*foo* bar] and more', '<p>[<em>foo</em> bar] and more</p>'],
      [
        'a definition later in the message',
        '[*foo* bar] and more\n\n[*foo* bar]: /url',
        '<p><a href="/url"><em>foo</em> bar</a> and more</p>',
      ],
    ])('%s', (_, md, want) => {
      expect(html(render(md))).toBe(want);
    });
  });

  describe('small link parser fixes (#33)', () => {
    it.each([
      ['an escaped > does not close a pointy destination', '[link](<foo\\>)', '<p>[link](&lt;foo&gt;)</p>'],
      ['an escaped > inside a closed pointy destination', '[a](</u\\>x>)', '<p><a href="/u%3Ex">a</a></p>'],
      ['an undefined full reference shows its escapes resolved', '[bar][foo\\!]\n\n[foo!]: /url', '<p>[bar][foo!]</p>'],
      ['a backslash before a line ending does not hide it in a pointy destination', '[a](<b\\\nc>)', '<p>[a](&lt;b<br>c&gt;)</p>'],
      ['nor in a definition', '[a]: <b\\\nc>\n\n[a]', '<p>[a]: &lt;b<br>c&gt;</p><p>[a]</p>'],
    ])('%s', (_, md, want) => {
      expect(html(render(md))).toBe(want);
    });
  });

  describe('a paragraph of only definitions takes no setext underline (#34)', () => {
    it.each([
      ['= stays paragraph text', '[foo]: /url\n===\n[foo]', '<p>===\n<a href="/url">foo</a></p>'],
      [
        '- is a thematic break (micromark; commonmark.js adds an empty paragraph before it)',
        '[foo]: /url\n---\n[foo]',
        '<hr><p><a href="/url">foo</a></p>',
      ],
      ['a line of text before it is still a heading', '[foo]: /url\nbar\n===', '<h1>bar</h1>'],
      ['a short - underline is text', '[foo]: /url\n--\n[foo]', '<p>--\n<a href="/url">foo</a></p>'],
      ['in a list item', '- [a]: /u\n  ===\n  [a]', '<ul><li>===\n<a href="/u">a</a></li></ul>'],
      ['in a block quote', '> [foo]: /url\n> ===\n> [foo]', '<blockquote><p>===\n<a href="/url">foo</a></p></blockquote>'],
    ])('%s', (_, md, want) => {
      expect(html(render(md))).toBe(want);
    });
  });
  describe('a space, a no-break space, or a backslash in a URL path is percent-encoded (#36)', () => {
    const ext = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    it.each([
      ['a space in a pointy destination', '[a](</my uri>)', '<p><a href="/my%20uri">a</a></p>'],
      ['a space in an absolute URL', '[a](<https://x.com/Q3 report.pdf>)', `<p>${ext('https://x.com/Q3%20report.pdf', 'a')}</p>`],
      ['a no-break space', '[a](/url\u00a0x)', '<p><a href="/url%C2%A0x">a</a></p>'],
      ['a backslash in a site path', '[a](/a\\b)', '<p><a href="/a%5Cb">a</a></p>'],
      ['a backslash in a query', '[a](https://x.com/?q=a\\b)', `<p>${ext('https://x.com/?q=a%5Cb', 'a')}</p>`],
      [
        'a backslash in an autolink',
        '<https://example.com?find=\\*>',
        `<p>${ext('https://example.com?find=%5C*', 'https://example.com?find=\\*')}</p>`,
      ],
      ['a reference definition', '[foo]: /url\\bar\\*baz\n\n[foo]', '<p><a href="/url%5Cbar*baz">foo</a></p>'],
      [
        'deliberate: a backslash right after the first slash of a site path is refused, because browsers read /\\host as //host',
        '[a](/\\evil.com)',
        '<p>a</p>',
      ],
      ['deliberate: a backslash in the host is refused', '[a](https://a.com\\\\evil.com/x)', '<p>a</p>'],
      ['deliberate: a space in the host is refused', '[a](<https://a b.com/>)', '<p>a</p>'],
      ['deliberate: a space before the query of a mailto link is refused', '[a](<mailto:a b@x.com>)', '<p>a</p>'],
      ['deliberate: a tab is still refused', '[a](</a\tb>)', '<p>a</p>'],
    ])('%s', (_, md, want) => {
      expect(html(render(md))).toBe(want);
    });

    it('an image src is encoded too', () => {
      expect(render('![a](<https://e.com/a b.png>)').querySelector('img')?.getAttribute('src')).toBe('https://e.com/a%20b.png');
    });
  });
  describe('a relative URL is a link, resolved by the browser against the page (#35)', () => {
    it.each([
      ['a file name', '[a](guide.md)', '<p><a href="guide.md">a</a></p>'],
      ['a path with a line anchor', '[a](src/index.ts#L42)', '<p><a href="src/index.ts#L42">a</a></p>'],
      ['dot segments', '[a](./x) [b](../y)', '<p><a href="./x">a</a> <a href="../y">b</a></p>'],
      ['an anchor', '[a](#intro)', '<p><a href="#intro">a</a></p>'],
      ['a bare hash', '[a](#)', '<p><a href="#">a</a></p>'],
      ['a query', '[a](?q=1)', '<p><a href="?q=1">a</a></p>'],
      ['a colon after the first segment', '[a](./x:y)', '<p><a href="./x:y">a</a></p>'],
      ['a reference definition', '[a]\n\n[a]: docs/setup.md', '<p><a href="docs/setup.md">a</a></p>'],
      ['deliberate: a scheme that is not allowed is still text', '[a](x:y)', '<p>a</p>'],
      ['deliberate: a protocol-relative URL is still text', '[a](//evil.com)', '<p>a</p>'],
      [
        'deliberate: a relative path whose first segment holds a colon, an ampersand, or a percent sign is text, so no decoding can make it a scheme',
        '[a](javascript&colon;alert(1)) [b](javascript%3Aalert(1)) [c](a:b/c) [d](My%20Notes.md)',
        '<p>a b c d</p>',
      ],
      [
        'the same characters after the first segment are fine',
        '[a](docs/My%20Notes.md?x=1&y=2)',
        '<p><a href="docs/My%20Notes.md?x=1&amp;y=2">a</a></p>',
      ],
      ['deliberate: a leading backslash is still text', '[a](\\\\evil.com)', '<p>a</p>'],
    ])('%s', (_, md, want) => {
      expect(html(render(md))).toBe(want);
    });

    it('a relative image loads like a site path, also with an origin list', () => {
      expect(render('![a](diagram.png)').querySelector('img')?.getAttribute('src')).toBe('diagram.png');
      expect(
        render('![a](diagram.png)', 'whole', { images: ['https://cdn.e.com'] })
          .querySelector('img')
          ?.getAttribute('src'),
      ).toBe('diagram.png');
    });

    it('isPathAllowed sees the relative path and can refuse it, and onLinkClick gets it', () => {
      const paths = new Set<string>();
      const root = render('[a](guide.md) [b](/ok)', 'whole', { isPathAllowed: (p) => (paths.add(p), p.startsWith('/')) });
      expect(html(root)).toBe('<p>a <a href="/ok">b</a></p>');
      expect([...paths].sort()).toEqual(['/ok', 'guide.md']);
      const clicks: string[] = [];
      render('[a](src/x.ts#L1)', 'whole', { onLinkClick: (h) => (clicks.push(h), true) })
        .querySelector('a')
        ?.click();
      expect(clicks).toEqual(['src/x.ts#L1']);
    });
  });
});

describe('a duplicate footnote definition is ignored (#62)', () => {
  const norm = (s: string) => s.replace(/limmat-\d+-fn/g, 'limmat-N-fn');
  const fn = (md: string, split: 'whole' | 'char' | 'random' = 'whole') => norm(html(render(md, split, { footnotes: true })));
  const ref = (n: number) => `<sup><a href="#limmat-N-fn-${n}" id="limmat-N-fnref-${n}">${n}</a></sup>`;
  const note = (n: number, t: string) =>
    `<li id="limmat-N-fn-${n}" tabindex="-1"><p>${t} <a href="#limmat-N-fnref-${n}" aria-label="Back to reference ${n}">↩</a></p></li>`;
  const sec = (items: string) => `<section aria-label="Footnotes"><ol>${items}</ol></section>`;

  it.each(['whole', 'char', 'random'] as const)('the first definition wins, split %s', (split) => {
    expect(fn('a[^x]\n\n[^x]: first\n\n[^x]: dup', split)).toBe(`<p>a${ref(1)}</p>${sec(note(1, 'first'))}`);
  });

  it.each(['whole', 'char', 'random'] as const)('a repeat after other notes keeps one list, split %s', (split) => {
    const md = 'a[^x][^y]\n\n[^x]: first\n\n[^y]: second\n\n[^x]: dup[^q]\n\n[^y]: again\n\nafter';
    expect(fn(md, split)).toBe(`<p>a${ref(1)}${ref(2)}</p>${sec(note(1, 'first') + note(2, 'second'))}<p>after</p>`);
  });

  it('labels are compared without case', () => {
    expect(fn('a[^x]\n\n[^x]: first\n\n[^X]: dup\n')).toBe(`<p>a${ref(1)}</p>${sec(note(1, 'first'))}`);
  });

  it('the repeat is ignored while it is still arriving, and the first stays', () => {
    const root = renderOpen('a[^x]\n\n[^x]: first\n\n[^x]: du', { footnotes: true });
    expect(norm(html(root))).toBe(`<p>a${ref(1)}</p>${sec(note(1, 'first'))}`);
  });
});

describe('NUL becomes the replacement character (#63)', () => {
  const nul = String.fromCharCode(0);
  const bad = String.fromCharCode(0xfffd);
  it.each(['whole', 'char', 'random'] as const)('in text, a code span, and a fence, split %s', (split) => {
    const md = `x${nul}y \`c${nul}d\`\n\n\`\`\`\na${nul}b\n\`\`\`\n\n    i${nul}j\n`;
    const root = render(md, split);
    expect(html(root.querySelector('p')!)).toBe(`x${bad}y <code>c${bad}d</code>`);
    expect([...root.querySelectorAll('pre code')].map((c) => c.textContent)).toEqual([`a${bad}b`, `i${bad}j`]);
    expect(root.textContent).not.toContain(nul);
  });

  it('renderToString agrees', () => {
    expect(renderToString(`x${nul}y`)).toContain(`<p>x${bad}y</p>`);
  });
});

describe('link destinations and raw HTML tags shown as text (#61, #41)', () => {
  const a = (href: string, title = '') => `<a href="${href}"${title} target="_blank" rel="noopener noreferrer">`;
  it.each(['whole', 'char', 'random'] as const)('a plain destination with an unbalanced parenthesis is not a link, split %s', (split) => {
    expect(html(render('[a](](/u "t")', split))).toBe('<p>[a](](/u "t")</p>');
    expect(html(render('x[a]([a](https://x.com "t"),', split))).toBe(`<p>x[a](${a('https://x.com', ' title="t"')}a</a>,</p>`);
    expect(html(render('[a](u(v) "t")', split))).toBe('<p><a href="u(v)" title="t">a</a></p>');
  });

  it.each(['whole', 'char', 'random'] as const)('a title needs whitespace after a pointy destination, split %s', (split) => {
    expect(html(render('[a](<u/v>"t")', split))).toBe('<p>[a](&lt;u/v&gt;"t")</p>');
    expect(html(render("![a](<u/v>'t')", split))).toBe("<p>![a](&lt;u/v&gt;'t')</p>");
    expect(html(render('[a](<u/v>(t))', split))).toBe('<p>[a](&lt;u/v&gt;(t))</p>');
    expect(html(render('[a](<u/v> "t")', split))).toBe('<p><a href="u/v" title="t">a</a></p>');
    expect(html(render('[a](<u/v>\n"t")', split))).toBe('<p><a href="u/v" title="t">a</a></p>');
    expect(html(render('[a](<u/v>)', split))).toBe('<p><a href="u/v">a</a></p>');
  });

  it.each(['whole', 'char', 'random'] as const)('a tag or comment shown as text holds no autolink, split %s', (split) => {
    expect(html(render('<a href="https://x.com/docs">docs</a>', split))).toBe('<p>&lt;a href="https://x.com/docs"&gt;docs&lt;/a&gt;</p>');
    expect(html(render('<img src="https://x.com/a.png">', split))).toBe('<p>&lt;img src="https://x.com/a.png"&gt;</p>');
    expect(html(render("<video src='https://x.com/v.mp4'></video>", split))).toBe(
      "<p>&lt;video src='https://x.com/v.mp4'&gt;&lt;/video&gt;</p>",
    );
    expect(html(render('<img\nsrc=https://x.com/a.png alt="x">', split))).toBe('<p>&lt;img\nsrc=https://x.com/a.png alt="x"&gt;</p>');
    expect(html(render('<!-- see https://x.com/a -->', split))).toBe('<p>&lt;!-- see https://x.com/a --&gt;</p>');
    expect(html(render('<span title="*a*">x</span>', split))).toBe('<p>&lt;span title="*a*"&gt;x&lt;/span&gt;</p>');
  });

  it('a half-typed tag or comment shows no autolink while streaming, and the plain text rule is unchanged', () => {
    expect(html(renderOpen('<a href="https://x.com/docs"'))).toBe('<p>&lt;a href="https://x.com/docs"</p>');
    expect(html(renderOpen('<img src=https://x.com/a.png'))).toBe('<p>&lt;img src=https://x.com/a.png</p>');
    expect(html(renderOpen('<!-- see https://x.com/a'))).toBe('<p>&lt;!-- see https://x.com/a</p>');
    expect(html(render('see https://x.com/a.png">'))).toBe(`<p>see ${a('https://x.com/a.png%22%3E')}https://x.com/a.png"&gt;</a></p>`);
    expect(html(render('a < b and https://x.com/a'))).toBe(`<p>a &lt; b and ${a('https://x.com/a')}https://x.com/a</a></p>`);
    expect(html(render('<b>https://x.com/a</b>'))).toBe(`<p><b>${a('https://x.com/a')}https://x.com/a</a></b></p>`);
  });
});

describe('a lazy line that starts a list, and a tab after a marker (#59, #60)', () => {
  const OL2 = '<ol start="2"><li>x</li></ol>';
  it.each<[string, string]>([
    ['> q\n2. x', `<blockquote><p>q</p></blockquote>${OL2}`],
    ['> q\n10. f', '<blockquote><p>q</p></blockquote><ol start="10"><li>f</li></ol>'],
    ['> q\n2. x\n3. y', '<blockquote><p>q</p></blockquote><ol start="2"><li>x</li><li>y</li></ol>'],
    ['> q\n  2. x', `<blockquote><p>q</p></blockquote>${OL2}`],
    ['> q\n1. x', '<blockquote><p>q</p></blockquote><ol><li>x</li></ol>'],
    ['- a\n  > q\n  2. x', `<ul><li>a<blockquote><p>q</p></blockquote>${OL2}</li></ul>`],
    ['> - a\n> q\n> 2. x', `<blockquote><ul><li>a\nq</li></ul>${OL2}</blockquote>`],
    ['-\tx\ntext', '<ul><li>x\ntext</li></ul>'],
    ['1.\tx\nmore', '<ol><li>x\nmore</li></ol>'],
    ['>\tq\ntext', '<blockquote><p>q\ntext</p></blockquote>'],
    ['>\tq\n>\tr\ns', '<blockquote><p>q\nr\ns</p></blockquote>'],
    ['- \tx\n  b', '<ul><li>x\nb</li></ul>'],
  ])('%j', (md, want) => {
    expect(html(render(md))).toBe(want);
    expect(html(render(md, 'char'))).toBe(want);
    expect(html(render(md, 'random', {}, 7))).toBe(want);
  });
});
