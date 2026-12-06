// Inline markdown to a small tree. Tokenizing is one pass, emphasis uses the CommonMark delimiter stack (linear),
// and `spec` closes unfinished constructs speculatively so a half-streamed reply never shows raw markers.

/** The HTML tags that become elements, only when written without attributes. The `allowedHtmlTags` option can narrow this list but never extend it. */
export const HTML_TAGS = ['b', 'strong', 'i', 'em', 'u', 's', 'del', 'ins', 'mark', 'small', 'kbd', 'sub', 'sup'] as const;
const DEFAULT_TAGS: ReadonlySet<string> = new Set(HTML_TAGS);

/** What parseInline returns: a finished tree, ready to turn into DOM. Only these shapes ever leave this module. */
export type Inline =
  | { k: 't'; s: string } // text
  | { k: 'c'; s: string } // inline code
  | { k: 'br' }
  | { k: 'e'; tag: 'em' | 'strong' | 'del' | (typeof HTML_TAGS)[number]; kids: Inline[] }
  | { k: 'l'; href: string; title?: string; img: boolean; kids: Inline[]; ref?: string; sc?: true; tl?: string } // link, or image (img: `kids` are its alt text). `ref`: a reference link's label, normalized, whose destination is looked up when it renders (`sc`: a shortcut `[label]`, `tl`: the raw `][label]` after the text)
  | { k: 'a'; s: string; href: string; ang?: true } // autolink, the text is the URL or email (`ang`: written in angle brackets)
  | { k: 'f'; s: string } // footnote reference, `s` is its label
  | { k: 'r'; s: string; raw: string } // citation: its id ('1', 'web:1'), and on the first of a group the text it was written as
  | { k: 'm'; s: string; disp: boolean; open?: true }; // math: the tex (`open`: its closing delimiter has not arrived yet, so the tex shows as plain text)

/** Which math syntax parseInline looks for, when the `renderMath` option is on. The backslash and double dollar forms are always on. */
export interface MathOpts {
  dollar: boolean; // single `$...$`
}

/**
 * Working node used while parsing. One loose shape (rather than a union) because delimiter nodes are rewritten in
 * place as the CommonMark delimiter stack resolves, and esbuild does not mangle property names, so keep them short.
 */
interface N {
  k: 't' | 'c' | 'br' | 'e' | 'l' | 'a' | 'd' | '[' | 'h' | 'g' | 'm' | 'f' | 'r'; // text, code, break, emphasis, link, autolink, delimiter run, open bracket, list head, HTML tag token, math, footnote reference, citation
  s?: string; // text, code, or autolink text, or the source text of an HTML tag token
  tag?: string; // emphasis or HTML element name
  kids?: N[]; // children of emphasis and links
  href?: string; // link or autolink target, not yet checked by safeUrl
  title?: string; // a link or image title
  ang?: true; // autolink written in angle brackets
  disp?: boolean; // display math
  open?: true; // math that is still open
  img?: boolean; // image rather than link
  d?: number; // nesting depth of this node's subtree, capped at MAXDEPTH
  ch?: string; // delimiter character (* _ ~)
  raw?: string; // a citation as written (on the first of a group)
  at?: number; // where the text inside an open bracket starts in the source
  ref?: string; // a reference link's normalized label
  sc?: true; // a shortcut reference
  tl?: string; // the raw `][label]` of a full reference
  n?: number; // delimiter run length still unmatched
  o?: boolean; // delimiter can open emphasis, or the HTML tag token is an opening tag
  c?: boolean; // delimiter can close emphasis
  orig?: number; // delimiter run length when first seen (rule of 3)
  p?: N | null; // previous node in the delimiter list
  x?: N | null; // next node in the delimiter list
}

