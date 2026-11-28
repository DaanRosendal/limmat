---
name: before-after
description: Build a side-by-side before/after preview page of a limmat change, streaming the same markdown into the old and the new renderer, and open it in the browser. Use when the user asks for a before and after, a preview, a demo of a change, or to see a feature working.
---

# Before/after preview

`preview.mjs` builds limmat twice with esbuild (a base ref, and the working tree or a head ref), writes a page that streams the same markdown into both side by side (Replay, Pause, Step, speed), adds a frame-by-frame table of prefixes, and serves it. Refs are read with `git archive`, so the working tree, the index, and `dist/` are never touched. A build takes about a second.

## Steps

1. **Pick the refs.** Uncommitted change: the defaults (base `HEAD`, head the working tree). Change already committed: `--base <commit before it> --head <its commit>`.
2. **Write a config** to the scratchpad, for example `<scratchpad>/before-after.json`:

   ```json
   {
     "title": "Math while it streams (#29)",
     "summary": "One sentence: what was shown before, what is shown now.",
     "doc": "## A short reply\n\nText like an LLM answer that uses the changed syntax, with ordinary text around it.\n",
     "options": { "singleDollarMath": true },
     "math": true,
     "chunk": 3,
     "strip": "$$\nf(x) = \\frac{1}{2}\n$$\n",
     "cuts": ["$$\nf(x) = \\fr", 12]
   }
   ```

   - `doc` (required) is streamed into both panes. Make it a realistic reply where the change is visible mid-stream, not only at the end.
   - `options` are JSON-safe renderer options. `math: true` adds `renderMath` with the real KaTeX through each side's `limmat/katex`. `throttleMs` is always 0.
   - `strip` is the text for the frame-by-frame table (default `doc`), and `cuts` are the prefixes to show, as strings or character offsets (default five even cuts). Cut where the change matters, such as inside the half-typed construct. The table always ends with the finished text.
3. **Check, then serve and open**, as two commands:

   ```js
   const chk = await $`node .claude/skills/before-after/preview.mjs --config ${cfg} --out ${out} --check --no-serve`.text();
   const srv = await $`node .claude/skills/before-after/preview.mjs --config ${cfg} --out ${out} --open`.timeout(5000);
   ```

   `--check` streams the page at full speed in headless Chromium and prints one line: `check {"errors":[],"before":{...},"after":{...},"sameText":...,"screenshot":"..."}`. Fix any errors before opening the page. The second command keeps serving in the background (port 4319, or the next free one) and prints the URL.
4. **Report** the URL and a line on what to look at. Stop the server (TaskStop) when the user is done with it.

## Keep it cheap

The user is on a token budget. Trust the check line, and read the screenshot only when the check shows errors, missing elements, or something you cannot judge from the numbers. Read it at most once, downscaled (`ffmpeg -i check.png -vf scale=900:-1 small.png`).

## Limits

- Only `index` and `katex` are bundled. The code-highlight adapter, the framework wrappers, and `limmat/server` are not in the preview.
- The before pane renders with `classPrefix: 'lmbefore'` and a copy of its own `style.css` renamed to match, so each side has its own styles. A change to `classPrefix` itself would show wrong in the before pane.
