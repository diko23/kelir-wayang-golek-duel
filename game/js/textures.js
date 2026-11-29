// Tekstur prosedural KELIR, dibuat sekali ke offscreen canvas saat init.
// Deterministik (PRNG ber-seed), hanya memakai warna palet (+ withAlpha).
// Import tanpa efek samping; canvas baru dibuat di initTextures().

import { PALETTE, withAlpha } from './palette.js';

/** PRNG 32-bit kecil & deterministik. Mengembalikan fungsi () => [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULT_TEXTURE_SEED = 1911;

const TAU = Math.PI * 2;
const range = (rng, lo, hi) => lo + (hi - lo) * rng();

// ------------------------------------------------------------------ resep tekstur

/** Serat kayu yang bisa di-tile di dua arah (frekuensi gelombang kelipatan ukuran tile). */
function woodGrain(ctx, size, rng, { base, grain, shine, knot }) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const lines = 30;
  for (let i = 0; i < lines; i++) {
    const y0 = (i / lines) * size + range(rng, -1.5, 1.5);
    const k = 1 + Math.floor(rng() * 3);
    const amp = range(rng, 0.8, 3.2);
    const phase = rng() * TAU;
    const dark = rng() < 0.7;
    ctx.strokeStyle = dark ? withAlpha(grain, range(rng, 0.1, 0.26)) : withAlpha(shine, range(rng, 0.08, 0.18));
    ctx.lineWidth = range(rng, 0.6, 1.8);
    for (const dy of [-size, 0, size]) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 4) {
        const y = y0 + dy + Math.sin((x / size) * TAU * k + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // dua mata kayu, digambar di posisi wrap supaya tile tetap mulus
  for (let n = 0; n < 2; n++) {
    const cx = rng() * size;
    const cy = rng() * size;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        for (let r = 1; r <= 4; r++) {
          ctx.strokeStyle = withAlpha(knot, 0.32 - r * 0.05);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy, r * 3.2, r * 1.3, 0, 0, TAU);
          ctx.stroke();
        }
      }
    }
  }
}

/** Overlay tenun kain kelir: transparan, ditumpuk di atas gradient cahaya blencong. */
function kelirCloth(ctx, size, rng) {
  ctx.clearRect(0, 0, size, size);
  const step = 4;
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = withAlpha('KELIR_WARM', range(rng, 0.05, 0.16));
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = withAlpha('KELIR_WARM', range(rng, 0.03, 0.1));
    ctx.fillRect(x, 0, 1, size);
  }
  // slub benang (benjolan tenun), wrap horizontal
  for (let i = 0; i < 90; i++) {
    const y = Math.floor(rng() * (size / step)) * step;
    const x = rng() * size;
    const w = range(rng, 6, 22);
    ctx.fillStyle = withAlpha(rng() < 0.75 ? 'KELIR_WARM' : 'INK_OUTLINE', range(rng, 0.08, 0.2));
    ctx.fillRect(x, y, w, 1);
    if (x + w > size) ctx.fillRect(x - size, y, w, 1);
  }
}

/** Batik kawung: empat kelopak lonjong mengelilingi titik pusat, tile 32 px. */
function batikKawung(ctx, size) {
  ctx.fillStyle = PALETTE.NIGHT_MID;
  ctx.fillRect(0, 0, size, size);
  const h = size / 2;
  const centers = [[h, h], [0, 0], [size, 0], [0, size], [size, size]];
  for (const [cx, cy] of centers) {
    for (let q = 0; q < 4; q++) {
      const ang = Math.PI / 4 + (q * Math.PI) / 2;
      const px = cx + Math.cos(ang) * h * 0.5;
      const py = cy + Math.sin(ang) * h * 0.5;
      ctx.beginPath();
      ctx.ellipse(px, py, h * 0.46, h * 0.24, ang, 0, TAU);
      ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.9);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = PALETTE.INK_OUTLINE;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(px, py, h * 0.16, h * 0.07, ang, 0, TAU);
      ctx.fillStyle = PALETTE.BLENCONG_BARA;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 1.6, 0, TAU);
    ctx.fillStyle = PALETTE.INK_OUTLINE;
    ctx.fill();
  }
}

/**
 * Batik parang (lereng): rantai bilah lengkung "S" di sepanjang diagonal, dengan
 * belah ketupat kecil (mlinjon) di antara baris. Tile 32 px, mulus di dua arah:
 * pusat bilah di x + y = 0 (mod 32) dan x = 8 (mod 16); mlinjon di x + y = 16 (mod 32), x = 0 (mod 16).
 */
