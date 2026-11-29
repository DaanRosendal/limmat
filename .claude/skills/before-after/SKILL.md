---
name: before-after
description: Build a before/after preview page of a limmat change, rendering small markdown cases with the old and the new renderer side by side, and open it in the browser. Use when the user asks for a before and after, a preview, a demo of a change, or to see a feature working.
---

# Before/after preview

## The goal: time to understanding

The page exists so the user understands what changed, and whether it is right, in as few seconds as possible, without
replaying anything or hunting for the difference. Every choice below serves that, and you are free to deviate from it
(other cases, other layout, edits to `page.html` or `preview.mjs`) whenever that gets the user there faster.

- **One small case per change.** Each fix, issue, or behavior gets its own case: the shortest markdown that shows it, with
  a line of ordinary text around it only if that makes it read like real LLM output. Never bury several changes in one
  long document.
- **The difference is visible at first glance.** Every case shows the finished before and after next to the markdown at
  once. A change you cannot see in the rendered output (an href, an attribute, a class) shows in the HTML diff under the
  case, and the case's `note` says to look there.
- **Say what to look at.** The `note` is one sentence: what the before did wrong, what the after does. Name the
  issue in the `title` (`#31: percent-encoded URLs`).
- **Show the stream only where it matters.** Add `frames` (mid-stream prefixes) when the change is about what shows while
  the text arrives, such as a half-typed construct. Cut right where the change shows. Leave them out otherwise.
- **Include a case that did not change** only when it shows a boundary the user would ask about (`deliberate:` behavior,
  something still refused). Say so in its note.

## How it works

`preview.mjs` builds limmat twice with esbuild (a base ref, and the working tree or a head ref) and writes a page with one
card per case: the markdown, the before, and the after, each rendered finished, then any mid-stream frames (identical
ones dimmed), then a token diff of the two outputs' HTML. Each card has a "Replay as a stream" button, and the page has a
"Replay all" button. Refs are read with `git archive`, so the working tree, the index, and `dist/` are never touched. A
build takes about a second.

## Steps

1. **Pick the refs.** Uncommitted change: the defaults (base `HEAD`, head the working tree). Committed changes:
   `--base <commit before the first> --head <the last commit>`.
2. **Write a config** to the scratchpad:

   ```json
   {
     "title": "Link fixes (#31, #32)",
     "summary": "One sentence on the whole change.",
     "options": {},
     "math": false,
     "chunk": 3,
     "cases": [
       { "title": "#31: URLs are percent-encoded", "note": "Looks the same: the href in the HTML diff is now encoded.", "md": "See [Zürich](https://x.ch/Zürich)." },
       { "title": "#32: emphasis in a shortcut", "note": "Before: brackets stayed. After: a link.", "md": "[*a* b]\n\n[*a* b]: /u\n", "frames": ["[*a* b]\n\n[*a"] }
     ]
   }
   ```

   - `cases` (required): `title`, `note`, `md` (rendered with `end()`), `frames` (prefixes of `md`, as text or a
     character offset, rendered without `end()`), and `options` merged over the top-level ones.
   - `options` are JSON-safe renderer options. `math: true` adds `renderMath` with the real KaTeX through each side's
     `limmat/katex`. `throttleMs` is always 0. `chunk` is the characters per tick of a replay.
3. **Check, then serve and open**, as two commands:

   ```js
   const chk = await $`node .claude/skills/before-after/preview.mjs --config ${cfg} --out ${out} --check --no-serve`.text();
   const srv = await $`node .claude/skills/before-after/preview.mjs --config ${cfg} --out ${out} --open`.timeout(5000);
   ```

   `--check` loads the page in headless Chromium, streams every case at full speed, and prints one line:
   `check {"errors":[],"cases":[{"title":...,"changed":true,"visible":false,"frames":[...],"streamMatches":true}],...}`.
   Fix any error. A case with `changed: false` shows nothing (fix the case, unless it is meant as a boundary), one with
   `visible: false` (only attributes changed) needs a note pointing at the HTML diff, and `streamMatches: false` means streaming gave other output
   than one write, which is a bug to look at. The second command keeps serving in the background (port 4319, or the
   next free one) and prints the URL.
4. **Report** the URL and, per case, a few words on what to look at. Stop the server (TaskStop) when the user is done.

## Keep it cheap

The user is on a token budget. Trust the check line, and read the screenshot only when the check shows errors or
something you cannot judge from the numbers. Read it at most once, downscaled (`ffmpeg -i check.png -vf scale=900:-1 small.png`).

## Limits

- A relative image (`docs/flow.png`) loads from the page, so put a real file at that path under `--out`, or the check reports a 404.
- Only `index` and `katex` are bundled. The code-highlight adapter, the framework wrappers, and `limmat/server` are not
  in the preview.
- The before pane renders with `classPrefix: 'lmbefore'` and a copy of its own `style.css` renamed to match, so each side
  has its own styles (the HTML diff maps the prefix back). A change to `classPrefix` itself would show wrong in the before
  pane.
