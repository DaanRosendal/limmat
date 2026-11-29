// Before/after preview for limmat: builds the renderer from a base ref and from the working tree (or a head ref), streams the
// same markdown into both side by side, and serves the page. See SKILL.md next to this file.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const fail = (msg) => {
  console.error('before-after: ' + msg);
  process.exit(1);
};
const here = dirname(fileURLToPath(import.meta.url));
const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: here, encoding: 'utf8' }).trim();
const { values: a } = parseArgs({
  options: {
    config: { type: 'string' },
    base: { type: 'string', default: 'HEAD' },
    head: { type: 'string' },
    out: { type: 'string' },
    port: { type: 'string', default: '4319' },
    open: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    'no-serve': { type: 'boolean', default: false },
  },
});
if (!a.config) fail('--config <file.json> is required');
const cfg = JSON.parse(readFileSync(a.config, 'utf8'));
// One small case per change. A lone `doc` (the old shape) is one case.
const cases = cfg.cases ?? (cfg.doc ? [{ title: cfg.title ?? '', md: cfg.doc, frames: cfg.cuts }] : null);
if (!Array.isArray(cases) || !cases.length) fail('config.cases must be a list of { title, note, md, frames?, options? }');
for (const c of cases) {
  if (typeof c.md !== 'string' || !c.md) fail('every case needs md, the markdown to render');
  // A frame is a prefix of md, given as the text itself or as a character offset.
  c.frames = (c.frames ?? []).map((f) => (typeof f === 'number' ? c.md.slice(0, f) : f));
}
const out = resolve(a.out ?? mkdtempSync(join(tmpdir(), 'limmat-before-after-')));
mkdirSync(out, { recursive: true });
const req = createRequire(join(repo, 'package.json'));
const { build } = req('esbuild');

// A ref is read with git archive, so the working tree, the index, and dist/ are never touched.
function tree(ref, name) {
  if (!ref) return repo;
  const dir = join(out, '.src', name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const tar = execFileSync('git', ['-C', repo, 'archive', ref, 'src'], { maxBuffer: 1 << 28 });
  execFileSync('tar', ['-x', '-C', dir], { input: tar });
  return dir;
}
async function bundle(root, dest) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const e of ['index', 'katex']) {
    const entry = join(root, 'src', e + '.ts');
    if (existsSync(entry)) await build({ entryPoints: [entry], outfile: join(dest, e + '.js'), bundle: true, format: 'esm', logLevel: 'error' });
  }
  return readFileSync(join(root, 'src/style.css'), 'utf8');
}
const label = (ref) => (ref ? execFileSync('git', ['-C', repo, 'log', '-1', '--format=%h %s', ref], { encoding: 'utf8' }).trim() : 'working tree');
const baseRoot = tree(a.base, 'base');
const headRoot = tree(a.head, 'head');
const baseCss = await bundle(baseRoot, join(out, 'before'));
const headCss = await bundle(headRoot, join(out, 'after'));
// Each pane gets its own stylesheet: the base renders with a class prefix of its own, and its CSS is renamed to match.
const prefixed = readFileSync(join(baseRoot, 'src/index.ts'), 'utf8').includes('classPrefix');
writeFileSync(join(out, 'before/style.css'), prefixed ? baseCss.replace(/limmat/g, 'lmbefore') : '');
writeFileSync(join(out, 'after/style.css'), headCss);
if (cfg.math) {
  const k = dirname(req.resolve('katex/package.json'));
  mkdirSync(join(out, 'katex'), { recursive: true });
  for (const f of ['katex.mjs', 'katex.min.css', 'fonts']) cpSync(join(k, 'dist', f), join(out, 'katex', f), { recursive: true });
}
const data = {
  title: cfg.title ?? 'Before and after',
  summary: cfg.summary ?? '',
  cases: cases.map((c) => ({ title: c.title ?? '', note: c.note ?? '', md: c.md, frames: c.frames, options: c.options ?? {} })),
  options: cfg.options ?? {},
  math: !!cfg.math,
  chunk: cfg.chunk ?? 3,
  before: label(a.base),
  after: label(a.head),
  beforePrefix: prefixed ? 'lmbefore' : null,
};
// The config sits in a script element, so every < is escaped to keep a closing tag in the text from ending it.
const json = JSON.stringify(data).replace(/</g, '\\' + 'u003c');
writeFileSync(join(out, 'index.html'), readFileSync(join(here, 'page.html'), 'utf8').replace('__CONFIG__', () => json));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = http.createServer((q, s) => {
  const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/+/, '') || 'index.html';
  if (p.split(/[\\/]/).includes('..') || p.startsWith('.src')) {
    s.writeHead(403);
    return s.end();
  }
  try {
    const body = readFileSync(join(out, p));
    s.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    s.end(body);
  } catch {
    s.writeHead(404);
    s.end();
  }
});
const listen = (port, tries) =>
  new Promise((ok, no) => {
    server.once('error', (e) => (e.code === 'EADDRINUSE' && tries > 0 ? listen(port + 1, tries - 1).then(ok, no) : no(e)));
    server.listen(port, '127.0.0.1', () => ok(port));
  });
const port = await listen(Number(a.port), 20);
const url = 'http://127.0.0.1:' + port + '/';

// --check renders the page in headless Chromium, streams every case at full speed, and prints one JSON line, so nobody has
// to look at a screenshot. Per case: changed (the HTML differs), visible (more than attributes differ), streamMatches (streaming
// it gave the same HTML as one write), and frames (which mid-stream prefixes differ).
if (a.check) {
  const { chromium } = req('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1300, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60000 }).catch(() => errors.push('page did not load'));
  const cases = await page.evaluate(() => window.__check?.()).catch((e) => (errors.push(String(e)), []));
  const result = { errors, cases, screenshot: join(out, 'check.png') };
  await page.screenshot({ path: result.screenshot, fullPage: true });
  await browser.close();
  console.log('check ' + JSON.stringify(result));
}
if (a['no-serve']) {
  server.close();
} else {
  console.log('serving ' + url + ' from ' + out);
  if (a.open) spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
}
