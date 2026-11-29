// The Solid 2 fixture: a parent with a message and an unrelated counter. `createComponent` is what compiled JSX calls.

import { render } from '@solidjs/web';
import { Markdown } from 'limmat/solid';
import { createComponent, createEffect, createSignal, flush } from 'solid-js';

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
  createEffect(
    () => state().other,
    (n) => {
      p.textContent = String(n);
    },
  );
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
  set: (text: string, done = false) => {
    setState({ ...state(), text, done });
    flush();
  },
  bump: () => {
    setState({ ...state(), other: state().other + 1 });
    flush();
  },
  cite: (cite: boolean) => {
    setState({ ...state(), cite });
    flush();
  },
  unmount: () => dispose(),
};
(window as any).ready = true;
