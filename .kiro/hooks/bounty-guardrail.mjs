#!/usr/bin/env node
// KELIR bounty guardrail. Dipanggil hook `Stop` (.kiro/hooks/bounty-guardrail.json)
// dan bisa dijalankan manual: `node .kiro/hooks/bounty-guardrail.mjs`.
// Lolos  -> exit 0, stdout kosong (hook Stop membaca stdout sebagai JSON decision).
// Gagal  -> exit 1, alasan di stderr (agent diminta lanjut memperbaiki).

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GAME = join(ROOT, 'game');
const TEST_FILE = join(ROOT, 'tests', 'combat.test.mjs');

// Dua kata klise AI dari BRIEF.md §0. Disimpan terbalik supaya file ini sendiri
// tidak memuat kata terlarang secara literal.
const FORBIDDEN_WORDS = ['rebme', 'noen'].map((w) => [...w].reverse().join(''));
const FORBIDDEN_RE = new RegExp(`\\b(${FORBIDDEN_WORDS.join('|')})\\w*`, 'i');

// Dokumen sumber dari dikoo (membahas kata terlarang sebagai contoh yang harus dihindari)
// dan file kit make.fun yang wajib disalin utuh tidak dipindai untuk kata terlarang.
const WORD_SCAN_EXEMPT = new Set(['BRIEF.md', 'CONCEPT.md', 'REQUIREMENTS.md', 'main.ts']);
const WORD_SCAN_EXEMPT_DIRS = ['vendor' + sep];

const TEXT_EXT = new Set(['.html', '.css', '.js', '.mjs', '.cjs', '.ts', '.json', '.md', '.svg', '.txt', '.yaml', '.yml']);
const SKIP_DIRS = new Set(['.git', 'node_modules', '.worktrees', '.agents']);

const errors = [];
const fail = (file, msg) => errors.push(`${file ? relative(ROOT, file) + ': ' : ''}${msg}`);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (TEXT_EXT.has(extname(name).toLowerCase())) out.push(p);
  }
  return out;
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function scan(file, text, re, msg) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const m of text.matchAll(g)) fail(file, `${msg} (baris ${lineOf(text, m.index)}: "${m[0]}")`);
}

