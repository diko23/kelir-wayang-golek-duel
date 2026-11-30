// Stage 1 KELIR: Pendopo Blencong. (Stage 2 Alun-Alun = v2, tidak ada di v1.)
// Layer (design §5): 1 drawBackground, 2 drawKelir (cahaya blencong), 4 drawProps
// (gamelan, gong, lampu blencong), 7 drawGebog (foreground). Layer 3 (bayangan) di puppetRenderer.
// Semua fungsi murni terhadap waktu t (detik): frame yang sama untuk t yang sama.

import { PALETTE as P, withAlpha } from './palette.js';
import { STAGE } from './moves.js';
import { getPattern } from './textures.js';

const TAU = Math.PI * 2;
const { width: W, height: H, kelir: K } = STAGE;
const LAMP_PIVOT = { x: STAGE.blencong.x, y: 84 };
const SWING_PERIOD_S = 4.6;

/** Posisi api blencong yang berayun pelan + kedip nyala (deterministik terhadap t). */
export function blencongPos(t = 0) {
  const offset = 9 * Math.sin((TAU * t) / SWING_PERIOD_S);
  return {
    x: LAMP_PIVOT.x + offset,
    y: 100,
    angle: offset / 160,
    flicker: 1 + 0.035 * Math.sin(t * 13.1) + 0.02 * Math.sin(t * 29.7 + 1.3),
  };
}

function shape(ctx, build, fill, line = 2) {
  ctx.beginPath();
  build(ctx);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = line;
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ layer 1

/** Malam di luar kelir + saka (tiang) pendopo kiri-kanan. */
export function drawBackground(ctx) {
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fillRect(0, 0, W, H);
  for (const x of [8, 926]) {
    ctx.fillStyle = P.NIGHT_MID;
    ctx.fillRect(x, 84, 26, 416);
    ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.35);
    ctx.fillRect(x, 96, 26, 3);
    ctx.fillRect(x, 104, 26, 1);
    ctx.fillRect(x, 470, 26, 2);
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 84, 26, 416);
  }
}

// ------------------------------------------------------------------ layer 2

/** Layar kelir yang disinari blencong: gradient hangat, tenun, vignette, plisir parang. */
export function drawKelir(ctx, t = 0) {
  const lamp = blencongPos(t);
  const { x, y, w, h } = K;
  const light = ctx.createRadialGradient(lamp.x, 118, 10, lamp.x, 200, 620 * lamp.flicker);
  light.addColorStop(0, P.HIT_FLASH);
  light.addColorStop(0.18, P.KELIR_BRIGHT);
  light.addColorStop(0.62, P.KELIR_WARM);
  light.addColorStop(1, P.BLENCONG_BARA);
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = getPattern(ctx, 'kelirCloth');
  ctx.fillRect(x, y, w, h);
  const vignette = ctx.createRadialGradient(lamp.x, 250, 260, lamp.x, 250, 640);
  vignette.addColorStop(0, withAlpha('NIGHT_DEEP', 0));
  vignette.addColorStop(1, withAlpha('NIGHT_DEEP', 0.6));
  ctx.fillStyle = vignette;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = getPattern(ctx, 'batikParang');
  ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = P.BLENCONG_GOLD;
  ctx.fillRect(x, y + 14, w, 2);
  ctx.fillStyle = P.INK_OUTLINE;
  ctx.fillRect(x, y + 16, w, 1);
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
}

// ------------------------------------------------------------------ layer 4

function drawGamelan(ctx) {
  ctx.fillStyle = P.NIGHT_MID;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 2;
  // kendang
  ctx.beginPath();
  ctx.ellipse(66, 420, 22, 18, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(46, 432, 40, 8);
  // saron
  ctx.beginPath();
  ctx.moveTo(94, 440);
  ctx.lineTo(100, 418);
  ctx.lineTo(176, 418);
  ctx.lineTo(182, 440);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(102 + i * 12.5, 408, 10, 9);
    ctx.strokeRect(102 + i * 12.5, 408, 10, 9);
  }
  // gong di gayor
  const gx = 870;
  ctx.fillRect(gx - 40, 344, 6, 96);
  ctx.fillRect(gx + 34, 344, 6, 96);
  ctx.beginPath();
  ctx.moveTo(gx - 48, 348);
  ctx.quadraticCurveTo(gx, 336, gx + 48, 348);
  ctx.lineTo(gx + 48, 340);
  ctx.quadraticCurveTo(gx, 328, gx - 48, 340);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, 346);
  ctx.lineTo(gx, 360);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, 390, 29, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, 390, 8, 0, TAU);
  ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.28);
  ctx.fill();
  ctx.stroke();
}

