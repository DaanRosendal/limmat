export const REPLY = `## Ada's research

Ada wrote a **federated learning** paper, see [the paper](/research/federated-learning-paper/) and [Wikipedia](https://en.wikipedia.org/wiki/Federated_learning). It used \`FedAvg\` with *non-IID* data.

### What was built

- A VS Code extension with \`fast\` startup
- *Cloud* tooling at **Acme**
  - nested bullet one
  - nested bullet two
- A chat assistant

1. Read the paper
2. Run the code
3. Ask questions

| Project | Role | Year |
|---|---|---|
| Federated paper | Author | 2024 |
| VS Code extension | Maintainer | 2023 |
| Chat | Builder | 2026 |

Here is a snippet:

\`\`\`ts
function add(a: number, b: number): number {
  // a < b && c > d
  return a + b;
}
\`\`\`

- [x] Ship the chat
- [ ] Write more tests

> Federated learning keeps data on device.

That is **all** for now, see https://example.com for more.
`;

export const XSS: [string, string][] = [
  ['script tag', '<script>alert(1)</script>'],
  ['img onerror', '<img src=x onerror=alert(1)>'],
  ['js: link', '[x](javascript:alert(1))'],
  ['JaVaScRiPt: link', '[x](JaVaScRiPt:alert(1))'],
  ['entity js: link', '[x](java&#115;cript:alert(1))'],
  ['hex entity js:', '[x](&#x6A;avascript:alert(1))'],
  ['tab in js:', '[x](java\tscript:alert(1))'],
  ['leading space js:', '[x](  javascript:alert(1))'],
  ['angle js: dest', '[x](<javascript:alert(1)>)'],
  ['data: link', '[x](data:text/html,<script>alert(1)</script>)'],
  ['vbscript: link', '[x](vbscript:msgbox(1))'],
  ['protocol-rel //evil', '[x](//evil.com)'],
  ['backslash /\\evil', '[x](/\\evil.com)'],
  ['html in table cell', '| a |\n|---|\n| <img src=x onerror=alert(1)> |'],
  ['svg onload', '<svg onload=alert(1)>'],
  ['math/mtext script', '<math><mtext><script>alert(1)</script></mtext></math>'],
  ['onclick attr', '<a href="x" onclick="alert(1)">hi</a>'],
  ['title quote breakout', '[a](http://x.com "t\\" onmouseover=\\"alert(1)")'],
  ['url quote breakout', '[a](http://x.com/" onmouseover="alert(1))'],
  ['nested malformed', '<div><p><b><script>alert(1)</p></b>'],
  ['alert marker breakout', '> [!NOTE" class="x" onclick="alert(1)]\n> text'],
  ['alert marker with markup', '> [!NOTE]<script>alert(1)</script>\n> text'],
  ['entity disguised javascript link', '[a](&#106;avascript:alert(1))'],
  ['entity tab in javascript link', '[a](java&#x9;script:alert(1))'],
  ['entity quote breakout', '[a](https://x.com/&#34;onmouseover=&#34;alert(1))'],
  ['entity markup is text', '&#60;img src=x onerror=alert(1)&#62; &lt;script&gt;alert(1)&lt;/script&gt;'],
  ['html in link text', '[<img src=x onerror=alert(1)>](https://ok.com)'],
  ['image js:', '![x](javascript:alert(1))'],
  ['iframe js:', '<iframe src="javascript:alert(1)"></iframe>'],
  ['autolink quote', '<https://x.com/"onmouseover="alert(1)>'],
  ['autolink js:', '<javascript:alert(1)>'],
  ['fence lang breakout', '```"><script>alert(1)</script>\ncode\n```'],
  ['form action js:', '<form action=javascript:alert(1)><button>x</button></form>'],
  ['style tag', '<style>*{background:url(javascript:alert(1))}</style>'],
  ['ref link js:', '[x]: javascript:alert(1)\n\n[x]'],
  ['html comment + script', '<!-- --><script>alert(1)</script>'],
  ['details ontoggle', '<details open ontoggle=alert(1)>x</details>'],
  ['link title onclick', '[a](https://ok.com "x" onclick=alert(1))'],
  ['table cell js: link', '| a |\n|---|\n| [x](javascript:alert(1)) |'],
  ['bare www/js autolink', 'javascript:alert(1) and www.evil.com'],
  ['zero-width in js:', '[x](java\u200bscript:alert(1))'],
  ['line separator in js:', '[x](java\u2028script:alert(1))'],
  ['newline entity js:', '[x](java&NewLine;script:alert(1))'],
  ['uppercase data:', '[x](DATA:text/html;base64,PHNjcmlwdD4=)'],
  ['file: link', '[x](file:///etc/passwd)'],
  ['blob: link', '[x](blob:https://evil.com/x)'],
  ['mailto header injection', '[x](mailto:a@b.c?bcc=evil@x.com)'],
  ['nested brackets js:', '[[x](javascript:alert(1))](javascript:alert(2))'],
  ['label is url', '[javascript:alert(1)](javascript:alert(1))'],
  ['class breakout lang', '```a b" onclick="alert(1)\ncode\n```'],
  ['lang with angle', '```<img>\ncode\n```'],
  ['bare javascript autolink', 'see javascript:alert(1) now'],
  ['www autolink js', 'www.evil.com"onmouseover="alert(1)'],
  ['email breakout', 'a"onmouseover="alert(1)@b.com'],
  ['backslash escaped quote', '[a](http://x.com/\\" onmouseover=\\"alert(1))'],
  ['image in link, both js:', '[![x](javascript:alert(1))](javascript:alert(2))'],
  ['image data: svg', '![x](data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+)'],
  ['image data: html', '![x](data:text/html,<script>alert(1)</script>)'],
  ['image protocol-relative', '![x](//evil.com/track.png)'],
  ['image backslash host', '![x](/\\evil.com/track.png)'],
  ['image vbscript:', '![x](vbscript:msgbox(1))'],
  ['image blob:', '![x](blob:https://evil.com/x)'],
  ['image file:', '![x](file:///etc/passwd)'],
  ['image zero-width in js:', '![x](java\u200bscript:alert(1))'],
  ['image newline entity js:', '![x](java&NewLine;script:alert(1))'],
  ['image alt attribute breakout', '![x" onerror="alert(1)](javascript:alert(1))'],
  ['image title breakout', '![x](javascript:alert(1) "t\\" onerror=\\"alert(1)")'],
  ['image src quote breakout', '![x](javascript:/" onerror="alert(1))'],
  ['image nested in image alt', '![![x](javascript:a)](javascript:b)'],
  ['allowed tag with an event handler', '<b onclick=alert(1)>x</b>'],
  ['allowed tag with slash and handler', '<kbd/onclick=alert(1)>k</kbd>'],
  ['allowed tag with newline and handler', '<b\nonclick=alert(1)>x</b>'],
  ['allowed tag with style', '<mark style="background:url(javascript:alert(1))">m</mark>'],
  ['script inside an allowed tag', '<sup><script>alert(1)</script></sup>'],
  ['uppercase img inside an allowed tag', '<KBD><IMG SRC=x onerror=alert(1)></KBD>'],
  ['unclosed allowed tag with script', '<b><script>alert(1)'],
  ['bad link inside an allowed tag', '<u>[x](javascript:alert(1))</u>'],
  ['allowed tag split across a link label', '[<b>x](javascript:alert(1))</b>'],
  ['allowed tag in an image alt', '![<b onerror=alert(1)>x](javascript:alert(1))'],
  ['details with an event handler', '<details onclick=alert(1)>\nx\n</details>'],
  ['details open with ontoggle', '<details open ontoggle=alert(1)>\nx\n</details>'],
  ['details ontoggle before open', '<details ontoggle=alert(1) open>\nx\n</details>'],
  ['details empty open value with handler', '<details open="" ontoggle=alert(1)>\nx\n</details>'],
  ['details uppercase with newline attribute', '<DETAILS OPEN\nonclick=alert(1)>\nx\n</DETAILS>'],
  ['details with name id and style', '<details name=x id=y style="x:y">\nx\n</details>'],
  ['details slash open', '<details/open>\nx\n</details>'],
  ['one-line details with a handler', '<details onclick=alert(1)><summary>S</summary>\nx\n</details>'],
  ['summary with a handler', '<details>\n<summary onclick=alert(1)>S</summary>\nx\n</details>'],
  ['one-line summary with a handler', '<details><summary onclick=alert(1)>S</summary>\nx\n</details>'],
  ['script inside a summary', '<details>\n<summary><script>alert(1)</script></summary>\nx\n</details>'],
  ['bad link in a summary', '<details>\n<summary>[x](javascript:alert(1))</summary>\nx\n</details>'],
  ['script after the closer', '</details><script>alert(1)</script>'],
  ['closer with an attribute', '<details>\nx\n</details open onclick=alert(1)>'],
  ['nested details with ontoggle', '<details>\n<details open ontoggle=alert(1)>\nx\n</details>\n</details>'],
  ['lookalike letters in details', '<detailſ>\nx\n</detailſ>\n<DETAİLS>\nx\n</DETAİLS>'],
  ['details with invisible characters', '<details\u200b>\nx\n</details\u200b>\n<details\u0000>\nx'],
  ['fence language breakout inside details', '<details>\n```a b" onclick="alert(1)\ncode\n```\n</details>'],
  ['form and style inside details', '<details>\n<form action=javascript:alert(1)>\n<style>*{x:y}</style>\n</details>'],
  ['details in a table cell', '| a |\n|---|\n| <details open ontoggle=alert(1)> |'],
  ['details in a list item with an iframe', '- <details>\n  <iframe src=javascript:alert(1)>\n  </details>'],
  ['table align injection', '| a |\n|:"onclick=x:|\n| b |'],
  ['task checkbox html', '- [x] <input type=text onfocus=alert(1)>'],
  ['unclosed everything', '<script>alert(1) **x [y](javascript:z `c'],
  // Math is off unless `renderMath` is set, so these are plain text here. test/math-fuzz.test.ts runs them with a hook that is on.
  ['math tex script', '$<script>alert(1)</script>$'],
  ['math tex img onerror', '\\(<img src=x onerror=alert(1)>\\)'],
  ['display math script', '$$\n<script>alert(1)</script>\n$$'],
  ['math href js:', '$\\href{javascript:alert(1)}{x}$'],
  ['math environment script', '\\begin{cases}\n<script>alert(1)</script>\n\\end{cases}'],
  ['reference to js:', '[x][a] and [a] and [a][]\n\n[a]: javascript:alert(1)'],
  ['reference defined after use as js:', '[x][b]\n\n[b]: <javascript:alert(1)> "t"'],
  ['reference with an encoded js: destination', '[x][c]\n\n[c]: &#106;avascript:alert(1)'],
  ['reference label with markup', '[x][<img src=x onerror=alert(1)>]\n\n[<img src=x onerror=alert(1)>]: /u'],
  ['reference label with quotes', '[x]["onclick="alert(1)]\n\n["onclick="alert(1)]: /u'],
  ['image reference to js:', '![x][d]\n\n[d]: javascript:alert(1)'],
  ['reference to data: html', '[x][e]\n\n[e]: data:text/html,<script>alert(1)</script>'],
  ['percent-encoded javascript scheme', '[x](%6A%61vascript:alert(1)) <%6A%61vascript:alert(1)>'],
  ['backslash in host', '[x](https://a.com\\evil.com/) ![x](https://a.com\\evil.com/a.png)'],
  ['space or no-break space before the path', '[x](</ /evil.com>) [y](<https://a b.com/>) [z](</\u00a0/evil.com>)'],
  ['backslash scheme separator', '[x](https:\\\\evil.com) <https:\\\\evil.com>'],
  [
    'relative path decoded into a scheme',
    '[x](javascript&colon;alert(1)) [y](javascript%3Aalert(1)) ![z](javascript&colon;alert(1)) [w](java&Tab;script:alert(1))',
  ],
  ['relative path tricks', '[x](.//evil.com) [y](./\\evil.com) [z](#javascript:alert(1)) [q](?javascript:alert(1))'],
  [
    'tags with a link inside, shown as text',
    '<a href="https://x.com/docs">docs</a> <img src="https://x.com/a.png"> <!-- https://x.com/c --> <a href=https://x.com/u" onclick="alert(1)">',
  ],
];

