<script>
  import { limmat } from 'limmat/svelte';

  let text = $state('');
  let done = $state(false);
  let other = $state(0);
  let cite = $state(false);
  // A new options object and callback whenever a value changes. The callback reports the render it came from.
  window.clicks = [];
  const clickFor = (n) => () => {
    window.clicks.push(n);
    return true;
  };

  export function set(t, d) {
    text = t;
    done = d;
  }
  export function setCite(on) {
    cite = on;
  }
  export function bump() {
    other += 1;
  }
</script>

<div>
  <p data-other>{other}</p>
  <div class="msg" use:limmat={{ text, done, options: { citations: cite, onLinkClick: clickFor(other) } }}></div>
</div>
