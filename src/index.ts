import { type Al, atx, BQ, cells, cols, cut, dedent4, LI, mathText, sameList, scan, spaces, type Unit, unquote } from './block';
import { HTML_TAGS, type Inline, type MathOpts, parseDefs, parseInline } from './inline';
import { closeTex } from './tex';
import { encodeUrl, safeUrl } from './url';

export interface Options {
  /** Called when a rendered link is clicked. It gets the link's href, percent-encoded as in the page. Return true if you handled it: limmat then calls preventDefault. If it throws, the error reaches window.onerror and the link behaves normally. */
  // biome-ignore lint/suspicious/noConfusingVoidType: a callback that returns nothing must type-check
  onLinkClick?: (href: string, event: MouseEvent) => boolean | void;
  /** Site paths ('/research/x/') and relative ones ('guide.md', './x', '#intro') become links and images only if this returns true. Default: every path is a link. A throw counts as false. It gets the raw path including any query and hash, and may be called more than once per link while the reply streams. Check the whole path, not just a prefix: '/research/../admin' starts with '/research/'. */
  isPathAllowed?: (path: string) => boolean;
  /** Protocols that may become links, with or without the colon and in any case. Default ['https', 'http', 'mailto', 'tel', 'irc', 'ircs', 'xmpp'], also for anything that is not an array. Everything else renders as plain text. A protocol you list is trusted, except javascript, data, and vbscript, which are always refused, so list file, blob, or intent only if your app needs them. */
  allowedProtocols?: string[];
  /** Open http and https links in a new tab with rel="noopener noreferrer". Default true. false adds neither attribute, so links open in the same tab. */
  openLinksInNewTab?: boolean;
  /**
   * Safe HTML tags written without attributes (b, strong, i, em, u, s, del, ins, mark, small, kbd, sub, sup) become elements. Default true.
   * false shows them as text. An array narrows the list, and names outside the built-in list are ignored. A tag with any attribute, and every other tag, stays text. <br> always works.
   * The list also holds `details`, which turns on collapsible blocks (<details>, an optional <summary> line, content, </details>, each tag alone on its line). Leave it out of an array to turn them off.
   */
  allowedHtmlTags?: boolean | string[];
  /**
   * Images. Default true: `![alt](url)` becomes an <img> when the URL passes the same checks as a link, limited to http, https, and paths.
   * An array of origins ('https://cdn.example.com') loads only from those, and site and relative paths still work. false, or an image that is refused, shows `Image not shown: alt` (see `labels.imageNotShown`) instead.
   * An image loads as soon as it renders, with no click, so a hostile reply can use one to send data to a server it controls. If that matters, pass an origin list or false, or set a CSP img-src.
   */
  images?: boolean | string[];
  /** Called once when a code fence closes (or at end()). Receives the <code> element, its text, and the language. A throw or rejection is ignored and the plain text stays. */
  highlight?: (el: HTMLElement, code: string, lang: string) => void | Promise<void>;
  /**
   * Turns on math: `\(x\)`, `\[x\]`, `$x$`, and `$$x$$` become formulas, and so does text between a line that is only `$$` (or `\\[`) and a line that ends with `$$` (or `\\]`), or a `\\begin{cases}`-style environment on its own lines. Called once for each finished
   * formula with a box, the tex (trimmed, without delimiters), and `{ display }`. Fill the box with your math library's output (KaTeX, MathJax, Temml): it holds the tex as text until you replace its content,
   * and it is on the page when you are called. The function may return a promise, and the box is kept while the text grows, so a late result lands in the right place. A throw or a rejection leaves the tex as text.
   * While a formula is still arriving, it is also called with `{ display, open: true }` after each re-render, with the tex so far and its open braces, `\\left`, and `\\begin` closed, and a fresh box that is not on the page:
   * what you draw there replaces the box's content once you return (or your promise resolves), and a throw, a rejection, or an empty box keeps the last drawing, or the tex as text. A promise that has not settled gets the newest tex next, not every one in between.
   * Throw on a parse error rather than draw one, or skip calls with `open` set. Before anything is drawn, the open formula shows its tex as text, and a `$` that has not closed yet shows as a `$`.
   * It is not called for a formula over 2000 characters, or past 200 formulas or 20000 characters of tex in one message.
   * Without this option math is plain text. limmat does not check what the function builds (see SECURITY.md), and `limmat/server` does not run it. `limmat/katex` provides one for KaTeX, and docs/math.md (https://github.com/DaanRosendal/limmat/blob/master/docs/math.md) has recipes for other libraries.
   */
  renderMath?: (el: HTMLElement, tex: string, info: { display: boolean; open?: boolean }) => void | Promise<void>;
  /**
   * Footnotes. Default false. `[^label]` becomes a small number that links to its note, and `[^label]: text` (more lines indented four spaces) becomes a numbered note with a link back.
   * Notes are numbered in the order they are first referenced, as on GitHub. Unlike GitHub, notes stay where they are written rather than moving to the end, and a reference to a note that never comes still shows its number, because the text above is already on the page.
   * The links move focus within the container and do not call `onLinkClick`.
   */
  footnotes?: boolean;
  /**
   * Citations. Default false. `[1]`, `[1][2]`, `[1, 2]`, and `[web:1]` (numbers 1 to 999) become small buttons (`sup.limmat-citation > button[data-cite]`), for search answers and RAG prompts that cite sources by number.
   * limmat knows no URLs: handle a click with `onCitationClick`, or add your own listeners (for a hover card) and read `data-cite`. Brackets in code and in link text stay as written, and so do `[1](url)`, a link, and a `[1]` followed by `:`.
   * It is opt-in because text like `arr[1]` becomes a citation too.
   */
  citations?: boolean;
  /** `(id, event) => void`, called when the reader clicks a citation, with its id as written: '1', or 'web:1'. */
  onCitationClick?: (id: string, event: MouseEvent) => void;
  /** With `renderMath` set, `$x^2$` is math: no space just inside the dollars, and a closing `$` after a number is not followed by a digit, so prices like `$5 and $10` stay text. Default true. false keeps `$$x$$` and the backslash forms and leaves a single `$` alone. */
  singleDollarMath?: boolean;
  /** Minimum ms between re-renders of the open block. Default 50. 0 renders on every write. Non-finite values use the default. */
  throttleMs?: number;
  /** Prefix for every generated class: letters, digits, `_` and `-`, starting with a letter or `_`. Default 'limmat', also for anything else. The bundled style.css only styles the default prefix. */
  classPrefix?: string;
  /** Visible and accessible text, for translation. Defaults: copy 'Copy', copied 'Copied', table 'Table' (the name of a table's scroll region), taskChecked 'Completed' and taskUnchecked 'Not completed' (the names of task checkboxes), imageNotShown 'Image not shown', footnotes 'Footnotes' (the name of a list of notes), footnoteBackref 'Back to reference' (followed by its number), citation 'Source' (followed by its number), and the alert titles note 'Note', tip 'Tip', important 'Important', warning 'Warning', caution 'Caution'. An empty or blank label uses its default. */
  labels?: {
    copy?: string;
    copied?: string;
    table?: string;
    taskChecked?: string;
    taskUnchecked?: string;
    imageNotShown?: string;
    footnotes?: string;
    footnoteBackref?: string;
    citation?: string;
    note?: string;
    tip?: string;
    important?: string;
    warning?: string;
    caution?: string;
  };
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: removing control characters is the point
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

/** The type of the `highlight` option, for adapters. */
export type Highlighter = NonNullable<Options['highlight']>;
/** The type of the `renderMath` option, for adapters. */
export type MathRenderer = NonNullable<Options['renderMath']>;

export interface Renderer {
  /** Append markdown. Chunks may split anywhere. Ignored after end() until reset(), and after destroy(). */
  write(chunk: string): void;
  /** Finish the message: unfinished constructs become literal text, code blocks are highlighted. Safe to call twice. */
  end(): void;
  /** Clear the container and start a new message with the same options. */
  reset(): void;
  /** Stop timers and remove the click listener. The rendered DOM stays. A pending throttled render is dropped. */
  destroy(): void;
}

type Ctx = { k: 'l' | 't' | 'n'; el: Element; ord?: boolean; mk?: string; al?: Al; lo?: boolean; c?: number } | null; // `c`: the number the last note in a footnote list shows
interface St {
  tail: Entry[];
  fctx: Ctx;
  fl: number; // lines frozen so far, used only by the nested state of an open <details>
}
interface Entry {
  key: string;
  u: Unit;
  node: Element;
  made?: Element;
  ctx: Ctx;
  code?: HTMLElement;
  open?: boolean;
  hl?: [HTMLElement, string, string][]; // fences nested in this unit, highlighted once the unit is final
  sub?: St; // an open <details>: the incremental state of its inside
  hk?: string; // what the open <details> was opened with (opener, summary), a change rebuilds it
  f0: number; // where this unit's footnote uses start in the log, which a rebuild of it rolls back to
  r0: number; // the same for the reference links it left waiting for a definition
}
interface Built {
  n: Element;
  body?: Element;
  code?: HTMLElement;
  lo?: boolean; // a list item that is loose
  num?: number; // a footnote's number
  x?: true; // shows nothing: a paragraph of link reference definitions, or a footnote definition that repeats a label
}

const MAX_DEPTH = 12;
const MAX_DEFS = 1000; // link reference definitions kept per message, so a hostile one cannot make every label a lookup in a huge map
// What reaches the `renderMath` hook: no formula over 2000 characters, and in one message at most 200 formulas and 20000 characters of tex.
const MAX_TEX = 2000;
const MAX_SPANS = 200;
const MAX_TEX_TOTAL = 20000;
const ALERTS = { note: 1, tip: 1, important: 1, warning: 1, caution: 1 };
const ALERT = /^\[!(note|tip|important|warning|caution)\][ \t]*$/i;
/** Could this first line of a quote, still arriving, become an alert marker? (`[`, `[!NO`) */
const alertStart = (l: string) => !!l && Object.keys(ALERTS).some((k) => `[!${k}]`.startsWith(l.toLowerCase()));

/**
 * Render streaming markdown into `container`, which is emptied first. The container can be an element of any DOM implementation, such as jsdom, linkedom, or happy-dom: nodes are created with its own document, so no globals are needed on a server. For an HTML string, see `renderToString` in `limmat/server`. Use one renderer per message and per container (two renderers on one container mix their output), and call `destroy()` when the element goes away.
 * The container has no live region, because announcing every chunk is noisy: to have the finished reply announced, set
 * `aria-busy` on your own element while streaming, or announce once after `end()`. The Copy button names the language,
 * tables and code blocks are keyboard-scrollable, task checkboxes have names, and the copy result goes to a polite status element.
 * @example
 * const r = createRenderer(el);
 * for await (const chunk of stream) r.write(chunk);
 * r.end();
 */
let renderers = 0; // gives each renderer its own footnote ids, since a page shows many messages

export function createRenderer(container: HTMLElement, options: Options = {}): Renderer {
  if (!container || typeof container.addEventListener !== 'function') throw new TypeError('limmat: container must be an element');
  const doc = container.ownerDocument; // not the global `document`, so an element of jsdom, linkedom, or happy-dom works on a server
  container.replaceChildren(); // a remount (React StrictMode runs effects twice) would otherwise append to the last render
  const o = options;
  const protocols = (
    Array.isArray(o.allowedProtocols) ? o.allowedProtocols : ['https', 'http', 'mailto', 'tel', 'irc', 'ircs', 'xmpp']
  ).map((p) => `${p}`.toLowerCase().replace(/:?$/, ':'));
  const internal = o.isPathAllowed
    ? (p: string) => {
        try {
          return !!o.isPathAllowed!(p);
        } catch {
          return false;
        }
      }
    : () => true;
  const originOf = (u: string) => {
    try {
      const x = new URL(u);
      return x.protocol === 'https:' || x.protocol === 'http:' ? x.origin : '';
    } catch {
      return '';
    }
  };
  const imgProtocols = protocols.filter((p) => p === 'https:' || p === 'http:');
  const imgOrigins = Array.isArray(o.images) ? new Set(o.images.map((x) => originOf(`${x}`)).filter(Boolean)) : null;
  // Same gate as links (so hostile schemes and look-alike separators are refused), narrowed to http(s) and paths, then the optional origin list.
  const imageSrc = (href: string) => {
    if (o.images === false) return null;
    const s = safeUrl(href, imgProtocols, internal);
    return s && (!imgOrigins || !/^https?:/i.test(s) || imgOrigins.has(originOf(s))) ? s : null;
  };
  const newTab = o.openLinksInNewTab !== false;
  const tags: ReadonlySet<string> = new Set(
    o.allowedHtmlTags === false
      ? []
      : Array.isArray(o.allowedHtmlTags)
        ? o.allowedHtmlTags.map((x) => `${x}`.toLowerCase()).filter((x) => (HTML_TAGS as readonly string[]).includes(x))
        : HTML_TAGS,
  );
  const details =
    o.allowedHtmlTags === undefined ||
    o.allowedHtmlTags === true ||
    (Array.isArray(o.allowedHtmlTags) && o.allowedHtmlTags.some((x) => `${x}`.toLowerCase() === 'details'));
  const throttle = Number.isFinite(o.throttleMs) ? (o.throttleMs as number) : 50;
  // A prefix that is not a plain class name (spaces, quotes, dots) would break the selectors and the class list.
  const px = typeof o.classPrefix === 'string' && /^[A-Za-z_][\w-]*$/.test(o.classPrefix) ? o.classPrefix : 'limmat';
  const mathOn = typeof o.renderMath === 'function';
  const mathOpts: MathOpts | undefined = mathOn ? { dollar: o.singleDollarMath !== false } : undefined;
  const fnOn = o.footnotes === true;
  const fx = (mathOn ? 1 : 0) | (fnOn ? 2 : 0); // the syntax scan() looks for
  const rid = ++renderers;
  const ix = (fnOn ? 1 : 0) | (o.citations === true ? 2 : 0); // the inline syntax parseInline() looks for
  const lb = o.labels ?? {};
  // An empty label would leave a button or a table with no accessible name.
  const lab = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v : d);
  const label = {
    copy: lab(lb.copy, 'Copy'),
    copied: lab(lb.copied, 'Copied'),
    table: lab(lb.table, 'Table'),
    taskChecked: lab(lb.taskChecked, 'Completed'),
    taskUnchecked: lab(lb.taskUnchecked, 'Not completed'),
    imageNotShown: lab(lb.imageNotShown, 'Image not shown'),
    footnotes: lab(lb.footnotes, 'Footnotes'),
    footnoteBackref: lab(lb.footnoteBackref, 'Back to reference'),
    citation: lab(lb.citation, 'Source'),
    note: lab(lb.note, 'Note'),
    tip: lab(lb.tip, 'Tip'),
    important: lab(lb.important, 'Important'),
    warning: lab(lb.warning, 'Warning'),
    caution: lab(lb.caution, 'Caution'),
  };
  const cls = (name: string) => `${px}-${name}`;
  const fnId = (n: number) => `${px}-${rid}-fn-${n}`;
  const refId = (n: number, k: number) => `${px}-${rid}-fnref-${n}${k > 1 ? `-${k}` : ''}`;
  // Footnote numbers follow the first use of each label. Every use is logged in document order, so a rebuild rolls the log back to
  // where its first rebuilt unit began and numbers from there again, as a render of the whole text would.
  const fnMap = new Map<string, number[]>(); // label (lower case) to [number, references, uses]
  const fnLog: [string, boolean][] = [];
  const fnUse = (lab: string, isRef: boolean) => {
    const k = lab.toLowerCase();
    let r = fnMap.get(k);
    if (!r) fnMap.set(k, (r = [fnMap.size + 1, 0, 0]));
    if (isRef) r[1]++;
    r[2]++;
    fnLog.push([k, isRef]);
    return [r[0], r[1]];
  };
  const fnBack = (to: number) => {
    while (fnLog.length > to) {
      const [k, isRef] = fnLog.pop()!;
      const r = fnMap.get(k)!;
      if (isRef) r[1]--;
      if (!--r[2]) fnMap.delete(k);
    }
  };
  // Reference links. A definition (`[label]: url`) usually comes after the text that uses it, which may be frozen by then. So a
  // reference with no definition yet is drawn as a link with no destination (or, for a shortcut `[label]`, as its text), logged
  // here, and patched in place when its definition arrives: the block is never rebuilt. The log rolls back with a rebuild, like
  // the footnote log, and end() turns full references that never got a definition back into their text.
  type Wait = { k: string; ns: ChildNode[]; x: Extract<Inline, { k: 'l' }>; done?: true };
  const refs = new Map<string, [string, string | undefined]>(); // label to destination and title, the first definition of each, at most MAX_DEFS
  const refLog: Wait[] = [];
  const refWait = new Map<string, Wait[]>();
  const refBack = (to: number) => {
    while (refLog.length > to) refWait.get(refLog.pop()!.k)?.pop();
  };
  const defRef = (k: string, href: string, title: string | undefined) => {
    if (refs.has(k) || refs.size >= MAX_DEFS) return;
    refs.set(k, [href, title]);
    for (const w of refWait.get(k) ?? []) {
      if (w.done) continue;
      w.done = true;
      const box = h('span');
      const into = linkOut(box, { ...w.x, href, title }, false);
      const one = w.ns.length === 1 && w.x.sc; // a shortcut of plain text, drawn as one text node
      const kids = one ? [] : w.x.sc ? w.ns.slice(1, -1) : Array.from(w.ns[0].childNodes);
      if (into) into.append(...(one ? [plain(w.x.kids)] : kids));
      else for (const c of kids) c.remove();
      w.ns[0].replaceWith(...Array.from(box.childNodes));
      if (w.x.sc && !one) w.ns[w.ns.length - 1].remove(); // the closing bracket
    }
  };
  /** A paragraph's text without the definitions at its start, which it registers, or null when nothing is left to show. `grow`: its last line is not complete yet. */
  const para = (ls: string[], spec: boolean, grow: boolean): string | null => {
    const t = joinTrim(ls);
    if (t[0] !== '[') return t;
    // where the last line starts in `t` when it is still arriving (a blank last line is trimmed off, so then all of `t` is complete)
    const gl = grow ? ls.slice(0, -1).reduce((a, x) => a + x.trimStart().length + 1, 0) : Infinity;
    const r = parseDefs(t, spec, gl);
    for (const [k, v, ti] of r.defs) defRef(k, v, ti);
    return (r.hold ? '' : t.slice(r.end)) || null;
  };
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const opened = new WeakSet<Element>(); // <details> elements limmat opened itself: the author wrote `open`, or the block never closed
  let src = ''; // the text from the first line that is not frozen yet
  let held = ''; // a trailing CR or high surrogate waits for the next chunk, in case it is the first half of CRLF or of an emoji
  let ended = false;
  let dead = false;
  let epoch = 0; // bumped by reset(), so a copy that finishes late can tell its message is gone
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastRun = -Infinity;