/** Lampu blencong bersayap dari kuningan + api, ikut berayun. */
function drawBlencong(ctx, t) {
  const lamp = blencongPos(t);
  const halo = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 110 * lamp.flicker);
  halo.addColorStop(0, withAlpha('BLENCONG_GOLD', 0.75));
  halo.addColorStop(0.35, withAlpha('BLENCONG_BARA', 0.22));
  halo.addColorStop(1, withAlpha('BLENCONG_BARA', 0));
  ctx.fillStyle = halo;
  ctx.fillRect(lamp.x - 120, lamp.y - 120, 240, 240);

  ctx.save();
  ctx.translate(LAMP_PIVOT.x, LAMP_PIVOT.y);
  ctx.rotate(-lamp.angle);
  ctx.translate(-LAMP_PIVOT.x, -LAMP_PIVOT.y);
  const fx = LAMP_PIVOT.x;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, 84);
  ctx.lineTo(fx, 108);
  ctx.stroke();
  for (const dir of [-1, 1]) {
    shape(ctx, (c) => {
      c.moveTo(fx + dir * 22, 114);
      c.quadraticCurveTo(fx + dir * 40, 108, fx + dir * 44, 96);
      c.quadraticCurveTo(fx + dir * 30, 104, fx + dir * 14, 108);
      c.closePath();
    }, P.BLENCONG_BARA);
  }
  shape(ctx, (c) => c.ellipse(fx, 114, 22, 8, 0, 0, TAU), P.BLENCONG_GOLD);
  shape(ctx, (c) => c.ellipse(fx, 117, 18, 4, 0, 0, Math.PI), withAlpha('INK_OUTLINE', 0.35), 0);
  const tall = 22 * lamp.flicker;
  shape(ctx, (c) => {
    c.moveTo(fx, 106 - tall);
    c.quadraticCurveTo(fx + 9, 98, fx + 5, 106);
    c.quadraticCurveTo(fx, 110, fx - 5, 106);
    c.quadraticCurveTo(fx - 9, 98, fx, 106 - tall);
    c.closePath();
  }, P.BLENCONG_GOLD, 1.5);
  shape(ctx, (c) => c.ellipse(fx, 101, 2.5, 5, 0, 0, TAU), P.HIT_FLASH, 0);
  ctx.restore();
}

/** Layer 4: properti panggung di depan bayangan, di belakang boneka. */
export function drawProps(ctx, t = 0, { lamp = true } = {}) {
  drawGamelan(ctx);
  if (lamp) drawBlencong(ctx, t);
}

/** Lampu saja (untuk title screen yang menaruh lampu di atas judul). */
export function drawLamp(ctx, t = 0) {
  drawBlencong(ctx, t);
}

// ------------------------------------------------------------------ layer 7

/** Gebog (batang pisang) foreground: garis pijak, menutup pangkal cempurit & tuding. */
export function drawGebog(ctx) {
  const { y, h } = STAGE.gebog;
  ctx.fillStyle = getPattern(ctx, 'gebogBark');
  ctx.fillRect(0, y, W, h);
  const shade = ctx.createLinearGradient(0, y, 0, y + h);
  shade.addColorStop(0, withAlpha('GEBOG_LIGHT', 0.35));
  shade.addColorStop(0.25, withAlpha('GEBOG_LIGHT', 0));
  shade.addColorStop(1, withAlpha('GEBOG_DARK', 0.75));
  ctx.fillStyle = shade;
  ctx.fillRect(0, y, W, h);
  ctx.fillStyle = P.GEBOG_LIGHT;
  ctx.fillRect(0, y, W, 3);
  ctx.fillStyle = P.INK_OUTLINE;
  ctx.fillRect(0, y + h, W, 2);
  ctx.fillStyle = P.NIGHT_MID;
  ctx.fillRect(0, y + h + 2, W, 2);
  // lis depan panggung bermotif kawung samar (bingkai bawah layar)
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = getPattern(ctx, 'batikKawung');
  ctx.fillRect(0, y + h + 4, W, H - (y + h + 4));
  ctx.restore();
  ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.45);
  ctx.fillRect(0, y + h + 6, W, 1);
}
