// HUD KELIR (layer 8-9): health bar miring berbingkai batik + damage ghost, portrait chip statis,
// timer di badge gunungan, round pip, sakti meter, badge combo, banner ronde (scale slam),
// dan overlay title screen. Hanya membaca state simulasi.

import { PALETTE as P, withAlpha, FIGHTER_COLORS } from './palette.js';
import { FPS, STAGE, FIGHTERS, COMBAT_RULES } from './moves.js';
import { getPattern } from './textures.js';
import { Pen, drawPuppetHead, headCenter } from './puppetRenderer.js';

export const FONT_STACK = '"Chakra Petch", "Bahnschrift", "DIN Condensed", "Arial Narrow", "Roboto Condensed", sans-serif';
export const font = (size) => `700 ${size}px ${FONT_STACK}`;

const TAU = Math.PI * 2;
const W = STAGE.width;
const CX = STAGE.width / 2;
const SIDE_COLORS = [FIGHTER_COLORS.arjuna, FIGHTER_COLORS.rahwana];

// ------------------------------------------------------------------ helper

export function text(ctx, str, x, y, { size = 20, align = 'center', fill = P.HIT_FLASH, outline = P.INK_OUTLINE, outlineWidth = 0, spacing = 0, gold = 0 } = {}) {
  ctx.save();
  ctx.font = font(size);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  const dx = align === 'center' ? spacing / 2 : 0;
  ctx.lineJoin = 'round';
  if (outlineWidth) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = outlineWidth;
    ctx.strokeText(str, x + dx, y);
  }
  if (gold) {
    ctx.strokeStyle = P.BLENCONG_GOLD;
    ctx.lineWidth = gold;
    ctx.strokeText(str, x + dx, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(str, x + dx, y);
  ctx.restore();
}

export function textWidth(ctx, str, size, spacing = 0) {
  ctx.save();
  ctx.font = font(size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

/** Jajaran genjang miring. mirror = sisi P2. */
export function slantPath(c, x, y, w, h, slant, mirror) {
  const s = mirror ? -slant : slant;
  c.moveTo(x + s, y);
  c.lineTo(x + w + s, y);
  c.lineTo(x + w, y + h);
  c.lineTo(x, y + h);
  c.closePath();
}

/** Siluet gunungan (kayon), tinggi 76 x lebar 60 pada s = 1. */
export function gununganPath(c, cx, cy, s = 1) {
  c.moveTo(cx, cy - 40 * s);
  c.bezierCurveTo(cx + 12 * s, cy - 30 * s, cx + 30 * s, cy - 8 * s, cx + 30 * s, cy + 14 * s);
  c.quadraticCurveTo(cx + 30 * s, cy + 30 * s, cx + 22 * s, cy + 36 * s);
  c.lineTo(cx - 22 * s, cy + 36 * s);
  c.quadraticCurveTo(cx - 30 * s, cy + 30 * s, cx - 30 * s, cy + 14 * s);
  c.bezierCurveTo(cx - 30 * s, cy - 8 * s, cx - 12 * s, cy - 30 * s, cx, cy - 40 * s);
  c.closePath();
}

// ------------------------------------------------------------------ komponen HUD

function drawBand(ctx) {
  ctx.fillStyle = P.NIGHT_MID;
  ctx.fillRect(0, 0, W, 84);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = getPattern(ctx, 'batikKawung');
  ctx.fillRect(0, 0, W, 84);
  ctx.restore();
  ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.7);
  ctx.fillRect(0, 82, W, 2);
  ctx.fillStyle = P.INK_OUTLINE;
  ctx.fillRect(0, 84, W, 2);
}

export function drawPortrait(ctx, id, cx, cy, mirror) {
  const r = 30;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, TAU);
  ctx.fillStyle = getPattern(ctx, 'batikKawung');
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  const bg = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy, r);
  bg.addColorStop(0, P.KELIR_BRIGHT);
  bg.addColorStop(1, P.KELIR_WARM);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();
  const [hx, hy] = headCenter(id);
  const s = id === 'rahwana' ? 1.05 : 1.45;
  ctx.translate(cx, cy + 8);
  ctx.scale((mirror ? -1 : 1) * s, s);
  ctx.translate(-hx, -hy);
  drawPuppetHead(ctx, id);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.stroke();
}