const PUNCT = /[\p{P}\p{S}]/u;
const WS = /\s/;
const ESC = /[!-/:-@[-`{-~]/;
const WORD = /[A-Za-z0-9_]/;
const BR = /<br\s*\/?>/iy;
const TAG = /<(\/?)([A-Za-z]+)>/y;
const AUTO = /<([A-Za-z][A-Za-z0-9+.-]*:[^\s<>]*|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)>/y;
// A `<` to the end of the text that is already an autolink in the making (a scheme and colon, or a name and @), held back while streaming.
const PARTIAL_AUTO = /<(?:[A-Za-z][\w.+-]*:[^\s<>]*|[\w.+-]+@[\w.-]*)$/y;
const URLRE = /(?:https?:\/\/|www\.)[^\s<\]]+/iy;
const DOMAIN = /[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/y;
// A numeric reference (1 to 7 digits, or x and 1 to 6 hex digits) or one of six names.
const ENT = /&(?:#([0-9]{1,7})|#[xX]([0-9a-fA-F]{1,6})|(amp|lt|gt|quot|apos|nbsp));/y;
// Only these six names decode (a deliberate difference): the full HTML5 table costs several kB, and a model writes the
// character itself. Numeric references always decode.
const NAMES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
// The same references and the backslash escapes, decoded in a link destination.
const DEST_ESC = /\\([!-/:-@[-`{-~])|&(?:#([0-9]{1,7})|#[xX]([0-9a-fA-F]{1,6})|(amp|lt|gt|quot|apos|nbsp));/g;
// The text from a `&` to the end that could still become a reference, held back while streaming.
const PARTIAL_ENT = /^&(?:#(?:[0-9]{0,7}|[xX][0-9a-fA-F]{0,6})|[a-z]{0,4})$/;
const DIGIT = /[0-9]/;
const MAXDEST = 8192; // most servers refuse longer request lines (Apache 8190, nginx 8 KB), so a longer link would be dead anyway
const MAXDEPTH = 30;

/** A link label as CommonMark matches it: case folded (`.toLowerCase().toUpperCase()` also maps `ß` to `SS`), runs of space as one. */
export const normLabel = (l: string) => l.trim().replace(/\s+/g, ' ').toLowerCase().toUpperCase();
/**
 * A label has at most 999 characters, something besides space, and no bracket that is not escaped. A label that starts with
 * `^` is a footnote's, as on GitHub, so it is never a link, even with footnotes off.
 */
const labelOk = (l: string) => {
  if (l.length > 999 || !l.trim() || l[0] === '^') return false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '\\') i++;
    else if (l[i] === '[' || l[i] === ']') return false;
  }
  return true;
};
const decodeDest = (d: string) => d.replace(DEST_ESC, (_m, e, dd, h, nm) => e ?? entChar(dd, h, nm));

/**
 * The link reference definitions (`[label]: destination "title"`) at the start of a paragraph's text, one or more lines each.
 * Returns each label (normalized) with its destination, where the rest of the paragraph starts, and `hold`: while streaming
 * (`spec`), the text from `end` on may still become a definition, so it is hidden. `gl` is where the last line starts when it
 * is not complete yet. A definition is returned only once it is certain, with its title: its title ends a complete line, or
 * its destination does and the next line has started without a title. So one that is returned stays a definition whatever
 * follows, and registering it can never be undone.
 */
export function parseDefs(
  t: string,
  spec: boolean,
  gl = Infinity,
): { defs: [string, string, string | undefined][]; end: number; hold: boolean } {
  const defs: [string, string, string | undefined][] = [];
  const n = t.length;
  let j = 0;
  const out = (hold: boolean) => ({ defs, end: j, hold: hold && spec });
  const ws = (k: number) => {
    let nl = 0;
    while (k < n && (t[k] === ' ' || t[k] === '\t' || (t[k] === '\n' && !nl++))) k++;
    return k;
  };
  const eol = (k: number) => {
    while (k < n && (t[k] === ' ' || t[k] === '\t')) k++;
    return k >= n || t[k] === '\n' ? k : -1;
  };
  while (t[j] === '[' && defs.length < 1000) {
    let k = j + 1;
    while (k < n && t[k] !== ']' && t[k] !== '[' && k - j <= 1000) k += t[k] === '\\' ? 2 : 1;
    if (k >= n - 1 && t[k] === ']') return out(true); // `[label]` with the colon still to come
    if (t[k] !== ']' || t[k + 1] !== ':' || !labelOk(t.slice(j + 1, k))) return out(false);
    const lab = normLabel(t.slice(j + 1, k));
    k = ws(k + 2);
    if (k >= n) return out(true);
    let dest: string;
    if (t[k] === '<') {
      let e = k + 1;
      while (e < n && t[e] !== '>' && t[e] !== '\n' && t[e] !== '<') e += t[e] === '\\' && t[e + 1] !== '\n' ? 2 : 1;
      if (e >= n) return out(true);
      if (t[e] !== '>') return out(false);
      dest = t.slice(k + 1, e);
      k = e + 1;
    } else {
      let e = k;
      let depth = 0;
      while (e < n) {
        const c = t.charCodeAt(e);
        if (c <= 32 || c === 127) break;
        if (c === 92 && e + 1 < n) e++;
        else if (c === 40) depth++;
        else if (c === 41 && !depth--) break;
        e++;
      }
      if (e === k || depth > 0) return out(e >= n);
      dest = t.slice(k, e);
      k = e;
    }
    const de = eol(k); // where the destination's line ends, if nothing follows the destination on it
    let end = -1;
    let title: string | undefined;
    const p = ws(k);
    if (p > k && p < n && (t[p] === '"' || t[p] === "'" || t[p] === '(')) {
      const close = t[p] === '(' ? ')' : t[p];
      let e = p + 1;
      while (e < n && t[e] !== close && !(close === ')' && t[e] === '(')) e += t[e] === '\\' ? 2 : 1;
      if (e >= n && spec) return out(true); // the title is still arriving
      if (t[e] === close) {
        end = eol(e + 1);
        if (end >= 0) title = decodeDest(t.slice(p + 1, e));
      }
    } else if (spec && p >= n) return out(true); // the next line, which may hold a title, has not started yet
    if (end >= gl) return out(true); // the line with the title may still grow
    if (end < 0) end = de; // no title, or not a valid one: the destination must end its line
    if (end < 0) return out(false);
    if (end >= gl) return out(true); // its line may still grow
    defs.push([lab, decodeDest(dest), title]);
    j = Math.min(end + 1, n);
  }
  return out(false);
}

/** The label of a full or collapsed reference, from the `[` after a link's text: its end, its raw text, or 'p' while it is still arriving. */
function refLabel(s: string, j: number, spec: boolean): { end: number; lab: string } | 'p' | null {
  let k = j + 1;
  while (k < s.length && s[k] !== ']' && s[k] !== '[' && k - j <= 1000) k += s[k] === '\\' ? 2 : 1;
  if (k >= s.length) return spec ? 'p' : null;
  return s[k] === ']' ? { end: k + 1, lab: s.slice(j + 1, k) } : null;
}

/** The character a reference stands for. A code point that does not exist (zero, a surrogate, past U+10FFFF) is U+FFFD. */
const entChar = (dec?: string, hex?: string, name?: string): string => {
  if (name) return NAMES[name];
  const cp = dec ? +dec : parseInt(hex!, 16);
  return cp && cp <= 0x10ffff && (cp < 0xd800 || cp > 0xdfff) ? String.fromCodePoint(cp) : '\uFFFD';
};

const lastCp = (s: string, i: number) => {
  const c = s.charCodeAt(i - 1);
  return i > 1 && c >= 0xdc00 && c <= 0xdfff ? s.slice(i - 2, i) : s[i - 1];
};
const firstCp = (s: string, i: number) => String.fromCodePoint(s.codePointAt(i)!);

function merge(t: N[]): N[] {
  const o: N[] = [];
  for (const x of t) {
    const l = o[o.length - 1];
    if (x.k === 't' && l && l.k === 't') l.s = l.s! + x.s!;
    else o.push(x);
  }
  return o;
}

// `w` is a work budget shared by one parseInline call, so hostile input cannot make destination scans quadratic.
function parseDest(s: string, j: number, w: { n: number }): { end: number; href: string; title?: string } | 'p' | null {
  const n = s.length;
  if (w.n <= 0) return null;
  j++;
  while (s[j] === ' ' || s[j] === '\t') j++;
  if (j >= n) return 'p';
  let dest: string;
  if (s[j] === '<') {
    let k = j + 1;
    // A backslash escapes the next character (an escaped > does not close it), but never a line ending.
    while (k < n && s[k] !== '>' && s[k] !== '\n' && s[k] !== '<' && k - j < MAXDEST) k += s[k] === '\\' && s[k + 1] !== '\n' ? 2 : 1;
    w.n -= k - j;
    if (k >= n) return 'p';
    if (s[k] !== '>') return null;
    dest = s.slice(j + 1, k);
    j = k + 1;
  } else {
    let depth = 0;
    let k = j;
    while (k < n) {
      const c = s.charCodeAt(k);
      if (c <= 32 || c === 127) break;
      if (c === 92 && k + 1 < n) {
        k += 2;
        continue;
      }
      if (c === 40) depth++;
      else if (c === 41 && !depth--) break;
      if (++k - j > MAXDEST) {
        w.n -= k - j;
        return null;
      }
    }
    w.n -= k - j;
    if (k >= n) return 'p';
    if (depth > 0) return null; // parentheses in a plain destination must balance
    dest = s.slice(j, k);
    j = k;
  }
  const skip = () => {
    while (s[j] === ' ' || s[j] === '\t' || s[j] === '\n') j++;
  };
  const href = () => decodeDest(dest);
  const from = j;
  skip();
  if (j >= n) return 'p';
  if (s[j] === ')') return { end: j + 1, href: href() };
  const q = s[j];
  // A title is separated from the destination by whitespace, which only a pointy destination can be written without.
  if ((q === '"' || q === "'" || q === '(') && j > from) {
    const close = q === '(' ? ')' : q;
    const lim = Math.min(n, j + 501); // a title longer than 500 characters is not a title
    let k = j + 1;
    while (k < lim && s[k] !== close) k += s[k] === '\\' && ESC.test(s[k + 1] ?? '') ? 2 : 1;
    w.n -= k - j;
    if (k >= lim) return k >= n ? 'p' : null;
    const title = s.slice(j + 1, k);
    j = k + 1;
    skip();
    if (j >= n) return 'p';
    if (s[j] === ')') return { end: j + 1, href: href(), title: decodeDest(title) };
  }
  return null;
}

const isWs = (c: string | undefined) => c === ' ' || c === '\t' || c === '\n';
const TAG_START = /[A-Za-z]/;
const TAG_CHAR = /[A-Za-z0-9-]/;
const ATTR_START = /[A-Za-z_:]/;
const ATTR_CHAR = /[A-Za-z0-9_.:-]/;
const UNQUOTED_STOP = /[\s"'=<>`]/;

/**
 * Where the raw HTML tag or comment (CommonMark's open tag, closing tag, and comment) that starts at `s[i]` (a `<`) ends. limmat
 * shows these as text, and what is inside one is not markdown, so it is skipped whole and holds no autolink. Returns -1 when
 * it is not one, and -2 when the text ends inside one: it may still become one. One pass, no backtracking. `w.c` is set when
 * no `-->` follows, so a run of `<!--` openers is not searched again for each.
 */
function rawHtml(s: string, i: number, w: { c?: boolean }): number {
  const n = s.length;
  let j = i + 1;
  if (s[j] === '!') {
    if (s.startsWith('!--', j)) {
      const e = w.c ? -1 : s.indexOf('-->', i + 2);
      if (e < 0) w.c = true;
      return e < 0 ? -2 : e + 3;
    }
    return n - j < 3 && '!--'.startsWith(s.slice(j)) ? -2 : -1;
  }
  const close = s[j] === '/';
  if (close) j++;
  if (j >= n) return -2;
  if (!TAG_START.test(s[j])) return -1;
  while (TAG_CHAR.test(s[j] ?? '')) j++;
  for (;;) {
    const from = j;
    while (isWs(s[j])) j++;
    if (j >= n) return -2;
    if (s[j] === '>') return j + 1;
    if (close) return -1;
    if (s[j] === '/') return j + 1 >= n ? -2 : s[j + 1] === '>' ? j + 2 : -1;
    if (j === from || !ATTR_START.test(s[j])) return -1; // an attribute is set off by whitespace
    while (ATTR_CHAR.test(s[++j] ?? '')) {}
    let k = j;
    while (isWs(s[k])) k++;
    if (k >= n) return -2;
    if (s[k] !== '=') continue;
    k++;
    while (isWs(s[k])) k++;
    if (k >= n) return -2;
    const q = s[k];
    if (q === '"' || q === "'") {
      const e = s.indexOf(q, k + 1);
      if (e < 0) return -2;
      j = e + 1;
    } else {
      j = k;
      while (j < n && !UNQUOTED_STOP.test(s[j])) j++;
      if (j === k) return -1;
    }
  }
}

function trimUrl(u: string): string {
  let o = 0,
    c = 0;
  for (const ch of u) ch === '(' ? o++ : ch === ')' && c++;
  for (;;) {
    const l = u[u.length - 1];
    if (/[?!.,:;*_~'"]/.test(l)) u = u.slice(0, -1);
    else if (l === ')' && c > o) {
      u = u.slice(0, -1);
      c--;
    } else return u;
  }
}

/**
 * Match HTML tag tokens into elements. A closing tag matches the nearest open tag of the same name, and open tags
 * between them are left as text. At most MAXDEPTH tags can be open at once, which also bounds the work. While
 * streaming (`spec`), tags still open at the end are closed so the raw tag never shows. At the end of the message
 * they stay text. Each element's content is resolved on its own, so emphasis never crosses a tag boundary.
 */
function pairTags(t: N[], spec: boolean): N[] {
  if (!t.some((x) => x.k === 'g')) return t;
  const out: N[] = [];
  const open: number[] = []; // positions in `out` of opening tags that have not found their closing tag
  const text = (x: N): N => ({ k: 't', s: x.s });
  const wrap = (at: number, sp: boolean) => {
    const kids = resolve(out.slice(at + 1), sp);
    let md = 0;
    for (const z of kids) md = Math.max(md, z.d ?? 0);
    const tag = out[at].tag;
    out.length = at;
    out.push({ k: 'e', tag, kids, d: md + 1 });
  };
  for (const x of t) {
    if (x.k !== 'g') out.push(x);
    else if (x.o) {
      if (open.length < MAXDEPTH) {
        open.push(out.length);
        out.push(x);
      } else out.push(text(x));
    } else {
      let j = open.length - 1;
      while (j >= 0 && out[open[j]].tag !== x.tag) j--;
      if (j < 0) out.push(text(x));
      else {
        const at = open[j];
        open.length = j;
        wrap(at, false);
      }
    }
  }
  if (spec) while (open.length) wrap(open.pop()!, true);
  return out.map((z) => (z.k === 'g' ? text(z) : z));
}

/** True if every emphasis marker in `t` pairs inside `t`. It resolves copies, since resolve() uses up the runs it pairs. */
function pairsInside(t: N[]): boolean {
  let want = 0;
  for (const z of t) if (z.k === 'd') want += z.n!;
  if (!want) return true;
  const used = (ns: N[]): number => {
    let c = 0;
    for (const z of ns) if (z.k === 'e') c += (z.tag === 'em' ? 2 : 4) + used(z.kids as N[]);
    return c;
  };
  return (
    used(
      resolve(
        t.map((z) => ({ ...z })),
        false,
      ),
    ) === want
  );
}

/** Resolve emphasis among tokens (delimiter stack, linear). Returns final nodes. */
function resolve(t: N[], spec: boolean): N[] {
  t = pairTags(t, spec);
  if (!t.some((x) => x.k === 'd')) return merge(t);
  const head: N = { k: 'h', x: null };
  let prev = head;
  for (const x of t) {
    prev.x = x;
    x.p = prev;
    x.x = null;
    prev = x;
  }
  const stack: N[] = [];
  const bottom: Record<string, number> = {};
  const lit = (z: N): N => ({ k: 't', s: z.ch!.repeat(z.n!) });
  // The nodes from `from` up to (not including) `to`, with unmatched delimiter runs turned back into text.
  const between = (from: N | null | undefined, to: N | null) => {
    const kids: N[] = [];
    let md = 0;
    for (let z = from; z && z !== to; z = z.x!) {
      kids.push(z.k === 'd' ? lit(z) : z);
      md = Math.max(md, z.d ?? 0);
    }
    return { kids, md };
  };
  const emphasis = (ch: string, use: number, kids: N[], md: number): N => ({
    k: 'e',
    tag: use === 2 ? (ch === '~' ? 'del' : 'strong') : 'em',
    kids,
    d: md + 1,
  });
  for (let cur = head.x; cur; ) {
    if (cur.k !== 'd') {
      cur = cur.x!;
      continue;
    }
    const cl = cur;
    if (cl.c) {
      const key = cl.ch! + (cl.o ? 1 : 0) + (cl.orig! % 3);
      while (cl.n! > 0) {
        let f = -1;
        for (let j = stack.length - 1, lo = Math.min(bottom[key] ?? 0, stack.length); j >= lo; j--) {
          const op = stack[j];
          if (op.ch !== cl.ch || (cl.ch === '~' && (op.n! < 2 || cl.n! < 2))) continue;
          if ((op.c || cl.o) && (op.orig! + cl.orig!) % 3 === 0 && !(op.orig! % 3 === 0 && cl.orig! % 3 === 0)) continue;
          f = j;
          break;
        }
        if (f < 0) {
          bottom[key] = stack.length;
          break;
        }
        const op = stack[f];
        const { kids, md } = between(op.x, cl);
        if (md >= MAXDEPTH) {
          bottom[key] = stack.length;
          break;
        }
        const use = op.n! >= 2 && cl.n! >= 2 ? 2 : 1;
        const node = emphasis(cl.ch!, use, kids, md);
        stack.length = f + 1;
        op.n! -= use;
        cl.n! -= use;
        node.p = op;
        node.x = cl;
        op.x = node;
        cl.p = node;
        if (op.n === 0) {
          op.p!.x = node;
          node.p = op.p;
          stack.pop();
        }
        if (cl.n === 0) {
          node.x = cl.x;
          if (cl.x) cl.x.p = node;
        }
        for (const k in bottom) bottom[k] = Math.min(bottom[k], stack.length); // the stack shrank: openers pushed later sit below the old mark
      }
      if (cl.n! > 0 && cl.o) stack.push(cl);
    } else stack.push(cl);
    cur = cl.x!;
  }
  if (spec) {
    let last = head;
    while (last.x) last = last.x;
    while (last.k === 'd' && last !== head) {
      last = last.p!;
      last.x = null;
    }
    closing: for (let j = stack.length - 1; j >= 0; j--) {
      const op = stack[j];
      while (op.n! > 0 && op.x && !(op.ch === '~' && op.n! < 2)) {
        const { kids, md } = between(op.x, null);
        if (md >= MAXDEPTH) break closing;
        const use = op.n! >= 2 ? 2 : 1;
        const node = emphasis(op.ch!, use, kids, md);
        node.p = op;
        node.x = null;
        op.x = node;
        op.n! -= use;
      }
    }
  }
  const out: N[] = [];
  for (let z = head.x; z; z = z.x) {
    if (z.k !== 'd') out.push(z);
    else if (z.n! > 0) out.push(lit(z));
  }
  return merge(out);
}

/** True if `r` (the text from a `<` to the end) could still become one of the tags, so it is held back while streaming. */
function partialTag(r: string, tags: ReadonlySet<string>): boolean {
  r = r.toLowerCase();
  const full = ['<br>', '<br/>', '<br />', '<http:', '<https:', '<mailto:']; // the last three start an autolink
  for (const t of tags) full.push(`<${t}>`, `</${t}>`);
  return full.some((f) => f.length > r.length && f.startsWith(r));
}

/** True if `r` (the text from a `&` to the end) is a numeric reference or the start of one of the names. */
function partialEnt(r: string): boolean {
  return r[1] === '#' || Object.keys(NAMES).some((k) => k.startsWith(r.slice(1)));
}

function partialAuto(s: string, i: number): boolean {
  PARTIAL_AUTO.lastIndex = i;
  return PARTIAL_AUTO.test(s);
}

/** Is the last character of `t` escaped, that is, does an odd number of backslashes end it? */
function escapedEnd(t: string): boolean {
  let k = 0;
  for (let i = t.length - 1; i >= 0 && t[i] === '\\'; i--) k++;
  return k % 2 === 1;
}

/**
 * The `$` that closes the single-dollar span opened at `i` (whose next character is not a space), or -1. As in Pandoc, the
 * closer has no space before it, and when the opener is followed by a digit it is not followed by one either, so `$5-$10`
 * stays text. A `$` that cannot close but starts something (no space after it) ends the search, so one price cannot
 * swallow the math after it and every opener scans only up to the next dollar. The span stays on one line. A closer on the
 * last character of text that is still streaming waits when the digit rule applies, because the next character decides it.
 * Returns -2 when the line ends the text with no closer and nothing that rules the span out: it may still close.
 */
function dollarClose(s: string, i: number, spec: boolean): number {
  const n = s.length;
  const dig = DIGIT.test(s[i + 1]);
  for (let j = i + 1; j < n; j++) {
    const d = s[j];
    if (d === '\n') return -1;
    if (d === '\\') {
      if (s[j + 1] === '\n') return -1;
      j++;
      continue;
    }
    if (d !== '$') continue;
    const next = s[j + 1];
    if (!WS.test(s[j - 1]) && (!dig || (next === undefined ? !spec : !DIGIT.test(next)))) return j;
    if (next !== undefined && !WS.test(next)) return -1;
  }
  return -2;
}

// Citations, numbered 1 to 999, and the start of one at the end of the text. Each `[` is tried once, and neither pattern backtracks past its own run.
const CITE = /\[(?:(?:web:)?[1-9]\d{0,2}, *)*(?:web:)?[1-9]\d{0,2}\]/y;
const CITE_OPEN = /\[(?:(?:web:)?[1-9]\d{0,2}, *)*(?:(?:web:)?[1-9]\d{0,2}|w|we|web|web:)?$/y;

export function parseInline(s: string, spec: boolean, tags: ReadonlySet<string> = DEFAULT_TAGS, math?: MathOpts, ext = 0): Inline[] {
  const out: N[] = [];
  const brk: number[] = [];
  const n = s.length;
  let ts = 0;
  let i = 0;
  let runs: Map<number, number[]> | undefined;
  const ptr = new Map<number, number>();
  const work: { n: number; c?: boolean } = { n: 8 * n + 8192 }; // work budget for link destinations, see parseDest (and rawHtml's flag)
  const text = (to: number) => {
    if (to > ts) out.push({ k: 't', s: s.slice(ts, to) });
  };
  // A footnote reference `[^label]` (no space or bracket in the label) ends at its `]`, unless a `(` follows, which makes it a link.
  // While streaming, a `[^` followed only by label characters is held back (n), because it may still become one. 0: not one.
  let fj = 0;
  let rl: ReturnType<typeof refLabel> = null;
  // A citation (`[1]`, `[1, 2]`, `[web:1]`) ends at its `]`, unless a `(` follows (a link) or a `:` (a line that lists a source).
  // While streaming, a `[` followed only by the start of one is held back (n). 0: not one.
  const citeEnd = (i: number) => {
    CITE.lastIndex = i;
    if (CITE.test(s)) {
      const j = CITE.lastIndex - 1;
      return s[j + 1] !== '(' && s[j + 1] !== ':' ? j : 0;
    }
    CITE_OPEN.lastIndex = i;
    return spec && CITE_OPEN.test(s) && CITE_OPEN.lastIndex > i + 1 ? n : 0;
  };
  const fnEnd = (i: number) => {
    let j = i + 2;
    while (j < n && j < i + 1002 && !WS.test(s[j]) && s[j] !== '[' && s[j] !== ']') j++;
    return s[j] === ']' && j > i + 2 && s[j + 1] !== '(' ? j : spec && j === n ? n : 0;
  };
  // Where each closing delimiter is, found once and walked with a pointer like the backtick runs, so a delimiter with no closer is not searched for again.
  let mc: { p: number[]; b: number[]; d: number[] } | undefined;
  const mp = { p: 0, b: 0, d: 0 };
  /**
   * Math opened at `i` by a delimiter `len` characters long (`\(`, `\[`, or `$$`, whose closers are `\)`, `\]`, and `$$`). Returns where
   * parsing goes on, or -1 when it is not math: the formula is blank, or it never closes and the text is final. Then the opener is
   * what it was without math (`\(` and `\[` are escapes, `$$` is text), so math changes the output only where a formula closes.
   * While streaming, a formula with no closer yet is an open node that shows its tex (without a half-typed closer) as plain text.
   */
  const mathAt = (i: number, len: number, key: 'p' | 'b' | 'd', disp: boolean): number => {
    if (!mc) {
      mc = { p: [], b: [], d: [] };
      for (let k = 0; k < n; k++) {
        if (s[k] === '\\') {
          if (s[k + 1] === ')') mc.p.push(k);
          else if (s[k + 1] === ']') mc.b.push(k);
          k++;
        } else if (s[k] === '$' && s[k + 1] === '$') {
          mc.d.push(k);
          k++;
        }
      }
    }
    const list = mc[key];
    let q = mp[key];
    while (q < list.length && list[q] < i + len) q++;
    mp[key] = q;
    if (q < list.length) {
      const tex = s.slice(i + len, list[q]).trim();
      if (!tex) return -1;
      text(i);
      out.push({ k: 'm', s: tex, disp });
      return (ts = list[q] + 2);
    }
    if (!spec) return -1;
    let body = s.slice(i + len);
    if (key === 'd' ? body.endsWith('$') && !escapedEnd(body.slice(0, -1)) : escapedEnd(body)) body = body.slice(0, -1);
    text(i);
    const tex = body.trim();
    if (tex) out.push({ k: 'm', s: tex, disp, open: true });
    return (ts = n);
  };

  while (i < n) {
    const c = s[i];
    if (c === '\\') {
      const nx = s[i + 1];
      if (nx === '\n') {
        text(i);
        out.push({ k: 'br' });
        i += 2;
        ts = i;
        continue;
      }
      if (math && (nx === '(' || nx === '[')) {
        const r = mathAt(i, 2, nx === '(' ? 'p' : 'b', nx === '[');
        if (r >= 0) {
          i = r;
          continue;
        }
      }
      if (nx && ESC.test(nx)) {
        text(i);
        out.push({ k: 't', s: nx });
        i += 2;
        ts = i;
        continue;
      }
      if (spec && nx === undefined) {
        text(i); // a backslash at the end may still escape the next character
        i++;
        ts = i;
        continue;
      }
      i++;
    } else if (c === '`') {
      let e = i;
      while (s[e] === '`') e++;
      const len = e - i;
      if (!runs) {
        runs = new Map();
        for (const m of s.matchAll(/`+/g)) {
          const l = runs.get(m[0].length);
          l ? l.push(m.index!) : runs.set(m[0].length, [m.index!]);
        }
      }
      const list = runs.get(len) ?? [];
      let p = ptr.get(len) ?? 0;
      while (p < list.length && list[p] <= i) p++;
      ptr.set(len, p);
      const close = p < list.length ? list[p] : spec ? n : -1;
      if (close >= 0) {
        text(i);
        let code = s.slice(e, close).replace(/\n/g, ' ');
        if (code.length > 1 && code[0] === ' ' && code[code.length - 1] === ' ' && code.trim()) code = code.slice(1, -1);
        // A span that is still open and has no text yet would show as an empty box, so it waits for its first character.
        if (!(spec && close === n && !code.trim())) out.push({ k: 'c', s: code });
        i = close < n ? close + len : n;
        ts = i;
      } else i = e;
    } else if (c === '*' || c === '_' || c === '~') {
      let e = i;
      while (s[e] === c) e++;
      const len = e - i;
      if (c === '~' && len > 2) {
        i = e; // a run of three or more tildes is text, only a pair strikes
        continue;
      }
      if (c === '~' && len < 2) {
        // A lone ~ at the very end may be half of a ~~, so it waits (like a trailing * does) until the next character.
        if (spec && e === n) {
          text(i);
          ts = e;
        }
        i = e;
        continue;
      }
      const before = i ? lastCp(s, i) : ' ';
      const after = e < n ? firstCp(s, e) : ' ';
      const bw = WS.test(before),
        aw = WS.test(after),
        bp = PUNCT.test(before),
        ap = PUNCT.test(after);
      const lf = !aw && (!ap || bw || bp);
      const rf = !bw && (!bp || aw || ap);
      const o = c === '_' ? lf && (!rf || bp) : lf;
      const cl = c === '_' ? rf && (!lf || ap) : rf;
      if (o || cl) {
        text(i);
        out.push({ k: 'd', ch: c, n: len, orig: len, o, c: cl });
        ts = e;
      } else if (spec && e === n) {
        text(i);
        ts = e;
      }
      i = e;
    } else if (ext & 1 && c === '[' && s[i + 1] === '^' && (fj = fnEnd(i))) {
      text(i);
      if (fj < n) out.push({ k: 'f', s: s.slice(i + 2, fj) });
      ts = i = fj < n ? fj + 1 : n;
    } else if (ext & 2 && c === '[' && (fj = citeEnd(i))) {
      text(i);
      if (fj < n)
        s.slice(i + 1, fj)
          .split(',')
          .forEach((id, k) => out.push({ k: 'r', s: id.trim(), raw: k ? '' : s.slice(i, fj + 1) }));
      ts = i = fj < n ? fj + 1 : n;
    } else if (c === '[' || (c === '!' && s[i + 1] === '[')) {
      text(i);
      brk.push(out.length);
      out.push({ k: '[', img: c === '!', at: i + (c === '!' ? 2 : 1) });
      i += c === '!' ? 2 : 1;
      ts = i;
    } else if (c === ']') {
      const bi = brk.pop();
      if (bi === undefined) {
        i++;
        continue;
      }
      const open = out[bi];
      if (open.k === 't') {
        i++; // the opener already turned into text, so this bracket is text too
        continue;
      }
      const r = s[i + 1] === '(' ? parseDest(s, i + 1, work) : null;
      if (r && r !== 'p') {
        text(i);
        const kids = resolve(out.splice(bi + 1), false);
        out.length = bi;
        let md = 0;
        for (const z of kids) md = Math.max(md, z.d ?? 0);
        if (md >= MAXDEPTH) for (const z of kids) out.push(z);
        else {
          out.push({ k: 'l', href: r.href, title: r.title, img: open.img, kids, d: md + 1 });
          // A link cannot contain a link: the open link brackets before this one stay text (an image may still contain it).
          if (!open.img)
            for (const bj of brk)
              if (!out[bj].img) {
                out[bj].k = 't';
                out[bj].s = '[';
              }
        }
        i = r.end;
        ts = i;
      } else if (!r && s[i + 1] === '[' && (rl = refLabel(s, i + 1, spec))) {
        // A full reference `[text][label]` or a collapsed one `[text][]`: a link whose destination is looked up when it renders. It is
        // one whether or not the label is defined, because the definition usually comes later, and the text stays as it is if
        // the label never is. While the label is still arriving it is held back, so no bracket shows.
        const lab = rl === 'p' ? '' : rl.lab.trim() ? rl.lab : s.slice(open.at!, i);
        if (rl !== 'p' && !labelOk(lab)) {
          open.k = 't';
          open.s = open.img ? '![' : '[';
          i++;
          continue;
        }
        text(i);
        const kids = resolve(out.splice(bi + 1), false);
        out.length = bi;
        let md = 0;
        for (const z of kids) md = Math.max(md, z.d ?? 0);
        const tl = rl === 'p' ? '' : decodeDest(s.slice(i, rl.end)); // shown if the label is never defined
        if (md >= MAXDEPTH) out.push({ k: 't', s: open.img ? '![' : '[' }, ...kids, { k: 't', s: tl });
        else {
          out.push({ k: 'l', href: '', img: open.img, kids, d: md + 1, ref: rl === 'p' ? '' : normLabel(lab), tl });
          if (!open.img)
            for (const bj of brk)
              if (!out[bj].img) {
                out[bj].k = 't';
                out[bj].s = '[';
              }
        }
        i = ts = rl === 'p' ? n : rl.end;
      } else if (spec && (r === 'p' || i + 1 === n)) {
        text(i);
        const kids = resolve(out.splice(bi + 1), spec);
        out.length = bi;
        for (const z of kids) out.push(z);
        i = n;
        ts = n;
      } else {
        // A shortcut reference `[label]`: a link if the label is defined, and the text as written if not. Text whose emphasis or
        // tags reach outside the brackets stays text, so a definition never changes how the rest of the line pairs. Emphasis
        // that pairs inside the brackets is fine: a closer pairs with the nearest opener, so it pairs the same way with or
        // without the link.
        const lab = s.slice(open.at!, i);
        let kids: N[] | null = labelOk(lab) ? out.slice(bi + 1) : null;
        if (kids?.some((z) => z.k === 'g' || z.k === '[') || (kids && !pairsInside(kids))) kids = null;
        if (kids) {
          text(i);
          kids = resolve(out.splice(bi + 1), false);
          out.length = bi;
          let md = 0;
          for (const z of kids) md = Math.max(md, z.d ?? 0);
          if (md >= MAXDEPTH) out.push({ k: 't', s: open.img ? '![' : '[' }, ...kids, { k: 't', s: ']' });
          else out.push({ k: 'l', href: '', img: open.img, kids, d: md + 1, ref: normLabel(lab), sc: true });
          ts = ++i;
          continue;
        }
        open.k = 't';
        open.s = open.img ? '![' : '[';
        i++;
      }
    } else if (c === '<') {
      BR.lastIndex = i;
      AUTO.lastIndex = i;
      let m: RegExpExecArray | null;
      if (BR.test(s)) {
        text(i);
        out.push({ k: 'br' });
        i = BR.lastIndex;
        ts = i;
      } else if ((m = AUTO.exec(s))) {
        text(i);
        const u = m[1];
        out.push({ k: 'a', s: u, href: !u.includes(':') ? 'mailto:' + u : u, ang: true });
        i += m[0].length;
        ts = i;
      } else if (tags.size && (TAG.lastIndex = i) >= 0 && (m = TAG.exec(s)) && tags.has(m[2].toLowerCase())) {
        text(i);
        out.push({ k: 'g', tag: m[2].toLowerCase(), o: !m[1], s: m[0] });
        i += m[0].length;
        ts = i;
      } else if (spec && ((n - i <= 9 && partialTag(s.slice(i), tags)) || partialAuto(s, i))) {
        text(i);
        i = n;
        ts = n;
      } else {
        // A tag or comment that is shown as text: skip it, so no autolink or emphasis starts inside it. While streaming, the
        // same for one that is still arriving, so the link does not show until the tag turns out to be none.
        const e = rawHtml(s, i, work);
        i = e > 0 ? e : e === -2 && spec ? n : i + 1;
      }
    } else if (c === '&') {
      ENT.lastIndex = i;
      const m = ENT.exec(s);
      if (m) {
        text(i);
        out.push({ k: 't', s: entChar(m[1], m[2], m[3]) });
        i += m[0].length;
        ts = i;
      } else if (spec && n - i <= 9 && PARTIAL_ENT.test(s.slice(i)) && partialEnt(s.slice(i))) {
        text(i);
        i = n;
        ts = n;
      } else i++;
    } else if (c === '\n') {
      if (s[i - 1] === ' ' && s[i - 2] === ' ') {
        let t = i;
        while (t > ts && s[t - 1] === ' ') t--;
        text(t);
        out.push({ k: 'br' });
        ts = i + 1;
      } else if (s[i - 1] === ' ') {
        let t = i; // one space at the end of a line is dropped
        while (t > ts && s[t - 1] === ' ') t--;
        text(t);
        ts = i;
      }
      i++;
    } else if ((c === 'h' || c === 'H' || c === 'w' || c === 'W') && (i === 0 || !WORD.test(s[i - 1]))) {
      URLRE.lastIndex = i;
      const m = URLRE.exec(s);
      const u = m ? trimUrl(m[0]) : '';
      if (u.replace(/^(?:https?:\/\/|www\.)/i, '')) {
        text(i);
        out.push({ k: 'a', s: u, href: /^www\./i.test(u) ? 'https://' + u : u });
        i += u.length;
        ts = i;
      } else i++;
    } else if (c === '@') {
      const lm = /[A-Za-z0-9._+-]+$/.exec(s.slice(Math.max(ts, i - 64), i));
      DOMAIN.lastIndex = i + 1;
      const dm = DOMAIN.exec(s);
      if (lm && dm) {
        const dom = dm[0].replace(/[-_.]+$/, '');
        text(i - lm[0].length);
        out.push({ k: 'a', s: lm[0] + '@' + dom, href: 'mailto:' + lm[0] + '@' + dom });
        i += 1 + dom.length;
        ts = i;
      } else i++;
    } else if (math && c === '$') {
      if (s[i + 1] === '$') {
        const r = mathAt(i, 2, 'd', true);
        i = r >= 0 ? r : i + 2;
      } else if (math.dollar && i + 1 < n && !WS.test(s[i + 1])) {
        const j = dollarClose(s, i, spec);
        if (j > 0) {
          text(i);
          out.push({ k: 'm', s: s.slice(i + 1, j), disp: false });
          ts = i = j + 1;
        } else if (j === -2 && spec && s[i + 1] === '\\') {
          // A price never starts with a backslash, so this one is math that has not closed yet and hides its dollar like \( does.
          text(i);
          const body = escapedEnd(s) ? s.slice(i + 1, -1) : s.slice(i + 1);
          if (body) out.push({ k: 'm', s: body, disp: false, open: true });
          ts = i = n;
        } else i++;
      } else i++;
    } else i++;
  }
  text(n);
  const fin: N[] = [];
  for (const x of out) {
    if (x.k !== '[') fin.push(x);
    else if (!spec) fin.push({ k: 't', s: x.img ? '![' : '[' });
  }
  return resolve(fin, spec) as unknown as Inline[]; // no delimiter or bracket nodes survive resolve()
}
