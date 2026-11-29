// Reference links: [text][label], [label][], and [label], resolved by a "[label]: url" definition anywhere in the message.
import { describe, expect, it } from 'vitest';
import { createRenderer, type Options } from '../src/index';
import { renderToString } from '../src/server';
import { render, renderOpen } from './helpers/util';

const R = (md: string, o: Options = {}) => render(md, 'whole', o).innerHTML;
const O = (md: string, o: Options = {}) => renderOpen(md, o).innerHTML;
const ext = (href: string, text: string) =>
  '<a class="limmat-link" href="' + href + '" target="_blank" rel="noopener noreferrer">' + text + '</a>';
const site = (href: string, text: string, title?: string) =>
  '<a class="limmat-link" href="' + href + '"' + (title === undefined ? '' : ' title="' + title + '"') + '>' + text + '</a>';
const pend = (text: string) => '<a class="limmat-ref-pending">' + text + '</a>';

describe('reference links, finished text', () => {
  const cases: [string, string, string][] = [
    [
      'a definition after the link',
      'See [the docs][1].\n\n[1]: https://e.com/docs\n',
      '<p>See ' + ext('https://e.com/docs', 'the docs') + '.</p>',
    ],
    [
      'a definition before the link',
      '[1]: https://e.com/docs\n\nSee [the docs][1].\n',
      '<p>See ' + ext('https://e.com/docs', 'the docs') + '.</p>',
    ],
    ['a collapsed reference', '[Docs][] here\n\n[docs]: /d\n', '<p>' + site('/d', 'Docs') + ' here</p>'],
    [
      'a shortcut reference',
      'Try [Rustlings].\n\n[rustlings]: https://e.com/r\n',
      '<p>Try ' + ext('https://e.com/r', 'Rustlings') + '.</p>',
    ],
    ['labels match without case and with any run of spaces', '[a][Foo  Bar]\n\n[foo bar]: /u\n', '<p>' + site('/u', 'a') + '</p>'],
    ['the first definition wins', '[a][x]\n\n[x]: /one\n[x]: /two\n', '<p>' + site('/one', 'a') + '</p>'],
    [
      'a title in quotes, in parentheses, or on the next line',
      '[a][x] [b][y] [c][z]\n\n[x]: /x "t"\n[y]: /y (u)\n[z]: /z\n  \'v\'\n',
      '<p>' + site('/x', 'a', 't') + ' ' + site('/y', 'b', 'u') + ' ' + site('/z', 'c', 'v') + '</p>',
    ],
    ['a destination in angle brackets', '[a][x]\n\n[x]: <https://e.com/a(b)>\n', '<p>' + ext('https://e.com/a(b)', 'a') + '</p>'],
    ['emphasis inside the link text', '[*a*][x]\n\n[x]: /u\n', '<p>' + site('/u', '<em>a</em>') + '</p>'],
    [
      'a definition in a list item works for the whole message',
      '- [a]: /u\n\n[a]\n',
      '<ul class="limmat-list"><li></li></ul><p>' + site('/u', 'a') + '</p>',
    ],
    ['a definition in a quote works too', '> [q]: /q\n\n[q]\n', '<blockquote></blockquote><p>' + site('/q', 'q') + '</p>'],
    [
      'definitions before a paragraph leave the paragraph',
      '[a]: /a\n[b]: /b\nHello [a] and [b]\n',
      '<p>Hello ' + site('/a', 'a') + ' and ' + site('/b', 'b') + '</p>',
    ],
    [
      'an image reference',
      '![Ferris][f]\n\n[f]: https://e.com/f.png\n',
      '<p><img class="limmat-image" alt="Ferris" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://e.com/f.png"></p>',
    ],
  ];
  for (const [name, md, html] of cases) it(name, () => expect(R(md)).toBe(html));

  it('stays text without a definition', () => {
    expect(R('[a][b], [c][], and [sic] stay\n')).toBe('<p>[a][b], [c][], and [sic] stay</p>');
    expect(R('[foo][bar]\n\n[foo]: /u\n')).toBe('<p>[foo][bar]</p>'); // cmark-gfm: a full reference to an unknown label is text
  });

  it('a line that is not a definition stays text', () => {
    expect(R('[a]: /u "t" junk\n')).toBe('<p>[a]: /u "t" junk</p>');
    expect(R('Text\n[a]: /u\n\n[a]\n')).toBe('<p>Text\n[a]: /u</p><p>[a]</p>'); // a definition cannot interrupt a paragraph
  });

  it('an unsafe destination is text, like an inline link', () => {
    expect(R('[x][j]\n\n[j]: javascript:alert(1)\n')).toBe('<p>x</p>');
  });

  it('a hostile label never reaches an attribute', () => {
    const html = R('[a]["><img src=x onerror=alert(1)>]\n\n["><img src=x onerror=alert(1)>]: /u\n');
    expect(html).toBe('<p>' + site('/u', 'a') + '</p>');
  });

  it('works next to footnotes and citations, and a citation stays a citation', () => {
    expect(R('[Reuters][1] says[1].\n\n[1]: https://e.com/r\n', { citations: true })).toBe(
      '<p>' +
        ext('https://e.com/r', 'Reuters') +
        ' says<sup class="limmat-citation"><button type="button" data-cite="1" aria-label="Source 1">1</button></sup>.</p>',
    );
  });

  it('deliberate: a label that starts with ^ belongs to a footnote, as on GitHub, so it is never a link, even with footnotes off', () => {
    expect(R('A[^1]\n\n[^1]: /u\n')).toBe('<p>A[^1]</p><p>[^1]: /u</p>');
  });

  it('deliberate: a shortcut whose emphasis reaches outside its brackets is not a link, so emphasis never crosses a reference', () => {
    // commonmark.js: <p>*<a href="/url">foo*</a></p>. A shortcut is matched before emphasis here, and only with plain text.
    expect(R('*[foo*]\n\n[foo*]: /url\n')).toBe('<p><em>[foo</em>]</p>');
  });

  it('deliberate: a full reference waits for its own definition, so the brackets before it never fall back to a shortcut', () => {
    // commonmark.js: <p>[foo]<a href="/url">bar</a></p>. While streaming, [foo][bar] waits for a definition of bar, which may come
    // later, so the text that is shown never changes from one link to another.
    expect(R('[foo][bar][baz]\n\n[baz]: /url\n')).toBe('<p>[foo][bar]<a class="limmat-link" href="/url">baz</a></p>');
  });

  it('renders on the server', () => {
    expect(renderToString('[a][x]\n\n[x]: /u\n')).toBe('<p>' + site('/u', 'a') + '</p>');
  });
});

