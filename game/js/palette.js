// Palet terkunci KELIR: 20 warna, satu-satunya sumber warna untuk seluruh game.
// Aturan: jangan menulis literal warna di modul lain. Pakai PALETTE.<TOKEN> atau
// withAlpha('<TOKEN>', a) untuk transparansi. Lihat .kiro/steering/art-guardrails.md.

export const PALETTE = Object.freeze({
  // Stage malam
  NIGHT_DEEP: '#0E1226',
  NIGHT_MID: '#181F3D',
  // Kelir & blencong
  KELIR_BRIGHT: '#F4E4C1',
  KELIR_WARM: '#DFC28D',
  BLENCONG_GOLD: '#FFB84D',
  BLENCONG_BARA: '#E87A24',
  // Batang pisang (gebog)
  GEBOG_DARK: '#1B2619',
  GEBOG_MID: '#2E4029',
  GEBOG_LIGHT: '#4A6340',
  // P1 Raden Arjuna
  ARJUNA_TEAL: '#138A8A',
  ARJUNA_CYAN: '#2DC4B6',
  ARJUNA_GOLD: '#F5C542',
  ARJUNA_WOOD: '#DDB082',
  // P2 Prabu Rahwana
  RAHWANA_MAROON: '#9E1F28',
  RAHWANA_CRIMSON: '#E63946',
  RAHWANA_CHARCOAL: '#1C151E',
  RAHWANA_WOOD: '#9E553A',
  // VFX & HUD
  INK_OUTLINE: '#110D16',
  HIT_FLASH: '#FFFDF5',
  DAMAGE_GHOST: '#F4A261',
});

export const PALETTE_TOKENS = Object.freeze(Object.keys(PALETTE));

const HEX_TO_TOKEN = new Map(PALETTE_TOKENS.map((t) => [PALETTE[t].toUpperCase(), t]));

/** Ubah hex palet ke {r, g, b}. Hanya menerima hex yang ada di PALETTE. */
export function hexToRgb(hex) {
  const token = HEX_TO_TOKEN.get(String(hex).toUpperCase());
  if (!token) throw new Error(`hex di luar palet terkunci: ${hex}`);
  const n = Number.parseInt(PALETTE[token].slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Terima nama token ('INK_OUTLINE') atau hex palet ('#110D16'); kembalikan nama token. */
export function resolveToken(colorOrToken) {
  if (Object.hasOwn(PALETTE, colorOrToken)) return colorOrToken;
  const token = HEX_TO_TOKEN.get(String(colorOrToken).toUpperCase());
  if (!token) throw new Error(`warna di luar palet terkunci: ${colorOrToken}`);
  return token;
}

const alphaCache = new Map();

/**
 * Warna palet dengan transparansi, untuk fillStyle/strokeStyle/addColorStop.
 * @param {string} colorOrToken nama token atau hex palet
 * @param {number} alpha 0..1
 */
export function withAlpha(colorOrToken, alpha) {
  const token = resolveToken(colorOrToken);
  if (!(alpha >= 0 && alpha <= 1)) throw new RangeError(`alpha harus 0..1, dapat ${alpha}`);
  const a = Math.round(alpha * 1000) / 1000;
  const key = `${token}|${a}`;
  let s = alphaCache.get(key);
  if (!s) {
    const { r, g, b } = hexToRgb(PALETTE[token]);
    s = `rgba(${r}, ${g}, ${b}, ${a})`;
    alphaCache.set(key, s);
  }
  return s;
}

/** 'NIGHT_DEEP' -> '--night-deep' (nama CSS variable di blok :root style.css). */
export function cssVarName(token) {
  resolveToken(token);
  return `--${token.toLowerCase().replaceAll('_', '-')}`;
}

/** Peran warna per fighter (nilai = hex palet). */
export const FIGHTER_COLORS = Object.freeze({
  arjuna: Object.freeze({
    primary: PALETTE.ARJUNA_TEAL,
    highlight: PALETTE.ARJUNA_CYAN,
    accent: PALETTE.ARJUNA_GOLD,
    wood: PALETTE.ARJUNA_WOOD,
    hair: PALETTE.INK_OUTLINE,
    hpBar: PALETTE.ARJUNA_TEAL,
    hpBarShine: PALETTE.ARJUNA_CYAN,
    meter: PALETTE.ARJUNA_CYAN,
  }),
  rahwana: Object.freeze({
    primary: PALETTE.RAHWANA_MAROON,
    highlight: PALETTE.RAHWANA_CRIMSON,
    accent: PALETTE.BLENCONG_GOLD,
    wood: PALETTE.RAHWANA_WOOD,
    hair: PALETTE.RAHWANA_CHARCOAL,
    hpBar: PALETTE.RAHWANA_CRIMSON,
    hpBarShine: PALETTE.HIT_FLASH,
    meter: PALETTE.BLENCONG_BARA,
  }),
});