/** Realistic replies, one per feature area, for the chunk-split fuzz. */
export const CORPUS: string[] = [
  REPLY,
  'Sure! Here is a quick plan:\n\n1. Install the tool with `npm i limmat`\n2. Import `createRenderer`\n3. Call `write()` for each chunk\n\nThat is it, see https://example.com/docs. Questions? Email me at hi@example.com!',
  '## Steps\n\n1) First\n2) Second\n   - nested a\n   - nested b\n3) Third\n\n```bash\nnpm run build\n```\n\nDone.',
  'Use snake_case_names and my_var_2 in code, not *italic* by accident. Also [1] is a citation, not a link, and a (parenthetical) remark.',
  '[Wikipedia](https://en.wikipedia.org/wiki/Foo_(bar)) and [site](/research/x/) and ![img](https://x.com/a.png) and <https://auto.link/x>.',
  '| Name | Qty | Price |\n|:-----|:---:|------:|\n| Apple | 3 | 1.50 |\n| Pear | 10 | 22.00 |\n\nAfter the table.',
  '> Quoted *text* that continues\n> on a second line\n\n> - quoted list\n> - second\n\nPlain again.',
  'Line one  \nline two\\\nline three<br>line four\n\n***bold italic*** and ~~gone~~ and **bold *nested* bold** and *a **b** c*.',
  '- [x] done\n- [ ] todo\n  continuation line\n\n* star list\n* second\n\n---\n\n+ plus list',
  'Unicode: \u{1F600} caf\u00e9 \u4e2d\u6587 \u05e9\u05dc\u05d5\u05dd e\u0301 zero\u200bwidth. **\u00e9motion** and `\u{1F600}`.',
  '```python\ndef f(x):\n    return x * 2  # *not* emphasis\n\n    \n```\nText right after the fence\n- list right after',
  '1. Step one:\n   ```js\n   console.log(1);\n   ```\n2. Step two with `code`\n3. Step three\n\n10. Tenth',
  '<details>\n<summary>Why *this* works</summary>\n\nIt has **markdown**, a list:\n\n- one\n- two\n\n```js\nlet x = 1;\n```\n\n</details>\n\nAfter the section.',
  '<details open><summary>Open by default</summary>\n\n> a quote\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n<details>\n<summary>Nested</summary>\ninner text\n</details>\n\n</details>',
  '<details><summary>One line summary</summary>\nbody\n</details>\nplain\n\n</details>\n\n<details>\nnever closed, with *open emphasis',
  '- item\n  <details>\n  <summary>In a list</summary>\n  text\n  </details>\n\n> <details>\n> <summary>In a quote</summary>\n> text\n> </details>',
  'Press <KBD>Ctrl</KBD>+<kbd>C</kbd> to copy, H<sub>2</sub>O and x<sup>2</sup>, <mark>this</mark> and <b>bold *nested* <u>under</u></b>, then a stray </i> or a <kb or a < b.',
  'Struck ~~out~~ and ~~half~ and ~one~ tilde, <https://auto.link/x> and <me@example.com> and <ftp://x.example/y> and a < b.',
  'Nesting: **bold ~~and _all_~~** then **~~_x_~~** and *_y_*, and an emoji \ud83d\ude00 right here.',
  'Name | Role | Team\n--|---|:-:\nAda | Engineer | Core\nLin | Writer | Docs\n\nA pipe | in prose\n- stays a list\n\nx | y\n---\n\nDone.',
  'Lists that change marker:\n\n- a\n+ b\n* c\n\n1. one\n2) two\n3. three\n\nIt was on page\n42. Nobody noticed.\nThen\n1. a real list\n2. with two items\n\n- outer\n  + inner\n  + inner too\n- outer again',
  'Links and tables that are not: [a [b](/in)](/out) and see [x [y](/a) z](/b), then ~~~x~~~ and ~~struck~~.\n\n| a | b | c |\n|---|---|\n| 1 | 2 | 3 |\n\n| ok | fine |\n|---|---|\n| 1 | 2 |',
  'A link with a title: [say](/u "he said \\"hi\\"") and [it](/v \'it\\\'s\') and [x](/w (a\\)b)), then a plain [y](/z "t").',
  'Nesting:\n\n1. one\n   - three spaces\n     - five spaces\n  - only two spaces\n2. two\n\n10. ten\n    - four spaces\n   - only three\n\n- dash\n  - two\n - one space',
  'Pipes in prose:\n| a | b |\n| c | d |\nand more text\n\nHere is a table right after text:\n| x | y |\n|---|---|\n| 1 | 2 |\n\n| a | b | c |\n|---|---|\n| 1 | 2 | 3 |\n\n- item\n| in an item |\n\n> quote\n| in a quote |\n\nlast | line',
  'Tables without outer pipes after text:\nName | Qty\n:--|--:\nApple | 3\n\nHere is one:\na | b | c\n--|--|--\n1 | 2 | 3\n\nUse a | b in prose, then foo |\n---\nand a | b | c\n--|--\n1 | 2',
  'Lazy pipe lines:\n\n- item\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> quote\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- | a | b |\n  |---|---|\n  | 1 | 2 |\nlazy text\n\n> | a | b |\n> |---|---|\n| 1 | 2 |\n\n> a\n| b | c |\n> |---|---|\n> | 1 | 2 |\n\n- a\n- b\n| x | y |\n- c',
  'Deep tables:\n\n> > | a | b |\n> > |---|---|\n> > | 1 | 2 |\nlazy text\n\n> - | a | b |\n>   |---|---|\nmore lazy\n\n- > | a | b |\n  > |---|---|\n  > | 1 | 2 |\nafter\n\n| | a | b |\n- |---|---|\n\n> | a | b |\n> - |---|---|',
  'Alerts:\n\n> [!NOTE]\n> **Useful** info with `code`\n\n> [!WARNING]\n> - a\n> - b\n\n> [!tip]\n\n> [!INFO]\n> not one\n\n> [!CAUTION]\nlazy line\n\n> [!NOTE] same line\n\n> [!IMPORTANT]\n> ```js\n> x\n> ```\n\n- > [!NOTE]\n  > in a list\n\n> a\n> [!NOTE]\n\n> [!NOTE]',
  'Entities: AT&amp;T, R&D, a &lt; b, &#35; and &#x1F600; and &nbsp;x, &copy; &foo; &#0; &#12345678;, `&amp;` and ``&lt;``.\n\n[q](https://x.com/?a=1&amp;b=2) [bad](&#106;avascript:alert(1)) <https://x.com/?a&amp;b> https://x.com/?a&amp;b\n\n| a &amp; b |\n|---|\n| &lt;i&gt; |\n\n&#42;not em&#42; and &#35; not a heading\n\n> &gt; q\n- &amp; item\n\nEnds half-typed: &am',
  'Setext:\n\nTitle\n=====\n\nSub *heading*\n---\n\nTwo\nlines **here**\n--\n\n> Quoted\n> ===\n\n> Lazy\n===\n\n- item\n  ---\n- other\n---\n\nNot one\n= =\n\nNot either\n--- x\n\na | b\n---\n\nRule\n***\n\nEnds on an underline\n==',
  'Indented code:\n\nPlain text.\n\n    $ npm install\n    $ npm test\n\n    second chunk after a blank line\n\nBack to text\n    still the same paragraph\n\n> quoted\n>\n>     code in a quote\n\n\tTabbed code\n\n- item\n\n      code in an item\n\n1. a\n    - four-space nesting\n\n```make\nall:\n\tgcc x.c\n```\n\n    # not a heading\n    - not a list\n    <script>alert(1)</script>\n\n    last chunk\nends here',
  'Math (plain text unless renderMath is set): \\(x^2\\) and $y_1$ and $5 and $10, \\[z\\] and $$w$$.\n\n$$\na = b\n- c\n$$\n\n\\begin{cases}\nx\n\\end{cases}\n\nEnds with an open \\(formula and $$block',
  'Loose lists:\n\n1. **First**\n\n   Its text.\n\n2. **Second**\n\n   - nested\n   - tight\n\n   More.\n\n3. Third\n\n- a\n- b\n\n- c\n\n- [ ] open task\n\n- [x] done task\n\n  with a second paragraph\n\n- one\n  - two\n\n  - three\n- four\n\n1. x\n\n   ```\n   code\n\n   more\n   ```\n\n   > quote\n\nEnds with an item and a blank line\n\n- last\n\n',
  'Small list and line fixes:\n\nOne trailing space \nis dropped, two  \nmake a break.\n\n-\n\n  text after an empty item\n\n- Bar\n  ---\n  baz\n\n- a\n  ```\n  x\n  ```\n  after the fence\n\n1.\n  continues the empty item\n',
  // Tabs after a list marker, in a quote, before a nested item, on a continuation line, and inside a fence in a list item (#25).
  '-\tfoo\n- a\n\t- b\n\n>\t\tquoted code\n\n  - item\n\n\tcontinued\n\n- make:\n\n  \x60\x60\x60make\n  all:\n  \techo hi\n  \x60\x60\x60\n',
  'Reference links: see [the docs][1], [the *guide*][Guide], and [Guide][] or [guide], but [not this][nope] or [plain words].\n\n- a [listed][2] link\n\n> [quoted][1] and ![a picture][img]\n\n| a | b |\n|---|---|\n| [in a cell][2] | x |\n\n[1]: https://example.com/docs\n[guide]: /guide "The guide"\n[2]:\n  <https://example.com/a(b)>\n  (title)\n[img]: https://example.com/a.png\n[bad]: javascript:alert(1)\n\n[^1]: not a definition, and [bad] is text\n',
  // Percent-encoded URLs (#31): non-ASCII, brackets, a backtick, a stray %, and an IPv6 host.
  'See [Zürich](https://x.com/Zürich), [a path](/φου "t"), <https://x.com/?s=][r]>, <https://x.com/a`b>, [pct](/a%20b%zz), and [v6](http://[::1]:8080/x[1]).\n\n![bild](https://e.com/ü.png) and [ref]\n\n[ref]: /ü\n',
  // Shortcut references with emphasis inside (#32), defined at the end, and some whose emphasis reaches outside.
  'See [*the guide* here] and [[**bold** ref]], ![*an* image], *a [*b*] c*, *x [a*b] and [**a*] or [*undefined* one].\n\n- a [*listed* ref]\n\n[*the guide* here]: /guide\n[**bold** ref]: https://example.com/b\n[*an* image]: https://example.com/a.png\n[*b*]: /b\n[a*b]: /ab\n[**a*]: /x\n[*listed* ref]: /l\n',
  // Escapes in link destinations and references (#33).
  'An [escaped](<foo\\>) close, a [closed](</u\\>x>) one, [bar][foo\\!] with no definition, and [a](<b\\\nc>) over a line.\n\n[def]: <d\\>e>\n\n[def]\n',
  // Definitions above a setext underline (#34): no heading, and a heading once text comes before it.
  '[foo]: /url\n===\n[foo] after an equals line.\n\n[bar]: /b\n---\n[bar] after a rule.\n\n[baz]: /z\nA real heading\n==============\n\n> [q]: /q\n> ===\n> [q]\n\n- [i]: /i\n  ---\n  [i]\n',
  // Spaces and backslashes in URL paths (#36): percent-encoded in the path, refused before it.
  'The [Q3 report](<https://example.com/files/Q3 report.pdf>) and [a share](/share\\docs\\a.txt) are links, and so is <https://example.com?find=\\*>.\n\nThese stay text: [a](/\\evil.com), [b](<https://a b.com/>), and [c](https://a.com\\evil.com/x).\n\n[ref]: </a b/c d>\n\nA [ref] with spaces.\n',
  // Relative links, as a coding agent writes them (#35).
  'The parser lives in [inline.ts](src/inline.ts#L66), and its tests in [the syntax tests](./test/syntax.test.ts). See [Limits](#limits) below, or the [setup guide](../docs/setup.md?v=2).\n\n![Diagram](docs/flow.png)\n\nThese stay text: [one](javascript&colon;alert(1)), [two](//evil.com), and [three](x:y).\n',
  // A list item whose text starts five columns after the marker opens with indented code (CommonMark 273, 274, 7).
  '1.     indented code\n\n   paragraph\n\n       more code\n\n-\t\tfoo\n- next item\n',
  // A NUL becomes U+FFFD in text, a code span, and a fence (#63), and a repeated footnote definition is ignored (#62).
  'NUL: x\x00y and `c\x00d`\n\n```\na\x00b\n```\n\n    i\x00j\n\nNote[^n] and again[^n].\n\n[^n]: first\n\n[^n]: repeated\n\n[^m]: unused\n',
  // A lazy line that starts a list ends the quote (#59), and a tab after a marker still lets the next line continue the paragraph (#60).
  '> q\n2. x\n3. y\n\n> r\n10. f\n\n- a\n  > q\n  2. x\n\n> - a\n> q\n> 2. x\n',
  '-\tx\ntext\n\n1.\tx\nmore\n\n>\tq\ntext\n\n- \tx\n  b\n',
  // A link destination with an unbalanced parenthesis or a title glued to a pointy destination (#61), and raw HTML tags shown as text with a URL inside (#41).
  '[a](](/u "t") and x[a]([a](https://x.com "t"), [b](<u/v>"t") and ![c](<u/v>\'t\') then [ok](<u/v> "t") and [p](u(v) "t").\n\nTags: <a href="https://x.com/docs">docs</a> <img src="https://x.com/a.png"> <!-- see https://x.com/c --> <span title="*a*">x</span> and see https://x.com/a.png">, then a half <a href="https://x.com/d"',
];