function fillSpan(ctx, x, y, w, h, slant, mirror, ratio, color) {
  const span = w + slant;
  ctx.fillStyle = color;
  if (!mirror) ctx.fillRect(x, y, span * ratio, h);
  else ctx.fillRect(x - slant + span * (1 - ratio), y, span * ratio, h);
}

export function drawHealthBar(ctx, { x, mirror, hp, ghost, colors }) {
  const y = 14;
  const w = 320;
  const h = 24;
  const slant = 12;
  ctx.beginPath();
  slantPath(ctx, x - 6, y - 5, w + 12, h + 10, slant, mirror);
  ctx.fillStyle = getPattern(ctx, 'batikParang');
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  slantPath(ctx, x, y, w, h, slant, mirror);
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fill();
  ctx.clip();
  fillSpan(ctx, x, y, w, h, slant, mirror, ghost, P.DAMAGE_GHOST);
  fillSpan(ctx, x, y, w, h, slant, mirror, hp, colors.hpBar);
  ctx.fillStyle = withAlpha(colors.hpBarShine, 0.4);
  ctx.fillRect(x - slant, y + 3, w + slant * 2, 4);
  ctx.restore();
  ctx.beginPath();
  slantPath(ctx, x, y, w, h, slant, mirror);
  ctx.lineWidth = 2;
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.stroke();
}

export function drawMeter(ctx, { x, mirror, ratio, colors, t = 0 }) {
  const y = 46;
  const w = 200;
  const h = 8;
  const full = ratio >= 1;
  ctx.beginPath();
  slantPath(ctx, x, y, w, h, 5, mirror);
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fill();
  ctx.save();
  ctx.clip();
  fillSpan(ctx, x, y, w, h, 5, mirror, Math.max(0, Math.min(1, ratio)), full ? P.BLENCONG_GOLD : colors.meter);
  if (ratio >= 0.5) {
    // tanda batas 50% (cukup untuk Special)
    ctx.fillStyle = withAlpha('HIT_FLASH', full ? 0.35 + 0.25 * Math.sin(t * 8) : 0.25);
    ctx.fillRect(x, y, w + 5, 2);
  }
  ctx.restore();
  ctx.beginPath();
  slantPath(ctx, x, y, w, h, 5, mirror);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = full ? P.HIT_FLASH : P.INK_OUTLINE;
  ctx.stroke();
  ctx.fillStyle = P.INK_OUTLINE;
  ctx.fillRect(x + w / 2 + (mirror ? -2 : 2), y, 1.5, h);
}

export function drawPip(ctx, cx, cy, lit) {
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 4 + (q * Math.PI) / 2;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 4.5, 2.4, a, 0, TAU);
    ctx.fillStyle = lit ? P.BLENCONG_GOLD : P.NIGHT_DEEP;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = lit ? P.INK_OUTLINE : withAlpha('BLENCONG_GOLD', 0.5);
    ctx.stroke();
  }
}

export function drawTimer(ctx, seconds, { urgent = false } = {}) {
  ctx.beginPath();
  gununganPath(ctx, CX, 41, 1.02);
  ctx.fillStyle = P.INK_OUTLINE;
  ctx.fill();
  ctx.beginPath();
  gununganPath(ctx, CX, 42, 0.92);
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = getPattern(ctx, 'batikKawung');
  ctx.fillRect(CX - 40, 0, 80, 84);
  ctx.restore();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = urgent ? P.RAHWANA_CRIMSON : P.BLENCONG_GOLD;
  ctx.stroke();
  text(ctx, String(seconds).padStart(2, '0'), CX, 60, { size: 32, fill: urgent ? P.DAMAGE_GHOST : P.HIT_FLASH, outlineWidth: 6 });
}

/** Badge "n HIT!" di sisi penyerang. ageMs untuk animasi slam. */
export function drawComboBadge(ctx, side, hits, ageMs = 1000) {
  if (hits < 2) return;
  const x = side === 0 ? 112 : W - 112;
  const y = 138;
  const u = Math.min(1, ageMs / 120);
  const s = 1 + 0.6 * (1 - u) * (1 - u);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(side === 0 ? -0.06 : 0.06);
  ctx.scale(s, s);
  text(ctx, String(hits), side === 0 ? -6 : 6, 0, { size: 46, align: side === 0 ? 'right' : 'left', fill: P.BLENCONG_GOLD, outlineWidth: 9 });
  text(ctx, 'HIT!', side === 0 ? 2 : -2, -2, { size: 26, align: side === 0 ? 'left' : 'right', fill: P.HIT_FLASH, outlineWidth: 7, spacing: 2 });
  ctx.restore();
}

