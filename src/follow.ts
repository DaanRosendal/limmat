import { createRenderer, type Options, type Renderer } from './index.js';

/** A renderer that is driven by "the whole text so far" instead of chunks, which is how a framework holds a message. */
export interface Follower {
  /** Show `text`. Text that extends the last text is written as the new part only, and anything else starts the message over. */
  set(text: string, done?: boolean): void;
  /**
   * Use new options. A function option is called in its latest version from now on, so a new inline callback on every render
   * costs nothing. A change to any other option, or a function that is added or removed, renders the message again with them.
   */
  update(options?: Options): void;
  destroy(): void;
}

type Plain = Record<string, unknown>;

// Equal as option values: functions are always equal (they are called through `live`), arrays and objects by their items.
function same(a: unknown, b: unknown): boolean {
  if (a === b || (typeof a === 'function' && typeof b === 'function')) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of ks) if (!same((a as Plain)[k], (b as Plain)[k])) return false;
  return true;
}

// A copy that does not change when the caller changes their object in place (a Vue reactive object, say).
const copy = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(copy)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).map((k) => [k, copy((v as Plain)[k])]))
      : v;

export function follow(el: HTMLElement, options?: Options): Follower {
  let cur = copy(options ?? {}) as Plain;
  // The renderer gets functions that call the latest ones, so a new callback never needs a new renderer.
  const live = () => {
    const o: Plain = { ...cur };
    for (const k in o) if (typeof o[k] === 'function') o[k] = (...a: unknown[]) => (cur[k] as (...a: unknown[]) => unknown)(...a);
    return o as Options;
  };
  let r: Renderer = createRenderer(el, live());
  let text = '';
  let ended = false;
  const f: Follower = {
    set(next, done = false) {
      if (ended ? next !== text || !done : !next.startsWith(text)) {
        r.reset();
        text = '';
        ended = false;
      }
      if (next.length > text.length) {
        r.write(next.slice(text.length));
        text = next;
      }
      if (done && !ended) {
        r.end();
        ended = true;
      }
    },
    update(options) {
      const next = copy(options ?? {}) as Plain;
      const again = !same(cur, next);
      cur = next;
      if (!again) return;
      // The first write of a new renderer is drawn at once, so the box is never empty in between.
      r.destroy();
      r = createRenderer(el, live());
      const [t, d] = [text, ended];
      text = '';
      ended = false;
      f.set(t, d);
    },
    destroy: () => r.destroy(),
  };
  return f;
}