  // The <img> elements of the blocks that sync() is rebuilding, so a rebuilt open block keeps the images it already loaded.
  let imgPool: Map<string, HTMLElement[]> | null = null;
  const imgKey = (e: Element) => `${e.getAttribute('src')}\n${e.getAttribute('alt')}\n${e.getAttribute('title')}`;

  // The boxes `renderMath` has filled (or is filling) in the blocks that sync() is rebuilding, so a rebuilt open block keeps them.
  let mathPool: Map<string, HTMLElement[]> | null = null;
  const mathKeys = new WeakMap<Element, string>();
  let mq: [HTMLElement, string, boolean][] = []; // boxes whose hook has not been called yet: it runs once the blocks are on the page
  let mathN = 0;
  let mathChars = 0;
  // The boxes of formulas that are still open. Each is drawn from its partial tex after every flush, keeps its last drawing while a
  // newer prefix fails, and is handed on when the block is rebuilt: to the same formula grown longer, or to it once it has closed.
  interface Live {
    tex: string; // the tex the box stands for, as shown
    asked: string; // the tex last handed to the hook
    want: string | null; // a newer tex, waiting for a pending call to settle
    busy: boolean;
    drawn: boolean;
    done: boolean; // closed: the box now belongs to the finished formula
    disp: boolean;
    block: boolean;
  }
  const live = new WeakMap<HTMLElement, Live>();
  let oq: [HTMLElement, string][] = []; // open boxes to draw once the blocks are on the page
  let openPool: HTMLElement[] | null = null; // the open boxes in the blocks that sync() is rebuilding, in document order