// ---------------------------------------------------------------- 1. game/: network
const gameFiles = walk(GAME);
const NETWORK_PATTERNS = [
  [/https?:\/\//i, 'URL http(s) dilarang di game/'],
  [/fonts\.googleapis|fonts\.gstatic/i, 'Google Fonts dilarang'],
  [/\bcdn\./i, 'CDN dilarang'],
  [/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(/, 'API network dilarang di game/'],
  [/(src|href)\s*=\s*["']\/\//i, 'URL protocol-relative dilarang'],
  [/url\(\s*["']?\/\//i, 'url() protocol-relative dilarang'],
  [/@import\s/i, '@import CSS dilarang (semua CSS lokal satu file)'],
];
// Teks lisensi (OFL.txt font) wajib disertakan utuh dan memuat URL di dalam teksnya; file ini
// tidak pernah dimuat game, jadi dikecualikan dari cek URL (cek lain tetap berlaku).
const LICENSE_DOC_RE = /(^|[\\/])(OFL|LICENSE)[^\\/]*\.txt$/i;
for (const f of gameFiles) {
  if (LICENSE_DOC_RE.test(f)) continue;
  const t = readFileSync(f, 'utf8');
  for (const [re, msg] of NETWORK_PATTERNS) scan(f, t, re, msg);
}

// ---------------------------------------------------------------- 2. game/: palet terkunci
const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;
const PALETTE_FILE = join(GAME, 'js', 'palette.js');
const STYLE_FILE = join(GAME, 'css', 'style.css');
let paletteHex = new Set();
if (existsSync(PALETTE_FILE)) {
  const hexes = [...readFileSync(PALETTE_FILE, 'utf8').matchAll(HEX_RE)].map((m) => m[0].toUpperCase());
  paletteHex = new Set(hexes);
  if (paletteHex.size !== 20) fail(PALETTE_FILE, `palet harus tepat 20 hex unik, ditemukan ${paletteHex.size}`);
}
const NAMED_COLOR_RE = /\b(white|black|red|blue|green|purple|violet|gray|grey|orange|yellow|pink|cyan|magenta|navy|teal|gold|silver|indigo)\b/i;
for (const f of gameFiles) {
  if (f === PALETTE_FILE) continue;
  const t = readFileSync(f, 'utf8');
  if (f === STYLE_FILE) {
    const rootBlock = /:root\s*\{[^}]*\}/.exec(t);
    const rootStart = rootBlock ? rootBlock.index : -1;
    const rootEnd = rootBlock ? rootStart + rootBlock[0].length : -1;
    for (const m of t.matchAll(HEX_RE)) {
      const inRoot = m.index > rootStart && m.index < rootEnd;
      if (!inRoot) fail(f, `hex di luar blok :root (baris ${lineOf(t, m.index)}: ${m[0]})`);
      else if (!paletteHex.has(m[0].toUpperCase())) fail(f, `hex ${m[0]} tidak ada di palette.js`);
    }
    // nama warna CSS di nilai properti (abaikan komentar)
    const noComments = t.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of noComments.matchAll(/:\s*([^;{}]+);/g)) {
      const value = m[1].replace(/var\(\s*--[\w-]+\s*\)/g, '').replace(/['"][^'"]*['"]/g, '');
      if (NAMED_COLOR_RE.test(value)) fail(f, `nama warna CSS dilarang, pakai var(--token): "${m[0].trim()}"`);
    }
  } else {
    if (extname(f) === '.html') {
      // id/anchor HTML seperti href="#..." bukan warna; cukup cek atribut style
      scan(f, t, /style\s*=\s*["'][^"']*#[0-9a-fA-F]{3,8}/i, 'warna inline di HTML dilarang');
    } else {
      scan(f, t, HEX_RE, 'hex di luar palette.js dilarang');
    }
    scan(f, t, /\b(rgba?|hsla?)\s*\(/i, 'rgb()/hsl() literal dilarang di luar palette.js, pakai withAlpha()');
    if (['.js', '.mjs'].includes(extname(f))) {
      scan(f, t, /(fillStyle|strokeStyle|shadowColor)\s*=\s*['"`][a-z]+['"`]/i, 'nama warna literal dilarang, pakai PALETTE');
    }
  }
}

// ---------------------------------------------------------------- 3. game/: emoji
const EMOJI_RE = /\p{Extended_Pictographic}/u;
for (const f of [...gameFiles, ...walk(join(ROOT, 'tests'))]) {
  scan(f, readFileSync(f, 'utf8'), EMOJI_RE, 'emoji dilarang');
}

// ---------------------------------------------------------------- 4. game/js: import relatif saja
const IMPORT_RE = /(?:import\s[^'"]*?from\s*|import\s*\(\s*|import\s+|export\s[^'"]*?from\s*)['"]([^'"]+)['"]/g;
for (const f of gameFiles.filter((p) => ['.js', '.mjs'].includes(extname(p)))) {
  const t = readFileSync(f, 'utf8');
  for (const m of t.matchAll(IMPORT_RE)) {
    if (!/^\.\.?\//.test(m[1])) fail(f, `import non-relatif (framework/library?) dilarang: "${m[1]}"`);
  }
}

// ---------------------------------------------------------------- 5. bundler / framework
for (const name of ['vite.config.js', 'vite.config.ts', 'webpack.config.js', 'rollup.config.js', 'esbuild.config.js']) {
  if (existsSync(join(ROOT, name))) fail(null, `${name}: bundler dilarang (zero build step)`);
}
if (existsSync(join(GAME, 'node_modules'))) fail(null, 'game/node_modules dilarang');
const pkg = join(ROOT, 'package.json');
if (existsSync(pkg)) {
  const j = JSON.parse(readFileSync(pkg, 'utf8'));
  if (Object.keys({ ...j.dependencies, ...j.devDependencies }).length) fail(pkg, 'dependency npm dilarang');
}

// ---------------------------------------------------------------- 6. kata terlarang (seluruh repo)
for (const f of walk(ROOT)) {
  const rel = relative(ROOT, f);
  if (WORD_SCAN_EXEMPT.has(rel) || WORD_SCAN_EXEMPT_DIRS.some((d) => rel.startsWith(d))) continue;
  scan(f, readFileSync(f, 'utf8'), FORBIDDEN_RE, 'kata terlarang');
}

// ---------------------------------------------------------------- 7. unit test
let testSummary = 'tidak dijalankan';
if (!existsSync(TEST_FILE)) {
  if (existsSync(join(GAME, 'js'))) fail(TEST_FILE, 'file test tidak ada');
} else {
  const r = spawnSync(process.execPath, ['--test', TEST_FILE], { cwd: ROOT, encoding: 'utf8', timeout: 45000 });
  const out = `${r.stdout}\n${r.stderr}`;
  const pass = /# pass (\d+)/.exec(out)?.[1] ?? '?';
  const failed = /# fail (\d+)/.exec(out)?.[1] ?? '?';
  testSummary = `pass ${pass}, fail ${failed}`;
  if (r.status !== 0) fail(TEST_FILE, `node --test gagal (${testSummary})\n${out.slice(-2000)}`);
}

// ---------------------------------------------------------------- hasil
if (errors.length) {
  process.stderr.write(`KELIR guardrail GAGAL (${errors.length} masalah):\n- ${errors.join('\n- ')}\n`);
  process.exit(1);
}
process.stderr.write(`KELIR guardrail LOLOS: ${gameFiles.length} file game/ dipindai, test ${testSummary}.\n`);
process.exit(0);