function batikParang(ctx, size) {
  ctx.fillStyle = PALETTE.NIGHT_DEEP;
  ctx.fillRect(0, 0, size, size);
  const half = size / 2;
  // garis tepi lereng tipis
  ctx.strokeStyle = withAlpha('BLENCONG_GOLD', 0.28);
  ctx.lineWidth = 1;
  for (let c = -size; c <= size * 3; c += half) {
    ctx.beginPath();
    ctx.moveTo(c + 4, -4);
    ctx.lineTo(-4, c + 4);
    ctx.stroke();
  }
  // bilah S
  for (const c of [0, size, size * 2]) {
    for (let x = -half / 2; x <= size + half; x += half) {
      ctx.save();
      ctx.translate(x, c - x);
      ctx.rotate(-Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.quadraticCurveTo(-5.5, -8, 0, 0);
      ctx.quadraticCurveTo(-5.5, -2.5, -11, 0);
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(5.5, 8, 11, 0);
      ctx.quadraticCurveTo(5.5, 2.5, 0, 0);
      ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.88);
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = PALETTE.INK_OUTLINE;
      ctx.stroke();
      ctx.restore();
    }
  }
  // mlinjon
  ctx.fillStyle = PALETTE.BLENCONG_BARA;
  for (const c of [-half, half, size + half]) {
    for (let x = -half; x <= size + half; x += half) {
      const y = c - x;
      ctx.beginPath();
      ctx.moveTo(x, y - 2.6);
      ctx.lineTo(x + 2.6, y);
      ctx.lineTo(x, y + 2.6);
      ctx.lineTo(x - 2.6, y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** Kulit gebog (batang pisang): serat memanjang horizontal. */
function gebogBark(ctx, w, h, rng) {
  ctx.fillStyle = PALETTE.GEBOG_MID;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const y0 = rng() * h;
    const k = 1 + Math.floor(rng() * 2);
    const amp = range(rng, 0.3, 1.2);
    const phase = rng() * TAU;
    const dark = rng() < 0.6;
    ctx.strokeStyle = withAlpha(dark ? 'GEBOG_DARK' : 'GEBOG_LIGHT', range(rng, 0.2, 0.5));
    ctx.lineWidth = range(rng, 0.6, 1.6);
    for (const dy of [-h, 0, h]) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = y0 + dy + Math.sin((x / w) * TAU * k + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  // sambungan pelepah: garis gelap lebar beberapa piksel
  for (let i = 0; i < 3; i++) {
    const y = rng() * h;
    ctx.fillStyle = withAlpha('GEBOG_DARK', 0.35);
    ctx.fillRect(0, y, w, 2);
    ctx.fillStyle = withAlpha('GEBOG_LIGHT', 0.25);
    ctx.fillRect(0, y + 2, w, 1);
  }
}

// ------------------------------------------------------------------ registry

const RECIPES = Object.freeze({
  woodArjuna: { w: 128, h: 128, draw: (ctx, rng) => woodGrain(ctx, 128, rng, { base: PALETTE.ARJUNA_WOOD, grain: 'RAHWANA_WOOD', shine: 'HIT_FLASH', knot: 'RAHWANA_WOOD' }) },
  woodRahwana: { w: 128, h: 128, draw: (ctx, rng) => woodGrain(ctx, 128, rng, { base: PALETTE.RAHWANA_WOOD, grain: 'INK_OUTLINE', shine: 'BLENCONG_BARA', knot: 'INK_OUTLINE' }) },
  kelirCloth: { w: 256, h: 256, draw: (ctx, rng) => kelirCloth(ctx, 256, rng) },
  batikKawung: { w: 32, h: 32, draw: (ctx) => batikKawung(ctx, 32) },
  batikParang: { w: 32, h: 32, draw: (ctx) => batikParang(ctx, 32) },
  gebogBark: { w: 128, h: 64, draw: (ctx, rng) => gebogBark(ctx, 128, 64, rng) },
});

export const TEXTURE_NAMES = Object.freeze(Object.keys(RECIPES));

let textures = null;
let patternCache = new WeakMap();

function defaultCreateCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = globalThis.document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Buat semua tekstur sekali. Panggil lagi untuk re-generate (mis. seed lain).
 * @param {{ createCanvas?: (w:number, h:number) => any, seed?: number }} [opts]
 * @returns {Record<string, any>} nama -> canvas
 */
export function initTextures({ createCanvas = defaultCreateCanvas, seed = DEFAULT_TEXTURE_SEED } = {}) {
  const out = {};
  TEXTURE_NAMES.forEach((name, i) => {
    const { w, h, draw } = RECIPES[name];
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');
    draw(ctx, mulberry32((seed + i * 7919) >>> 0));
    out[name] = canvas;
  });
  textures = Object.freeze(out);
  patternCache = new WeakMap();
  return textures;
}

export function getTexture(name) {
  if (!textures) throw new Error('initTextures() belum dipanggil');
  const t = textures[name];
  if (!t) throw new Error(`tekstur tidak dikenal: ${name}`);
  return t;
}

/** CanvasPattern 'repeat' untuk context ini, di-cache per context. */
export function getPattern(ctx, name) {
  let byName = patternCache.get(ctx);
  if (!byName) {
    byName = new Map();
    patternCache.set(ctx, byName);
  }
  let p = byName.get(name);
  if (!p) {
    p = ctx.createPattern(getTexture(name), 'repeat');
    byName.set(name, p);
  }
  return p;
}