  const h = (tag: string, c?: string, text?: string) => {
    const e = doc.createElement(tag);
    if (c) e.className = c;
    if (text) e.textContent = text;
    return e;
  };

  const plain = (ns: Inline[]): string =>
    ns
      .map((n) =>
        n.k === 't' || n.k === 'c' || n.k === 'a' || n.k === 'm' || n.k === 'f'
          ? n.s
          : n.k === 'r'
            ? n.raw
            : n.k === 'br'
              ? ' '
              : n.k === 'l' && n.ref !== undefined && !refs.has(n.ref)
                ? (n.img ? '![' : '[') + plain(n.kids) + (n.sc ? ']' : n.tl)
                : plain(n.kids),
      )
      .join('');

  const mathCls = (disp: boolean, open: boolean) =>
    cls('math') + (disp ? ` ${cls('math-display')}` : '') + (open ? ` ${cls('math-streaming')}` : '');

  /**
   * The box for one formula. A finished one (`hooked`) holds its tex as text and is queued for the hook, unless it is over a limit,
   * and it is kept in the pool so a rebuilt block gets the same box back, with its result or its pending call. An open one shows its
   * tex as text and is queued to be drawn from `src` (its tex, with an environment's `\begin` line), and it keeps the box it had
   * when the formula was shorter. A finished formula takes over the drawn box of the open one it grew from, so the last partial
   * drawing stays until the hook's result lands.
   */
  function mathBox(tex: string, disp: boolean, hooked: boolean, block: boolean, src = tex): HTMLElement {
    const key = `${disp ? 1 : 0}${block ? 'b' : 'i'}\n${tex}`;
    if (hooked) {
      const kept = mathPool?.get(key)?.shift();
      if (kept) return kept;
    }
    let el: HTMLElement | undefined;
    const at = openPool
      ? openPool.findIndex((b) => {
          const s = live.get(b)!;
          return s.disp === disp && s.block === block && tex.startsWith(s.tex) && (s.drawn || !hooked);
        })
      : -1;
    if (at >= 0) el = openPool!.splice(at, 1)[0];
    if (hooked) {
      const took = !!el;
      if (el) {
        live.get(el)!.done = true;
        el.className = mathCls(disp, false);
      } else el = h(block ? 'div' : 'span', mathCls(disp, false), tex);
      mathKeys.set(el, key);
      if (tex.length <= MAX_TEX && ++mathN <= MAX_SPANS && (mathChars += tex.length) <= MAX_TEX_TOTAL) mq.push([el, tex, disp]);
      else if (took) el.textContent = tex; // over a limit: the tex as text, in place of the partial drawing
      return el;
    }
    const fits = tex.length <= MAX_TEX && mathN < MAX_SPANS && mathChars + tex.length <= MAX_TEX_TOTAL;
    if (el) {
      const s = live.get(el)!;
      s.tex = tex;
      if (!s.drawn) el.textContent = tex;
    } else {
      el = h(block ? 'div' : 'span', mathCls(disp, true), tex);
      live.set(el, { tex, asked: '', want: null, busy: false, drawn: false, done: false, disp, block });
    }
    if (fits && tex.trim()) oq.push([el, src]);
    return el;
  }

