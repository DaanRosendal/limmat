// The Vue fixture: a parent that holds a message and an unrelated counter, with the real vue runtime.

import { Markdown } from 'limmat/vue';
import { createApp, h, nextTick, reactive } from 'vue';

// A new options object and callback on every render, as inline JSX gives. The callback reports the render it came from.
const clickFor = (n: number) => () => {
  (window as any).clicks.push(n);
  return true;
};
(window as any).clicks = [];

const state = reactive({ text: '', done: false, other: 0, cite: false });
const app = createApp({
  render: () =>
    h('div', [
      h('p', { 'data-other': '' }, String(state.other)),
      h(Markdown, {
        text: state.text,
        done: state.done,
        class: 'msg',
        options: { citations: state.cite, onLinkClick: clickFor(state.other) },
      }),
    ]),
});
app.mount('#mount');

(window as any).app = {
  set: async (text: string, done = false) => {
    Object.assign(state, { text, done });
    await nextTick();
  },
  bump: async () => {
    state.other++;
    await nextTick();
  },
  cite: async (cite: boolean) => {
    state.cite = cite;
    await nextTick();
  },
  unmount: () => app.unmount(),
};
(window as any).ready = true;
