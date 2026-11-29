// @ts-nocheck: written for solid-js 1.9 (installed as solid-js-v1 and aliased to solid-js in the bundle), but the repo's types are Solid 2's.
// The Solid 1 fixture.

import { Markdown } from 'limmat/solid';
import { createComponent, createEffect, createSignal } from 'solid-js';
import { render } from 'solid-js/web';

// A new options object and callback on every render, as inline JSX gives. The callback reports the render it came from.
const clickFor = (n: number) => () => {
  (window as any).clicks.push(n);
  return true;
};
(window as any).clicks = [];

const [state, setState] = createSignal({ text: '', done: false, other: 0, cite: false });
const dispose = render(() => {
  const p = document.createElement('p');
  p.setAttribute('data-other', '');
  createEffect(() => {
    p.textContent = String(state().other);
  });
  const wrap = document.createElement('div');
  wrap.append(p);
  const md = createComponent(Markdown, {
    get text() {
      return state().text;
    },
    get done() {
      return state().done;
    },
    get options() {
      const s = state();
      return { citations: s.cite, onLinkClick: clickFor(s.other) };
    },
    class: 'msg',
  }) as unknown as Node;
  wrap.append(md);
  return wrap;
}, document.getElementById('mount') as HTMLElement);

(window as any).app = {
  set: (text: string, done = false) => setState({ ...state(), text, done }),
  bump: () => setState({ ...state(), other: state().other + 1 }),
  cite: (cite: boolean) => setState({ ...state(), cite }),
  unmount: () => dispose(),
};
(window as any).ready = true;