  /** Draw an open formula from its partial tex in a box that is not on the page, and move the drawing in only if it worked. */
  function drawOpen(el: HTMLElement, s: Live, tex: string) {
    const scratch = h(s.block ? 'div' : 'span');
    const keep = () => {
      if (s.done || dead || !scratch.firstChild) return; // closed meanwhile, or the hook drew nothing (it skips open formulas)
      el.replaceChildren(...Array.from(scratch.childNodes));
      if (!s.drawn) el.className = mathCls(s.disp, false);
      s.drawn = true;
    };
    let r: void | Promise<void>;
    try {
      r = o.renderMath!(scratch, closeTex(tex), { display: s.disp, open: true });
    } catch {
      return; // the last drawing stays
    }
    if (r && typeof r.then === 'function') {
      s.busy = true; // one call at a time per box: a slow library gets the newest tex next, not every one in between
      r.then(keep, () => {}).then(() => {
        s.busy = false;
        const w = s.want;
        s.want = null;
        if (w !== null && !s.done && !dead) drawOpen(el, s, w);
      });
    } else keep();
  }

  function runMath() {
    const todo = mq;
    mq = [];
    const fail = (el: HTMLElement, tex: string) => el.replaceChildren(tex);
    for (const [el, tex, display] of todo) {
      if (dead) return;
      try {
        const r = o.renderMath!(el, tex, { display });
        if (r && typeof r.then === 'function') r.then(undefined, () => fail(el, tex));
      } catch {
        fail(el, tex); // drop whatever the hook wrote before it threw
      }
    }
    const open = oq;
    oq = [];
    for (const [el, tex] of open) {
      const s = live.get(el)!;
      if (dead || s.done || tex === s.asked) continue;
      s.asked = tex;
      if (s.busy) s.want = tex;
      else drawOpen(el, s, tex);
    }
  }

  function inline(parent: Element, s: string, spec: boolean) {
    emit(parent, parseInline(s, spec, tags, mathOpts, ix), false);
  }