/** HUD penuh dari state match. opts.combo = { side, hits, ageMs } bila badge aktif. */
export function drawHud(ctx, match, { t = 0, combo = null } = {}) {
  const [a, r] = match.fighters;
  drawBand(ctx);
  drawHealthBar(ctx, { x: 92, mirror: false, hp: a.hp / a.def.maxHp, ghost: a.ghostHp / a.def.maxHp, colors: SIDE_COLORS[0] });
  drawHealthBar(ctx, { x: 548, mirror: true, hp: r.hp / r.def.maxHp, ghost: r.ghostHp / r.def.maxHp, colors: SIDE_COLORS[1] });
  drawMeter(ctx, { x: 96, mirror: false, ratio: a.meter / COMBAT_RULES.meterMax, colors: SIDE_COLORS[0], t });
  drawMeter(ctx, { x: 664, mirror: true, ratio: r.meter / COMBAT_RULES.meterMax, colors: SIDE_COLORS[1], t });
  text(ctx, a.def.shortName, 98, 75, { size: 17, align: 'left', outlineWidth: 4, spacing: 2 });
  text(ctx, r.def.shortName, 862, 75, { size: 17, align: 'right', outlineWidth: 4, spacing: 2 });
  for (let i = 0; i < COMBAT_RULES.roundsToWin; i++) {
    drawPip(ctx, 384 + i * 20, 66, match.wins[0] > i);
    drawPip(ctx, 576 - i * 20, 66, match.wins[1] > i);
  }
  drawPortrait(ctx, 'arjuna', 46, 42, false);
  drawPortrait(ctx, 'rahwana', 914, 42, true);
  const secs = Math.ceil(match.timerFrames / FPS);
  drawTimer(ctx, secs, { urgent: secs <= 10 && match.phase === 'fight' });
  if (combo) drawComboBadge(ctx, combo.side, combo.hits, combo.ageMs);
}

// ------------------------------------------------------------------ banner

/**
 * Banner ronde besar dengan scale slam: membesar 2.4x lalu menghantam ke 1x dalam 160 ms.
 * banner = { text, sub?, ageMs, tone? } (tone 'ko' = teks emas besar).
 */
export function drawBanner(ctx, banner) {
  if (!banner) return;
  const { ageMs = 0, sub } = banner;
  const u = Math.min(1, ageMs / 160);
  const slam = u < 1 ? 1 + 1.4 * (1 - u) * (1 - u) : 1 + 0.04 * Math.exp(-(ageMs - 160) / 60) * Math.sin((ageMs - 160) / 18);
  const ko = banner.tone === 'ko';
  // K.O.: teks saja, lebih tinggi, supaya boneka yang terpental tetap terlihat
  const cy = ko ? 196 : 270;
  ctx.save();
  ctx.globalAlpha = Math.min(1, ageMs / 60);
  if (!ko) {
    // pita parang di belakang teks
    ctx.fillStyle = withAlpha('INK_OUTLINE', 0.72);
    ctx.fillRect(0, cy - 58, W, 92);
    ctx.fillStyle = getPattern(ctx, 'batikParang');
    ctx.fillRect(0, cy - 64, W, 6);
    ctx.fillRect(0, cy + 34, W, 6);
  }
  ctx.translate(CX, cy);
  ctx.scale(slam, slam);
  // teks panjang (mis. "RAHWANA MENANG!") dikecilkan supaya muat 760 px
  const size = ko ? 112 : 78;
  const spacing = ko ? 8 : 6;
  const fit = Math.min(1, 760 / Math.max(1, textWidth(ctx, banner.text, size, spacing)));
  ctx.save();
  ctx.scale(fit, fit);
  if (ko) text(ctx, banner.text, 0, 30, { size, fill: P.BLENCONG_GOLD, outlineWidth: 22, gold: 0, spacing });
  else text(ctx, banner.text, 0, 22, { size, fill: P.HIT_FLASH, outlineWidth: 16, gold: 6, spacing });
  ctx.restore();
  if (sub) text(ctx, sub, 0, 58 / slam, { size: 18, fill: P.KELIR_WARM, outlineWidth: 5, spacing: 4 });
  ctx.restore();
}