describe('reference links while streaming', () => {
  it('a definition waits for the start of the next line, which may hold its title', () => {
    expect(O('[a][z]\n\n[z]: /z\n')).toBe('<p>' + pend('a') + '</p>');
    expect(O("[a][z]\n\n[z]: /z\n  't")).toBe('<p>' + pend('a') + '</p>');
    expect(O("[a][z]\n\n[z]: /z\n  't'\n")).toBe('<p>' + site('/z', 'a', 't') + '</p>');
    expect(O('[a][z]\n\n[z]: /z\nx')).toBe('<p>' + site('/z', 'a') + '</p><p>x</p>');
  });
  it('a full reference waits as a link with no destination, and gets it when the definition arrives', () => {
    expect(O('See [the docs][1].\n\n')).toBe('<p>See ' + pend('the docs') + '.</p>');
    expect(O('See [the docs][1].\n\n[1]: https://e.co')).toBe('<p>See ' + pend('the docs') + '.</p>');
    expect(O('See [the docs][1].\n\n[1]: https://e.com/docs\n\nMore')).toBe(
      '<p>See ' + ext('https://e.com/docs', 'the docs') + '.</p><p>More</p>',
    );
  });

  it('a half-typed label never shows its brackets', () => {
    expect(O('See [the docs][')).toBe('<p>See ' + pend('the docs') + '</p>');
    expect(O('See [the docs][do')).toBe('<p>See ' + pend('the docs') + '</p>');
  });

  it('a definition line is hidden as it arrives', () => {
    expect(O('Hi\n\n[1]: ')).toBe('<p>Hi</p>');
    expect(O('Hi\n\n[1]: https://e.com "a ti')).toBe('<p>Hi</p>');
  });

  it('a shortcut stays text until its definition arrives', () => {
    expect(O('Try [Rustlings] now.\n\n')).toBe('<p>Try [Rustlings] now.</p>');
    expect(O('Try [Rustlings] now.\n\n[rustlings]: /r\n\nOk')).toBe('<p>Try ' + site('/r', 'Rustlings') + ' now.</p><p>Ok</p>');
  });

  it('a reference with no definition goes back to text at the end', () => {
    const el = document.createElement('div');
    const r = createRenderer(el, { throttleMs: 0 });
    r.write('See [the docs][1].\n\nMore text.\n');
    r.end();
    expect(el.innerHTML).toBe('<p>See [the docs][1].</p><p>More text.</p>');
  });
});