  /** A link, image, or autolink: appends what it shows to `parent`, and returns where its text goes (or null when it has none). */
  function linkOut(parent: Element, x: Extract<Inline, { k: 'l' | 'a' }>, il: boolean): Element | null {
    const isImg = x.k === 'l' && x.img;
    const src = x.k === 'l' && isImg ? imageSrc(x.href) : null;
    if (x.k === 'l' && src) {
      const alt = plain(x.kids);
      const title = x.title ?? null;
      const kept = imgPool?.get(`${src}\n${alt}\n${title}`)?.shift();
      if (kept) {
        parent.append(kept);
        return null;
      }
      const im = h('img', cls('image')) as HTMLImageElement;
      for (const [k, v] of [
        ['alt', alt],
        ['loading', 'lazy'],
        ['decoding', 'async'],
        ['referrerpolicy', 'no-referrer'],
        ['title', title],
        ['src', encodeUrl(src)],
      ] as [string, string | null][])
        if (v !== null) im.setAttribute(k, v); // src last, so the other attributes are in place when the request starts
      if (im.complete && im.naturalWidth > 0) im.classList.add(cls('image-loaded')); // from the cache: no load event may follow
      parent.append(im);
      return null;
    }
    if (isImg && !il) {
      // An image that is not shown (images off, an origin or a URL that is refused) says so, then gives its alt text.
      const b = h('span', cls('image-blocked'));
      b.append(label.imageNotShown + (x.k === 'l' && x.kids.length ? ': ' : ''));
      parent.append(b);
      return b;
    }
    const href = isImg ? null : safeUrl(x.href, protocols, internal);
    if (!href || il) {
      if (x.k === 'a') parent.append(x.ang && !href ? `<${x.s}>` : x.s);
      return x.k === 'a' ? null : parent;
    }
    const a = h('a', cls('link'));
    a.setAttribute('href', encodeUrl(href));
    if (x.k === 'l' && x.title !== undefined) a.setAttribute('title', x.title);
    if (newTab && /^https?:/i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
    parent.append(a);
    if (x.k === 'a') a.append(x.s);
    return x.k === 'a' ? null : a;
  }

  /** A reference link whose label has no definition yet. */
  function waitRef(parent: Element, x: Extract<Inline, { k: 'l' }>, il: boolean) {
    if (x.sc && x.kids.every((k) => k.k === 't')) {
      // A shortcut shows as written, brackets and all, because most bracketed text is not a link. Plain text is one node.
      const t = doc.createTextNode((x.img ? '![' : '[') + plain(x.kids) + ']');
      parent.append(t);
      if (!il) wait({ k: x.ref!, ns: [t], x });
    } else if (x.sc) {
      const box = h('span');
      emit(box, x.kids, il);
      const ns: ChildNode[] = [doc.createTextNode(x.img ? '![' : '['), ...Array.from(box.childNodes), doc.createTextNode(']')];
      parent.append(...ns);
      if (!il) wait({ k: x.ref!, ns, x });
    } else if (il) emit(parent, x.kids, true);
    else {
      const a = h('a', cls('ref-pending'));
      parent.append(a);
      emit(a, x.kids, true);
      if (x.ref) wait({ k: x.ref, ns: [a], x });
    }
  }
  const wait = (w: Wait) => {
    refLog.push(w);
    const l = refWait.get(w.k);
    if (l) l.push(w);
    else refWait.set(w.k, [w]);
  };

  function emit(parent: Element, nodes: Inline[], il: boolean) {
    const st: { nodes: Inline[]; i: number; el: Element; il: boolean }[] = [{ nodes, i: 0, el: parent, il }];
    while (st.length) {
      const f = st[st.length - 1];
      if (f.i >= f.nodes.length) {
        st.pop();
        continue;
      }
      const x = f.nodes[f.i++];
      if (x.k === 't') f.el.append(x.s);
      else if (x.k === 'c') f.el.append(h('code', cls('inline-code'), x.s));
      else if (x.k === 'br') f.el.append(h('br'));
      else if (x.k === 'm') f.el.append(mathBox(x.s, x.disp, !x.open, false));
      else if (x.k === 'f') {
        const [num, k] = fnUse(x.s, !f.il);
        const sup = h('sup', cls('footnote-ref'));
        if (f.il)
          sup.append(String(num)); // in link text: no link inside a link
        else {
          const a = h('a', undefined, String(num));
          a.setAttribute('href', `#${fnId(num)}`);
          a.setAttribute('id', refId(num, k));
          sup.append(a);
        }
        f.el.append(sup);
      } else if (x.k === 'r') {
        if (f.il)
          f.el.append(x.raw); // in link text: as written, no button inside a link
        else {
          const num = x.s.replace('web:', '');
          const sup = h('sup', cls('citation'));
          const b = h('button', undefined, num);
          b.setAttribute('type', 'button');
          b.setAttribute('data-cite', x.s); // checked by the citation pattern in parseInline()
          b.setAttribute('aria-label', `${label.citation} ${num}`);
          sup.append(b);
          f.el.append(sup);
        }
      } else if (x.k === 'e') {
        const el = h(x.tag, x.tag === 'kbd' ? cls('kbd') : undefined);
        f.el.append(el);
        st.push({ nodes: x.kids, i: 0, el, il: f.il });
      } else {
        let y = x;
        if (y.k === 'l' && y.ref !== undefined) {
          const d = refs.get(y.ref);
          if (d === undefined) {
            waitRef(f.el, y, f.il);
            continue;
          }
          y = { ...y, href: d[0], title: d[1] };
        }
        const into = linkOut(f.el, y, f.il);
        if (into && y.k === 'l') st.push({ nodes: y.kids, i: 0, el: into, il: true });
      }
    }
  }

  function highlight(code: HTMLElement, text: string, lang: string) {
    if (!o.highlight) return;
    try {
      const r = o.highlight(code, text, lang);
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch {
      /* the plain text stays */
    }
  }

  const dedent = (x: string, k: number) => x.slice(Math.min(spaces(x), k));
  const joinTrim = (ls: string[]) =>
    ls
      .map((x) => x.trimStart())
      .join('\n')
      .trimEnd();

  function fenceText(u: Extract<Unit, { k: 'f' }>, L: string[], c0 = 0) {
    return L.slice(u.ic ? u.a : u.a + 1, u.closed && !u.ic ? u.e - 1 : u.e)
      .map((x) => (u.ic ? dedent4(x, c0) : dedent(x, u.ind)))
      .join('\n');
  }

  /**
   * Turn one unit into DOM. `spec` means the unit may still grow, so unfinished markup is closed speculatively.
   * `settled` means no more input can change it, so code is highlighted now. Fences nested in a quote or list item
   * are queued on `hl` instead, because their parent unit can still change until it is frozen.
   */
  function build(
    u: Unit,
    L: string[],
    spec: boolean,
    depth: number,
    settled: boolean,
    hl?: Entry['hl'],
    part = false,
    lz?: boolean[],
    c0 = 0, // the column the lines start at (see scan)
  ): Built {
    switch (u.k) {
      case 'p': {
        const el = h('p');
        const t = para(L.slice(u.a, u.e), spec, part && u.e === L.length);
        if (t === null) return { n: el, x: true };
        inline(el, t, spec);
        return { n: el };
      }
      case 'h': {
        // An underlined heading's text is a paragraph first, so definitions at its start are taken out the same way. With
        // nothing left, the underline is text.
        const t = u.se ? para(L.slice(u.a, u.e - 1), spec, false) : atx(L[u.a])![1];
        const el = h(t === null ? 'p' : 'h' + u.lv);
        inline(el, t ?? L[u.e - 1].trim(), spec);
        return { n: el };
      }
      case 'hr':
        return { n: h('hr') };
      case 'm': {
        if (!u.closed && !spec) {
          const el = h('p'); // a formula that never closed: the lines are text
          inline(el, joinTrim(L.slice(u.a, u.e)), false);
          return { n: el };
        }
        const tex = mathText(u, L, part);
        return { n: mathBox(tex, true, u.closed, true, u.op[1] === 'b' ? `${u.op}\n${tex}` : tex) };
      }
      case 'f': {
        const lang = u.lang;
        const shown = lang.replace(UNSEEN, ''); // a bidi override in the label would reorder the text next to it
        const text = fenceText(u, L, c0);
        const wrap = h('div', cls('code-block'));
        const head = h('div', cls('code-header'));
        if (shown) {
          const l = h('span', cls('code-lang'), shown);
          l.setAttribute('aria-hidden', 'true');
          head.append(l);
        }
        const btn = h('button', cls('copy'), label.copy);
        btn.setAttribute('type', 'button');
        btn.setAttribute('aria-label', `${label.copy} ${shown || 'code'}`);
        const status = h('span', cls('copy-status'));
        status.setAttribute('role', 'status');
        head.append(btn, status);
        const pre = h('pre');
        pre.setAttribute('tabindex', '0');
        // A language name that is longer than 20 characters or has other characters than these gets no class.
        const code = h('code', /^[\w+#-]{1,20}$/.test(lang) ? 'language-' + lang.toLowerCase() : '');
        code.append(doc.createTextNode(text));
        pre.append(code);
        wrap.append(head, pre);
        if (depth > 0) hl?.push([code, text, lang]);
        else if (u.closed || settled) highlight(code, text, lang);
        return { n: wrap, code };
      }
      case 'q': {
        const el = h('blockquote');
        const rows = L.slice(u.a, u.e);
        const inner = rows.map((x) => unquote(x, c0));
        const qc = (c0 + (/^ {0,3}>/.exec(rows[0])?.[0].length ?? 0) + 1) % 4; // the column the quote's text starts at
        let from = 0;
        // A top-level quote whose first line is `[!NOTE]` (or TIP, IMPORTANT, WARNING, CAUTION) alone, followed by text, is an
        // alert, as on GitHub. While that is still unknown (the marker is arriving, or nothing follows it yet) it stays hidden.
        if (depth === 0) {
          const kind = ALERT.exec(inner[0])?.[1].toLowerCase() as keyof typeof ALERTS | undefined;
          if (kind && inner.some((x, k) => k > 0 && x.trim())) {
            el.className = `${cls('alert')} ${cls(`alert-${kind}`)}`;
            el.append(h('p', cls('alert-title'), label[kind]));
            from = 1;
          } else if (kind ? spec : inner.length === 1 && part && alertStart(inner[0])) from = 1;
        }
        blocks(
          inner.slice(from),
          el,
          depth + 1,
          spec,
          0,
          hl,
          part && u.e === L.length, // the inner lines end before a line that is still arriving
          rows.map((x, k) => !BQ.test(x) || !!lz?.[u.a + k]).slice(from),
          undefined,
          qc,
        );
        return { n: el };
      }
      case 'd': {
        const el = h('details', cls('details'));
        if (u.open || (!u.closed && !spec)) {
          el.setAttribute('open', ''); // an unclosed block that is settled opens, so nothing stays hidden behind a click
          opened.add(el);
        }
        if (u.sum !== null) {
          const sm = h('summary', cls('summary'));
          inline(sm, u.sum, false);
          el.append(sm);
        }
        blocks(
          L.slice(u.bs, u.closed ? u.e - 1 : u.e),
          el,
          depth + 1,
          spec && !u.closed,
          0,
          hl,
          part && !u.closed && u.e === L.length,
          lz?.slice(u.bs, u.closed ? u.e - 1 : u.e),
        );
        return { n: el };
      }
      case 'li': {
        const m = LI.exec(L[u.a])!;
        // A lazy line keeps its indent: with it removed, `    - x` under a list item would turn into a nested list.
        const lazyRow = (x: string, k: number) => (!!x.trim() && cols(x, c0, u.off) < u.off) || !!lz?.[u.a + 1 + k];
        const mk = m[1].length + m[2].length;
        // The text from the content column: past five columns of space it keeps the rest as indent, so it can open a code block.
        const body = [
          m[4] == null ? '' : cut(L[u.a].slice(mk), u.off - mk, c0 + mk),
          ...L.slice(u.a + 1, u.e).map((x, k) => (lazyRow(x, k) ? x : cut(x, u.off, c0))),
        ];
        const li = h('li');
        const tk = /^\[([ xX])\](?:[ \t]+|$)/.exec(body[0]);
        let lead: Element | undefined;
        if (tk) {
          li.className = cls('task');
          const box = h('input') as HTMLInputElement;
          // Attributes, not properties: they are what a server DOM (linkedom) serializes, and a browser reads them as the same state.
          box.setAttribute('type', 'checkbox');
          box.setAttribute('disabled', '');
          if (tk[1] !== ' ') box.setAttribute('checked', '');
          box.setAttribute('aria-label', tk[1] === ' ' ? label.taskUnchecked : label.taskChecked);
          lead = box;
          body[0] = body[0].slice(tk[0].length);
        }
        const rows = L.slice(u.a + 1, u.e);
        const lo = blocks(
          body,
          li,
          depth + 1,
          spec,
          u.sep || u.inh ? 2 : 1,
          hl,
          part && u.e === L.length,
          [!!lz?.[u.a], ...rows.map(lazyRow)],
          lead,
          (c0 + u.off) % 4,
        );
        return { n: li, lo };
      }
      case 'n': {
        // The first definition of a label is the one that counts (as in GFM), also across the freeze point and a rebuild: a repeat
        // is never logged, so it leaves no trace to roll back.
        const seen = fnMap.get(u.lab.toLowerCase());
        if (seen && seen[2] > seen[1]) return { n: h('li'), x: true };
        const [num, refs] = fnUse(u.lab, false);
        const li = h('li');
        li.setAttribute('id', fnId(num));
        li.setAttribute('tabindex', '-1'); // a link to the note moves focus here
        const lazyRow = (x: string, k: number) => (!!x.trim() && cols(x, c0, 4) < 4) || !!lz?.[u.a + 1 + k];
        const rows = L.slice(u.a + 1, u.e);
        const body = [L[u.a].slice(u.fo), ...rows.map((x, k) => (lazyRow(x, k) ? x : cut(x, 4, c0)))];
        blocks(body, li, depth + 1, spec, 0, hl, part && u.e === L.length, [!!lz?.[u.a], ...rows.map(lazyRow)], undefined, c0);
        // A link back to each reference before it, at the end of the last paragraph, as on GitHub.
        const last = li.lastElementChild;
        const into = last?.localName === 'p' ? last : li;
        for (let k = 1; k <= refs; k++) {
          const a = h('a', cls('footnote-backref'), '↩');
          if (k > 1) a.append(h('sup', undefined, String(k)));
          a.setAttribute('href', `#${refId(num, k)}`);
          a.setAttribute('aria-label', `${label.footnoteBackref} ${num}${k > 1 ? `-${k}` : ''}`);
          if (into !== li || k > 1) into.append(' ');
          into.append(a);
        }
        return { n: li, num };
      }
      case 'th': {
        const w = h('div', cls('table-wrap'));
        w.setAttribute('tabindex', '0');
        w.setAttribute('role', 'group');
        w.setAttribute('aria-label', label.table);
        const t = h('table');
        const tr = h('tr');
        cells(L[u.a]).forEach((c, i) => {
          const th = h('th');
          if (u.al[i]) th.style.textAlign = u.al[i] as string;
          inline(th, c, !!u.pend);
          tr.append(th);
        });
        const thead = h('thead');
        const body = h('tbody');
        thead.append(tr);
        t.append(thead, body);
        w.append(t);
        return { n: w, body };
      }
      case 'tr': {
        const tr = h('tr');
        const cs = cells(L[u.a]);
        u.al.forEach((a, i) => {
          const td = h('td');
          if (a) td.style.textAlign = a;
          inline(td, cs[i] ?? '', spec);
          tr.append(td);
        });
        return { n: tr };
      }
    }
  }

  function place(root: Element, ctx: Ctx, u: Unit, b: Built): { ctx: Ctx; made?: Element } {
    if (b.x) return { ctx: u.k === 'n' ? ctx : null }; // nothing to show: a paragraph of definitions ends a list, a repeated note is dropped
    if (u.k === 'li') {
      if (ctx && ctx.k === 'l' && ctx.ord === u.ord && ctx.mk === u.mk) {
        ctx.el.append(b.n);
        return { ctx: { ...ctx, lo: ctx.lo || b.lo } };
      }
      const l = h(u.ord ? 'ol' : 'ul', cls('list'));
      if (u.ord && u.num !== 1) l.setAttribute('start', String(u.num));
      l.append(b.n);
      root.append(l);
      return { ctx: { k: 'l', el: l, ord: u.ord, mk: u.mk, lo: b.lo }, made: l };
    }
    if (u.k === 'tr') {
      ctx!.el.append(b.n);
      return { ctx };
    }
    if (u.k === 'n') {
      // Notes in a row share one list. A note numbered out of order says its number, and the notes after it count on from there.
      const num = b.num!;
      const near = ctx?.k === 'n';
      if (num !== (near ? ctx!.c! : 0) + 1) b.n.setAttribute('value', String(num));
      if (near) {
        ctx!.el.append(b.n);
        return { ctx: { ...ctx!, c: num } };
      }
      const s = h('section', cls('footnotes'));
      s.setAttribute('aria-label', label.footnotes);
      const ol = h('ol');
      ol.append(b.n);
      s.append(ol);
      root.append(s);
      return { ctx: { k: 'n', el: ol, c: num }, made: s };
    }
    root.append(b.n);
    return { ctx: u.k === 'th' ? { k: 't', el: b.body!, al: u.al } : null };
  }

  function blocks(
    L: string[],
    parent: Element,
    depth: number,
    spec: boolean,
    unwrap: 0 | 1 | 2,
    hl?: Entry['hl'],
    part = false,
    lz?: boolean[],
    lead?: Element,
    c0 = 0, // the column the lines start at (see scan)
  ): boolean {
    if (depth > MAX_DEPTH) {
      const p = h('p');
      inline(p, joinTrim(L), spec);
      parent.append(p);
      return unwrap === 2;
    }
    let ctx: Ctx = null;
    const U = scan(L, null, part, !part, details ? (spec ? 1 : 2) : 0, part, lz, fx, c0);
    // `unwrap` is 0 outside a list item, 1 in a tight item, and 2 in an item that is loose already. An item is loose when a blank
    // line separates two of its blocks, and the blank lines between the items of a nested list do not count.
    const loose = unwrap === 2 || (unwrap === 1 && U.some((u, i) => i + 1 < U.length && u.b > u.e && !sameList(u, U[i + 1])));
    // The checkbox of a task item goes first in the item, or inside its first paragraph, so that it shares a line with the text.
    if (lead && U[0]?.k !== 'p') parent.append(lead);
    U.forEach((u, i) => {
      const sp = spec && i === U.length - 1; // only the last block can still be growing
      if (unwrap && u.k === 'p' && (i === 0 || !loose)) {
        // In a tight item no paragraph has a <p>, not only the first one (a paragraph can follow a heading, a fence, or a rule).
        const t = para(L.slice(u.a, u.e), sp, part && u.e === L.length);
        if (t === null) {
          if (lead && i === 0) parent.append(lead);
          return;
        }
        const into = loose ? h('p') : parent;
        if (loose) parent.append(into);
        if (lead && i === 0) into.append(lead);
        return inline(into, t, sp);
      }
      inherit(ctx, u);
      ctx = place(parent, ctx, u, build(u, L, sp, depth, true, hl, part && u.b === L.length, lz, c0)).ctx;
    });
    return loose;
  }

  /** An item of a list that has a loose item before it is loose too (the spec makes the whole list loose, but earlier items are frozen by then). */
  function inherit(ctx: Ctx, u: Unit) {
    if (u.k === 'li' && ctx && ctx.k === 'l' && ctx.lo && ctx.ord === u.ord && ctx.mk === u.mk) u.inh = true;
  }

  function runNested(e: Entry) {
    for (const [c, t, l] of e.hl ?? []) highlight(c, t, l);
    e.hl = undefined;
  }

  const mkSt = (): St => ({ tail: [], fctx: null, fl: 0 });
  let top = mkSt();

  const hkey = (u: Extract<Unit, { k: 'd' }>, L: string[]) => `${L[u.a]}\n${u.sum}\n${u.bs - u.a}`;

  /**
   * Diff and freeze for one level: the document, or the inside of an open <details> (its own St, so only its newest
   * blocks are rebuilt). A unit freezes, and its DOM is never touched again, only when a later unit starts on a
   * complete line. List and table context crosses the freeze point in `fctx`, and scan() gets the table alignment
   * through `tbl`. Returns how many lines of L became frozen. `q` collects the fences of a level below the top,
   * which are highlighted only once the outermost container is settled.
   */
  function sync(S: St, parent: Element, L: string[], partial: boolean, final: boolean, depth: number, q: Entry['hl'] | null): number {
    const tail = S.tail;
    const U = scan(
      L,
      S.fctx && S.fctx.k === 't' ? S.fctx.al! : null,
      partial,
      final,
      details ? (final ? 2 : 1) : 0,
      partial && !final,
      undefined,
      fx,
    );
    const hi = (c: HTMLElement, t: string, l: string) => (q ? q.push([c, t, l]) : highlight(c, t, l));
    const keys = U.map((u, i) => {
      const spec = !final && i === U.length - 1;
      const t = L.slice(u.a, u.e).join('\n');
      const pt = partial && !final && u.b === L.length && (u.k === 'q' || u.k === 'li' || u.k === 'd' || u.k === 'm' || u.k === 'n');
      // Its own last line is still arriving. A reference definition counts once its line is complete, so a block that may hold
      // one is rebuilt when that line completes, even when the next line, still arriving, may belong to it too.
      const pe =
        partial &&
        !final &&
        u.e === L.length &&
        (u.k === 'q' || u.k === 'li' || u.k === 'd' || u.k === 'n' || (u.k === 'p' && L[u.a].trimStart()[0] === '['));
      // A finished formula has no `*`, so it is not rebuilt (and its hook not called again) when it stops being the last block.
      return u.k === 'f'
        ? `f${u.closed ? 1 : 0}${t}`
        : u.k === 'm'
          ? `m${u.closed ? 1 : spec ? '*' : 0}${pt ? '~' : ''}${t}`
          : `${u.k}${u.k === 'd' && u.closed ? 1 : ''}${u.k === 'li' && u.sep ? 'l' : ''}${spec ? '*' : ''}${pt ? '~' : ''}${pe ? '^' : ''}${u.k === 'th' && u.pend ? '?' : ''}${t}`;
    });
    let p = 0;
    while (p < tail.length && p < U.length && tail[p].key === keys[p]) p++;
    const e = tail[p];
    const u = U[p];
    if (e?.open && e.code && p < U.length && u.k === 'f' && e.u.k === 'f' && u.lang === e.u.lang && !u.ic === !e.u.ic) {
      const text2 = fenceText(u, L);
      const node = e.code.firstChild as Text;
      // appendData keeps a selection in the text, assigning to `data` collapses it.
      if (text2.startsWith(node.data)) node.appendData(text2.slice(node.data.length));
      else node.data = text2;
      e.key = keys[p];
      e.u = u;
      if (u.closed || final) {
        e.open = false;
        hi(e.code, text2, u.lang);
      }
      p++;
    } else if (e?.sub && p === U.length - 1 && u.k === 'd' && !u.closed && e.u.k === 'd' && hkey(u, L) === e.hk) {
      // An open <details> keeps its node (and the reader's toggle, focus, and selection): only its inside is synced.
      const inner = L.slice(u.bs, u.e);
      e.sub.fl += sync(e.sub, e.node, inner.slice(e.sub.fl), partial, final, depth + 1, e.hl!);
      if (final && !e.node.hasAttribute('open') && !opened.has(e.node)) {
        e.node.setAttribute('open', ''); // untouched by the reader: open it, as a settled unclosed block is
        opened.add(e.node);
      }
      e.key = keys[p];
      e.u = u;
      p++;
    }
    let ctx: Ctx = p > 0 ? tail[p - 1].ctx : S.fctx;
    const toggled: (boolean | null)[] = []; // per removed <details>, the state the reader left it in, or null if untouched
    const pool = new Map<string, HTMLElement[]>();
    const mpool = new Map<string, HTMLElement[]>();
    const opool: HTMLElement[] = [];
    if (p < tail.length) {
      fnBack(tail[p].f0);
      refBack(tail[p].r0);
    }
    for (const old of tail.splice(p)) {
      for (const im of old.node.querySelectorAll('img')) {
        const k = imgKey(im);
        pool.set(k, [...(pool.get(k) ?? []), im]);
      }
      if (mathOn)
        for (const b of [old.node, ...Array.from(old.node.querySelectorAll('span, div'))] as HTMLElement[]) {
          const k = mathKeys.get(b);
          if (k) mpool.set(k, [...(mpool.get(k) ?? []), b]);
          else if (live.get(b)?.done === false) opool.push(b);
        }
      for (const d of old.node.tagName === 'DETAILS' ? [old.node] : Array.from(old.node.querySelectorAll('details')))
        toggled.push(d.hasAttribute('open') !== opened.has(d) ? d.hasAttribute('open') : null);
      old.node.remove();
      old.made?.remove();
    }
    const outerPool = imgPool;
    const outerMath = mathPool;
    const outerOpen = openPool;
    imgPool = pool;
    mathPool = mpool;
    openPool = opool;
    for (let i = p; i < U.length; i++) {
      const u = U[i];
      const hl: Entry['hl'] = [];
      const f0 = fnLog.length;
      const r0 = refLog.length;
      const last = !final && i === U.length - 1;
      let b: Built;
      let sub: St | undefined;
      if (u.k === 'd' && !u.closed && depth < MAX_DEPTH) {
        // Open <details>: its own St, so the next flush syncs only what changed inside instead of rebuilding it all.
        b = build({ ...u, bs: u.e }, L, last, depth, final, hl);
        sub = mkSt();
        sub.fl += sync(sub, b.n, L.slice(u.bs, u.e), partial, final, depth + 1, hl);
      } else {
        inherit(ctx, u);
        b = build(u, L, last, depth, final, hl, partial && !final && u.b === L.length);
      }
      const r = place(parent, ctx, u, b);
      ctx = r.ctx;
      tail.push({
        key: keys[i],
        u,
        node: b.n,
        made: r.made,
        ctx,
        code: b.code,
        open: u.k === 'f' && !u.closed && !final,
        hl,
        sub,
        hk: u.k === 'd' ? hkey(u, L) : undefined,
        f0,
        r0,
      });
    }
    imgPool = outerPool;
    mathPool = outerMath;
    openPool = outerOpen;
    if (toggled.some((x) => x !== null)) {
      let k = 0;
      for (const t of tail.slice(p))
        for (const d of t.node.tagName === 'DETAILS' ? [t.node] : Array.from(t.node.querySelectorAll('details'))) {
          const was = toggled[k++];
          if (was === true) d.setAttribute('open', '');
          else if (was === false) d.removeAttribute('open');
        }
    }
    if (final)
      for (const t of tail) {
        if (t.open && t.code && t.u.k === 'f') {
          t.open = false;
          hi(t.code, t.code.textContent ?? '', t.u.lang);
        }
        if (q) q.push(...(t.hl ?? []));
        else runNested(t);
      }
    let k = Math.max(U.length - 1, 0);
    if (partial && k > 0 && U[k].a === L.length - 1) k--;
    if (!final && k > 0) {
      S.fctx = tail[k - 1].ctx;
      if (S.fctx && S.fctx.k === 't' && U[k - 1].b > U[k - 1].e) S.fctx = null;
      for (const t of tail.splice(0, k)) {
        if (q) q.push(...(t.hl ?? []));
        else runNested(t);
      }
      return U[k - 1].b;
    }
    return 0;
  }

  let flushing = false;
  let again = 0; // a flush asked for while one was running (a highlight function that writes): 1 normal, 2 final
  function flush(final: boolean) {
    if (flushing) {
      again = Math.max(again, final ? 2 : 1);
      return;
    }
    flushing = true;
    try {
      const partial = !src.endsWith('\n');
      const L = src.split('\n');
      if (!partial) L.pop();
      const drop = sync(top, container, L, partial, final, 0, null);
      runMath(); // the blocks are all on the page now
      let cut = 0;
      for (let x = 0; x < drop; x++) cut += L[x].length + 1;
      src = src.slice(cut);
    } finally {
      flushing = false;
    }
    if (again) {
      const f = again === 2;
      again = 0;
      flush(f);
    }
  }

  function schedule() {
    if (throttle <= 0) return flush(false);
    if (timer !== undefined) return;
    const wait = lastRun + throttle - Date.now();
    if (wait <= 0) {
      lastRun = Date.now();
      flush(false);
    } else
      timer = setTimeout(() => {
        timer = undefined;
        lastRun = Date.now();
        flush(false);
      }, wait);
  }

  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const stopCopy = () => {
    timers.forEach(clearTimeout);
    timers.clear();
  };

  // The async Clipboard API needs a secure context, so fall back to execCommand on plain http.
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = h('textarea') as HTMLTextAreaElement;
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0'; // CSSOM, so a strict style-src policy allows it
      const prev = doc.activeElement as HTMLElement | null;
      container.append(ta); // not document.body: behind a modal dialog the body is inert and the copy fails
      ta.select();
      let ok = false;
      try {
        ok = doc.execCommand('copy');
      } catch {
        /* not allowed */
      }
      ta.remove();
      prev?.focus?.(); // selecting the textarea moved focus
      return ok;
    }
  }

  function onClick(ev: MouseEvent) {
    const t = (ev.target as Element | null)?.closest?.('a,button');
    if (!t || !container.contains(t)) return;
    if (t.tagName === 'A') {
      // A footnote link focuses its target in this container: the browser's own jump would miss one inside a shadow root.
      if (t.parentElement?.classList.contains(cls('footnote-ref')) || t.classList.contains(cls('footnote-backref'))) {
        ev.preventDefault();
        (container.querySelector(t.getAttribute('href')!) as HTMLElement | null)?.focus();
      } else if (o.onLinkClick?.(t.getAttribute('href') ?? '', ev) === true) ev.preventDefault();
    } else if (t.hasAttribute('data-cite') && t.parentElement?.classList.contains(cls('citation'))) {
      o.onCitationClick?.(t.getAttribute('data-cite')!, ev);
    } else if (t.classList.contains(cls('copy'))) {
      const code = t.closest('.' + cls('code-block'))?.querySelector('code');
      const status = t.parentElement?.querySelector('.' + cls('copy-status'));
      const ep = epoch;
      copy(code?.textContent ?? '').then((ok) => {
        if (!ok || dead || ep !== epoch) return;
        t.textContent = label.copied;
        if (status) status.textContent = label.copied;
        const id = setTimeout(() => {
          timers.delete(id);
          t.textContent = label.copy;
          if (status) status.textContent = '';
        }, 2000);
        timers.add(id);
      });
    }
  }
  container.addEventListener('click', onClick);

  // load and error do not bubble, so they are caught on the way down. The classes let a stylesheet show a placeholder and a failure.
  function onImage(ev: Event) {
    const t = ev.target as Element | null;
    if (t?.tagName === 'IMG' && t.classList.contains(cls('image')) && container.contains(t))
      t.classList.add(cls(ev.type === 'load' ? 'image-loaded' : 'image-failed'));
  }
  container.addEventListener('load', onImage, true);
  container.addEventListener('error', onImage, true);

  return {
    write(chunk) {
      if (dead || ended || !chunk) return;
      chunk = held + chunk;
      held = '';
      const c = chunk.charCodeAt(chunk.length - 1);
      if (c === 13 || (c >= 0xd800 && c < 0xdc00)) {
        held = chunk[chunk.length - 1];
        chunk = chunk.slice(0, -1);
      }
      chunk = chunk.replace(/\r\n?/g, '\n').replace(/\0/g, '\u{FFFD}'); // CommonMark: a NUL is the replacement character
      if (!chunk) return;
      src += chunk;
      schedule();
    },
    end() {
      if (dead || ended) return;
      ended = true;
      stop();
      if (held) src += held === '\r' ? '\n' : held;
      held = '';
      flush(true);
      // A full reference whose label was never defined is text after all, as it was written.
      for (const w of refLog)
        if (!w.done && !w.x.sc && w.k) w.ns[0].replaceWith(w.x.img ? '![' : '[', ...Array.from(w.ns[0].childNodes), w.x.tl!);
    },
    reset() {
      if (dead) return;
      stop();
      stopCopy();
      epoch++;
      container.replaceChildren();
      src = '';
      held = '';
      top = mkSt();
      mq = [];
      oq = [];
      mathN = mathChars = 0;
      fnBack(0);
      refBack(0);
      refs.clear();
      ended = false;
      lastRun = -Infinity;
    },
    destroy() {
      if (dead) return;
      stop();
      stopCopy();
      dead = true;
      container.removeEventListener('click', onClick);
      container.removeEventListener('load', onImage, true);
      container.removeEventListener('error', onImage, true);
    },
  };
}
