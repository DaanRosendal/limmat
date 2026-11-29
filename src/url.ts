// biome-ignore lint/suspicious/noControlCharactersInRegex: refusing control characters is the point
const BAD = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\ufeff]/;
// A space, a no-break space, or a backslash may sit in the path, query, or fragment, where encodeUrl() writes it
// percent-encoded, as CommonMark does. Before that it is refused: browsers read a backslash as a slash in an http(s) URL,
// so `/\evil.com` and `https://a.com\evil.com` would reach another host (a deliberate difference: CommonMark encodes them).
const LOOSE = /[ \xa0\\]/;

/**
 * The part of a URL where LOOSE characters are refused: the first two characters of a path, an http(s) URL up to the
 * end of its host, and any other URL up to its query or fragment.
 */
function head(raw: string, m: RegExpExecArray | null): string {
  if (!m) return raw.slice(0, 2);
  const h = /^https?:\/\//i.test(raw) ? m[0].length + 2 : 0;
  const k = raw.slice(h).search(h ? /[/?#]/ : /[?#]/);
  return k < 0 ? raw : raw.slice(0, h + k);
}
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

// What a URL may hold as it is: the characters encodeURI keeps, and a % that starts a %XX escape.
const ENC = /%(?![0-9a-fA-F]{2})|[^\w;/?:@&=+$,.!~*'()#%-]/gu;

/**
 * The URL with everything else percent-encoded (non-ASCII, brackets, a backtick, a stray %), as CommonMark writes it. A
 * bracketed IPv6 host keeps its brackets (a deliberate difference: commonmark.js encodes them, and then no browser opens the
 * link). A lone surrogate becomes U+FFFD. Called on a URL that safeUrl() accepted.
 */
export function encodeUrl(u: string): string {
  const host = /^[a-z][a-z0-9+.-]*:\/\/\[[0-9a-f:.]*\]/i.exec(u)?.[0] ?? '';
  return (
    host +
    u.slice(host.length).replace(ENC, (c) => {
      try {
        return encodeURI(c);
      } catch {
        return '%EF%BF%BD';
      }
    })
  );
}

/**
 * The URL if it is an allowed absolute URL, or a site or relative path that `internal` allows, otherwise null (the caller
 * renders plain text).
 * Also refused: control characters, soft hyphens, bidi controls, and other invisible or look-alike separators, and a space,
 * no-break space, or backslash before the path (see LOOSE).
 */
export function safeUrl(raw: string, allowed: string[], internal: (path: string) => boolean): string | null {
  // An empty URL is refused (a deliberate difference: the spec links to href=""), because a click on it reloads the page.
  if (!raw || BAD.test(raw)) return null;
  const m = SCHEME.exec(raw);
  if (LOOSE.test(head(raw, m))) return null;
  if (m) {
    const proto = m[1].toLowerCase() + ':';
    if (!allowed.includes(proto) || raw.length === m[0].length || /^(?:javascript|data|vbscript):$/.test(proto)) return null;
    if (proto[0] === 'h' && !/^https?:\/\/[^/?#]/i.test(raw)) return null;
    try {
      new URL(raw);
    } catch {
      return null;
    }
    return raw;
  }
  // Anything else is a path: a site path (`/docs/x`) or a relative one (`guide.md`, `./x`, `#intro`, `?q=1`), which the
  // browser resolves against the page, so it stays on the site. `//host` would leave it.
  // A relative path whose first segment holds a `:`, `&`, or `%` is refused (RFC 3986 already forbids the colon there): an
  // app that decodes the href, an entity or a %3A, could turn that segment into a scheme, as in `javascript&colon;alert(1)`.
  // A deliberate difference: CommonMark keeps it.
  if (raw[0] !== '/' && /[:&%]/.test(raw.split(/[/?#]/, 1)[0])) return null;
  return raw.slice(0, 2) !== '//' && internal(raw) ? raw : null;
}
