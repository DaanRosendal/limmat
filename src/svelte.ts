import { follow } from './follow';
import type { Options } from './index.js';

export interface LimmatParams {
  /** The whole message so far. Text that only grows is written as chunks, and any other text starts the message over. */
  text: string;
  /** Set once the message is complete: unfinished constructs become literal text and code blocks are highlighted. */
  done?: boolean;
  /**
   * Renderer options. A new function takes effect at once, and a change to any other option renders the message again with it.
   * Code and formulas on the page keep the old `highlight` and `renderMath`: wrap the element in `{#key}` to draw them again.
   */
  options?: Options;
}

/**
 * Streaming markdown as a Svelte action. The element it is used on is the box that limmat fills, so leave it empty.
 * It works in Svelte 3, 4, and 5, and in the browser only (use `renderToString` from `limmat/server` for a server).
 * @example
 * <script>
 *   import { limmat } from 'limmat/svelte';
 * </script>
 * <div use:limmat={{ text: message.text, done: message.done }}></div>
 */
export function limmat(node: HTMLElement, params: LimmatParams) {
  const f = follow(node, params.options);
  f.set(params.text, params.done);
  return {
    update: (p: LimmatParams) => {
      f.update(p.options);
      f.set(p.text, p.done);
    },
    destroy: () => f.destroy(),
  };
}
