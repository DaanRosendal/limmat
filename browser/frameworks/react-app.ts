// The React fixture: a parent that holds a message and an unrelated counter, in StrictMode, with the real react-dom.

import { Markdown } from 'limmat/react';
import { createElement, StrictMode, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

// A new options object and callback on every render, as inline JSX gives. The callback reports the render it came from.
const clickFor = (n: number) => () => {
  (window as any).clicks.push(n);
  return true;
};
(window as any).clicks = [];

let setState: (s: { text: string; done: boolean; other: number; cite: boolean }) => void = () => {};
let state = { text: '', done: false, other: 0, cite: false };

function App() {
  const [s, set] = useState(state);
  setState = (n) => set((state = n));
  return createElement(
    'div',
    null,
    createElement('p', { 'data-other': '' }, String(s.other)),
    createElement(Markdown, {
      text: s.text,
      done: s.done,
      className: 'msg',
      options: { citations: s.cite, onLinkClick: clickFor(s.other) },
    }),
  );
}

const root = createRoot(document.getElementById('mount') as HTMLElement);
flushSync(() => root.render(createElement(StrictMode, null, createElement(App))));

(window as any).app = {
  set: (text: string, done = false) => flushSync(() => setState({ ...state, text, done })),
  bump: () => flushSync(() => setState({ ...state, other: state.other + 1 })),
  cite: (cite: boolean) => flushSync(() => setState({ ...state, cite })),
  unmount: () => flushSync(() => root.unmount()),
};
(window as any).ready = true;
