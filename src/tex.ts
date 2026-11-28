// Partial tex, made whole enough to draw: an open formula is handed to `renderMath` through closeTex() while it streams.

// Commands whose arguments a formula cut short may still be missing, with how many they take.
const ARGS: Record<string, number> = {};
for (const c of 'frac dfrac tfrac cfrac binom dbinom tbinom overset underset stackrel textcolor colorbox'.split(' ')) ARGS[c] = 2;
for (const c of (
  'sqrt text textbf textit textrm textsf texttt textnormal mathrm mathbf mathit mathsf mathtt mathcal mathbb mathfrak mathscr ' +
  'boldsymbol bm operatorname hat bar vec tilde dot ddot check breve acute grave widehat widetilde overline underline overbrace ' +
  'underbrace overrightarrow overleftarrow overleftrightarrow boxed cancel bcancel xcancel phantom hphantom vphantom mbox fbox ' +
  'color pmod pod substack xrightarrow xleftarrow mathop mathbin mathrel mathord'
).split(' '))
  ARGS[c] = 1;
// Environments whose first argument (the column spec) follows \begin{name}.
const SPEC = /^(?:array|darray|subarray)$/;

const letter = (c: string | undefined) => !!c && ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'));

/**
 * Close what is open at the end of partial tex, so a math library can draw it: braces, `\left`, `\begin{env}`, and the optional
 * argument of `\sqrt`. A command typed halfway at the very end (`\fra`, `\begin{ali`) and a trailing `&`, `\\\\`, or lone backslash
 * are dropped, and an argument still missing (`\frac{a}`, `x^`) becomes `{}`. Complete tex comes back as it is. Linear time.
 */
export function closeTex(tex: string): string {
  // The end first: a row or column break with nothing after it yet.
  let t = tex;
  for (let prev = ''; prev !== t; ) {
    prev = t;
    t = t.trimEnd();
    const amp = t.endsWith('&') ? 1 : 0;
    let k = 0; // backslashes at the end, or before the ampersand
    while (k < t.length - amp && t[t.length - 1 - amp - k] === '\\') k++;
    if (amp) {
      if (k % 2 === 0) t = t.slice(0, -1); // an \& is a character, not a column break
    } else if (k >= 2) t = t.slice(0, t.length - 2 * Math.floor(k / 2)); // a \\ break (an odd run keeps a lone backslash, cut below)
  }
  const n = t.length;
  const st: { end: string; need: number }[] = []; // open groups, each with what closes it and the arguments owed outside it
  let need = 0; // arguments the last command at this level still waits for
  let opt = false; // the last token was a command that may take an optional [argument]
  let cut = n;
  const arg = () => {
    if (need > 0) need--;
  };
  /** The closing brace of a {name} that starts at j, or -1 when it has not arrived. */
  const name = (j: number) => (t[j] === '{' ? t.indexOf('}', j) : -1);
  /** Where the delimiter after \left, \right, or \middle at j ends, or -1 when it is not complete yet. */
  const delim = (j: number) => {
    while (t[j] === ' ') j++;
    if (j >= n) return -1;
    if (t[j] !== '\\') return j + 1;
    if (!letter(t[j + 1])) return j + 1 < n ? j + 2 : -1;
    let e = j + 1;
    while (letter(t[e])) e++;
    return e < n ? e : -1; // a command name that reaches the end may still grow
  };
  let i = 0;
  while (i < n) {
    const c = t[i];
    const wasOpt = opt;
    opt = false;
    if (c === '\\') {
      if (i + 1 >= n) {
        cut = i;
        break;
      }
      if (!letter(t[i + 1])) {
        arg(); // \{, \,, \\, \$: one token
        i += 2;
        continue;
      }
      let e = i + 1;
      while (letter(t[e])) e++;
      if (e >= n) {
        cut = i; // \alph may still become \alpha
        break;
      }
      const cmd = t.slice(i + 1, e);
      if (t[e] === '*') e++;
      if (cmd === 'begin' || cmd === 'end') {
        const j = name(e);
        if (j < 0) {
          cut = i;
          break;
        }
        const env = t.slice(e + 1, j);
        if (cmd === 'begin') {
          st.push({ end: `\\end{${env}}`, need });
          need = SPEC.test(env) ? 1 : 0;
        } else if (st.length && st[st.length - 1].end === `\\end{${env}}`) need = st.pop()!.need;
        i = j + 1;
        continue;
      }
      if (cmd === 'left' || cmd === 'right' || cmd === 'middle') {
        const j = delim(e);
        if (j < 0) {
          cut = i;
          break;
        }
        if (cmd === 'left') {
          st.push({ end: '\\right.', need });
          need = 0;
        } else if (cmd === 'right' && st.length && st[st.length - 1].end === '\\right.') need = st.pop()!.need;
        i = j;
        continue;
      }
      arg();
      need += ARGS[cmd] ?? 0;
      opt = cmd === 'sqrt' || cmd === 'xrightarrow' || cmd === 'xleftarrow';
      i = e;
      continue;
    }
    if (c === '%') {
      const j = t.indexOf('\n', i);
      if (j < 0) {
        cut = i;
        break;
      }
      i = j + 1;
      continue;
    }
    if (c === '{') {
      st.push({ end: '}', need: need > 0 ? need - 1 : 0 });
      need = 0;
    } else if (c === '[' && wasOpt) {
      st.push({ end: ']', need });
      need = 0;
    } else if ((c === '}' || c === ']') && st.length && st[st.length - 1].end === c) need = st.pop()!.need;
    else if (c === '^' || c === '_') need = 1;
    else if (c === ' ' || c === '\n' || c === '\t') opt = wasOpt;
    else if (c !== '&') arg();
    i++;
  }
  let out = t.slice(0, cut);
  if (cut < n) {
    // What was left before the dropped part, without trailing spaces, unless the space is escaped (`\ `).
    let e = out.length;
    while (e > 0 && /\s/.test(out[e - 1])) e--;
    let k = 0;
    while (e - 1 - k >= 0 && out[e - 1 - k] === '\\') k++;
    out = out.slice(0, k % 2 ? e + 1 : e);
  }
  while (st.length) {
    const f = st.pop()!;
    out += '{}'.repeat(need) + f.end;
    need = f.need;
  }
  return out + '{}'.repeat(need);
}