// ------------------------------------------------------------------ title screen

export const MENU_ITEMS = Object.freeze([
  { id: '2p', label: '2P VERSUS' },
  { id: '1p', label: '1P VS DALANG' },
]);

/** Judul + menu + petunjuk kontrol (stage & boneka digambar pemanggil). */
export function drawTitleScreen(ctx, { menuIndex = 0, t = 0 } = {}) {
  ctx.save();
  ctx.filter = 'blur(3px)';
  text(ctx, 'KELIR', CX + 6, 234, { size: 116, fill: withAlpha('INK_OUTLINE', 0.25), spacing: 14 });
  ctx.restore();
  ctx.save();
  ctx.font = font(116);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '14px';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 16;
  ctx.strokeText('KELIR', CX + 7, 226);
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.lineWidth = 7;
  ctx.strokeText('KELIR', CX + 7, 226);
  const fill = ctx.createLinearGradient(0, 140, 0, 226);
  fill.addColorStop(0, P.NIGHT_MID);
  fill.addColorStop(1, P.INK_OUTLINE);
  ctx.fillStyle = fill;
  ctx.fillText('KELIR', CX + 7, 226);
  ctx.restore();

  const sub = 'WAYANG GOLEK DUEL';
  text(ctx, sub, CX, 264, { size: 20, fill: P.INK_OUTLINE, spacing: 6 });
  const halfW = textWidth(ctx, sub, 20, 6) / 2;
  const pen = new Pen(ctx);
  for (const dir of [-1, 1]) {
    const x0 = CX + dir * (halfW + 10);
    pen.shape((c) => {
      c.moveTo(x0, 251);
      c.lineTo(x0 + dir * 6, 257);
      c.lineTo(x0, 263);
      c.lineTo(x0 - dir * 6, 257);
      c.closePath();
    }, P.BLENCONG_BARA, 1.5);
  }

  const w = 236;
  const h = 40;
  const x = CX - w / 2;
  MENU_ITEMS.forEach((it, i) => {
    const y = 300 + i * 50;
    const selected = i === menuIndex;
    ctx.beginPath();
    slantPath(ctx, x - 6, y - 6, w + 12, h + 12, 10, false);
    ctx.fillStyle = selected ? getPattern(ctx, 'batikKawung') : withAlpha('INK_OUTLINE', 0.55);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    slantPath(ctx, x, y, w, h, 8, false);
    ctx.fillStyle = P.NIGHT_DEEP;
    ctx.fill();
    ctx.strokeStyle = selected ? P.BLENCONG_GOLD : withAlpha('BLENCONG_GOLD', 0.4);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, it.label, CX + 4, y + 28, { size: selected ? 22 : 19, fill: selected ? P.HIT_FLASH : P.KELIR_WARM, spacing: 3 });
    if (selected) {
      const bob = Math.sin(t * 4) * 2;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        gununganPath(ctx, CX + dir * (w / 2 + 26 + bob), y + 20, 0.32);
        ctx.fillStyle = P.BLENCONG_GOLD;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = P.INK_OUTLINE;
        ctx.stroke();
      }
    }
  });
  text(ctx, 'W / S  PILIH     F  MULAI     M  SUARA', CX, 420, { size: 13, fill: withAlpha('INK_OUTLINE', 0.8), spacing: 2 });
}

/** Papan nama fighter di depan gebog. */
export function drawNameplates(ctx, xs) {
  const defs = [FIGHTERS.arjuna, FIGHTERS.rahwana];
  const accents = [P.ARJUNA_CYAN, P.RAHWANA_CRIMSON];
  defs.forEach((f, i) => {
    text(ctx, f.name.toUpperCase(), xs[i], 475, { size: 19, fill: P.HIT_FLASH, outlineWidth: 5, spacing: 2 });
    text(ctx, f.epithet.toUpperCase(), xs[i], 493, { size: 12, fill: accents[i], outlineWidth: 4, spacing: 3 });
  });
}
