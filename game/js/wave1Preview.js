// SEMENTARA: kartu pratinjau checkpoint Wave 1 (tasks.md 1.8).
// Menunjukkan layout title screen, palet, tekstur, HUD band, dan kedua boneka sebagai
// SILUET PLACEHOLDER (bukan artikulasi 11 komponen; itu puppetRenderer.js di Wave 2).
// File ini wajib dihapus saat main.js Wave 3 dibuat.

import { PALETTE as P, PALETTE_TOKENS, withAlpha, FIGHTER_COLORS } from './palette.js';
import { STAGE, FIGHTERS } from './moves.js';
import { getPattern } from './textures.js';

export const FONT_FAMILY = '"Chakra Petch", "Bahnschrift", "DIN Condensed", "Arial Narrow", "Roboto Condensed", sans-serif';
const font = (size) => `700 ${size}px ${FONT_FAMILY}`;
const TAU = Math.PI * 2;
const { width: W, height: H, groundY: GROUND, kelir: K, blencong: LAMP } = STAGE;

// ------------------------------------------------------------------ helper gambar

const poly = (pts) => (c) => {
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
};

/** Pena boneka: mode normal (warna + outline tinta) atau mode bayangan (satu warna, tanpa outline). */
class Pen {
  constructor(ctx, shadow = false) {
    this.ctx = ctx;
    this.shadow = shadow;
  }

  style(s) {
    if (this.shadow) return P.INK_OUTLINE;
    return s.startsWith('tex:') ? getPattern(this.ctx, s.slice(4)) : s;
  }

  shape(build, fill, line = 2.5) {
    const c = this.ctx;
    c.beginPath();
    build(c);
    c.fillStyle = this.style(fill);
    c.fill();
    if (!this.shadow && line > 0) {
      c.lineJoin = 'round';
      c.lineWidth = line;
      c.strokeStyle = P.INK_OUTLINE;
      c.stroke();
    }
  }

  limb(pts, width, fill) {
    const c = this.ctx;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (!this.shadow) {
      c.strokeStyle = P.INK_OUTLINE;
      c.lineWidth = width + 5;
      c.stroke();
    }
    c.strokeStyle = this.style(fill);
    c.lineWidth = width;
    c.stroke();
  }

  /** Garis detail (mata, lipatan). Tidak ikut di bayangan. */
  detail(pts, width, color) {
    if (this.shadow) return;
    const c = this.ctx;
    c.lineCap = 'round';
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }

  dot(x, y, r, fill, line = 1.5) {
    this.shape((c) => c.arc(x, y, r, 0, TAU), fill, line);
  }
}

function text(ctx, str, x, y, { size = 20, align = 'center', fill = P.HIT_FLASH, outline = P.INK_OUTLINE, outlineWidth = 0, spacing = 0 } = {}) {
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
  ctx.fillStyle = fill;
  ctx.fillText(str, x + dx, y);
  ctx.restore();
}

/** Jajaran genjang miring untuk bar HUD. mirror = true untuk sisi P2. */
function slantPath(c, x, y, w, h, slant, mirror) {
  if (!mirror) {
    c.moveTo(x + slant, y);
    c.lineTo(x + w + slant, y);
    c.lineTo(x + w, y + h);
    c.lineTo(x, y + h);
  } else {
    c.moveTo(x - slant, y);
    c.lineTo(x + w - slant, y);
    c.lineTo(x + w, y + h);
    c.lineTo(x, y + h);
  }
  c.closePath();
}

/** Siluet gunungan (kayon), tinggi 76 x lebar 60 pada s = 1, titik (0,0) di tengah. */
function gununganPath(c, cx, cy, s = 1) {
  c.moveTo(cx, cy - 40 * s);
  c.bezierCurveTo(cx + 12 * s, cy - 30 * s, cx + 30 * s, cy - 8 * s, cx + 30 * s, cy + 14 * s);
  c.quadraticCurveTo(cx + 30 * s, cy + 30 * s, cx + 22 * s, cy + 36 * s);
  c.lineTo(cx - 22 * s, cy + 36 * s);
  c.quadraticCurveTo(cx - 30 * s, cy + 30 * s, cx - 30 * s, cy + 14 * s);
  c.bezierCurveTo(cx - 30 * s, cy - 8 * s, cx - 12 * s, cy - 30 * s, cx, cy - 40 * s);
  c.closePath();
}

// ------------------------------------------------------------------ boneka placeholder
// Koordinat lokal: origin = titik cempurit masuk gebog, menghadap kanan, y ke bawah.

const AJ = FIGHTER_COLORS.arjuna;
const RW = FIGHTER_COLORS.rahwana;

function arjunaHead(pen) {
  // gelung supit urang (sanggul melengkung ke belakang)
  pen.shape((c) => {
    c.moveTo(-4, -186);
    c.bezierCurveTo(-18, -210, -40, -200, -30, -180);
    c.quadraticCurveTo(-26, -170, -10, -166);
    c.closePath();
  }, AJ.hair);
  pen.detail([[-6, -190], [-20, -201], [-31, -190]], 2.5, AJ.accent);
  // kepala profil halus, hidung runcing
  pen.shape((c) => {
    c.moveTo(-9, -163);
    c.quadraticCurveTo(-13, -184, 2, -189);
    c.quadraticCurveTo(12, -188, 13, -181);
    c.lineTo(20, -170);
    c.lineTo(14, -167);
    c.lineTo(14, -163);
    c.quadraticCurveTo(10, -157, 2, -156);
    c.closePath();
  }, 'tex:woodArjuna');
  pen.detail([[5, -175], [12, -173.5]], 1.6, P.INK_OUTLINE); // mata liyepan
  pen.limb([[-7, -183], [12, -185]], 2.5, AJ.accent); // jamang (diadem)
  pen.shape(poly([[-3, -176], [-9, -168], [-2, -164]]), AJ.accent, 1.5); // sumping
}

function drawArjuna(pen) {
  const wood = 'tex:woodArjuna';
  // lengan & tuding belakang
  pen.limb([[-14, -100], [-30, 30]], 2.5, AJ.wood);
  pen.limb([[-12, -148], [-25, -124], [-14, -100]], 6, wood);
  // ujung selendang berkibar ke belakang
  pen.shape((c) => {
    c.moveTo(-8, -140);
    c.bezierCurveTo(-34, -132, -56, -118, -66, -72);
    c.lineTo(-52, -80);
    c.lineTo(-48, -66);
    c.bezierCurveTo(-40, -98, -26, -116, -6, -124);
    c.closePath();
  }, AJ.highlight);
  // cempurit
  pen.limb([[0, -64], [0, 30]], 6, AJ.wood);
  // kain dodot + pinggiran emas
  pen.shape((c) => {
    c.moveTo(-17, -104);
    c.lineTo(17, -104);
    c.quadraticCurveTo(26, -82, 32, -58);
    c.lineTo(-30, -58);
    c.quadraticCurveTo(-24, -82, -17, -104);
    c.closePath();
  }, AJ.primary);
  pen.shape(poly([[-29, -66], [31, -66], [32, -58], [-30, -58]]), AJ.accent, 2);
  pen.detail([[6, -100], [10, -66]], 1.4, P.INK_OUTLINE);
  pen.detail([[12, -100], [18, -66]], 1.4, P.INK_OUTLINE);
  // badan kayu, sabuk, selendang menyilang, kalung
  pen.shape((c) => {
    c.moveTo(-16, -106);
    c.lineTo(16, -106);
    c.lineTo(20, -146);
    c.quadraticCurveTo(0, -154, -19, -146);
    c.closePath();
  }, wood);
  pen.shape(poly([[-18, -110], [18, -110], [18, -102], [-18, -102]]), AJ.accent, 2);
  pen.shape(poly([[11, -149], [20, -143], [-12, -104], [-19, -111]]), AJ.highlight, 2);
  pen.limb([[-10, -145], [0, -138], [10, -145]], 2.5, AJ.accent);
  // leher + kepala
  pen.limb([[2, -148], [4, -160]], 7, wood);
  arjunaHead(pen);
  // lengan depan memegang tuding
  pen.limb([[16, -144], [34, -124], [54, -138]], 6, wood);
  pen.dot(54, -138, 4.5, wood);
  pen.dot(47, -133, 2.5, AJ.accent, 1);
  pen.limb([[54, -138], [66, 30]], 2.5, AJ.wood);
}

function rahwanaHead(pen) {
  // tanduk (gelap, kebaca sebagai siluet di depan kelir)
  pen.shape((c) => {
    c.moveTo(10, -220);
    c.quadraticCurveTo(28, -230, 34, -252);
    c.quadraticCurveTo(20, -238, 14, -210);
    c.closePath();
  }, RW.hair);
  pen.shape((c) => {
    c.moveTo(-8, -222);
    c.quadraticCurveTo(-26, -232, -32, -254);
    c.quadraticCurveTo(-30, -232, -14, -210);
    c.closePath();
  }, RW.hair);
  // makutha (mahkota) emas + permata
  pen.shape(poly([[-15, -196], [17, -200], [14, -224], [2, -238], [-12, -224]]), RW.accent);
  pen.dot(2, -214, 4, RW.highlight);
  pen.detail([[-13, -204], [16, -207]], 2, P.RAHWANA_MAROON);
  // kepala besar profil garang
  pen.shape((c) => {
    c.moveTo(-14, -176);
    c.quadraticCurveTo(-18, -198, 0, -202);
    c.lineTo(16, -200);
    c.lineTo(24, -192);
    c.quadraticCurveTo(31, -186, 27, -178);
    c.lineTo(27, -172);
    c.lineTo(20, -169);
    c.quadraticCurveTo(22, -162, 16, -158);
    c.lineTo(2, -158);
    c.closePath();
  }, 'tex:woodRahwana');
  // brewok, kumis, alis
  pen.shape(poly([[-6, -178], [4, -166], [18, -160], [12, -154], [-6, -156]]), RW.hair, 1.5);
  pen.shape(poly([[14, -180], [31, -178], [26, -173], [16, -175]]), RW.hair, 1.5);
  pen.limb([[6, -195], [22, -196]], 3, RW.hair);
  // mata melotot + taring
  pen.dot(15, -189, 4.6, P.HIT_FLASH);
  pen.dot(16.5, -189, 2, P.INK_OUTLINE, 0);
  pen.shape(poly([[21, -171], [26, -171], [24, -164]]), P.HIT_FLASH, 1.2);
}

function drawRahwana(pen) {
  const wood = 'tex:woodRahwana';
  // rambut gimbal menjuntai ke punggung
  pen.shape((c) => {
    c.moveTo(-8, -202);
    c.bezierCurveTo(-48, -204, -66, -160, -62, -112);
    c.lineTo(-50, -122);
    c.lineTo(-48, -100);
    c.lineTo(-36, -116);
    c.lineTo(-30, -96);
    c.lineTo(-18, -130);
    c.closePath();
  }, RW.hair);
  // jubah gelap di belakang badan
  pen.shape(poly([[-42, -158], [-64, -54], [60, -54], [42, -158]]), RW.hair);
  // lengan & tuding belakang
  pen.limb([[-36, -92], [-56, 30]], 3, RW.wood);
  pen.limb([[-30, -150], [-48, -118], [-36, -92]], 11, wood);
  pen.dot(-36, -92, 7, wood);
  // cempurit
  pen.limb([[0, -64], [0, 30]], 8, RW.wood);
  // dodot marun + pinggiran crimson + panel emas
  pen.shape(poly([[-28, -110], [28, -110], [44, -56], [-44, -56]]), RW.primary);
  pen.shape(poly([[-41, -66], [41, -66], [44, -56], [-44, -56]]), RW.highlight, 2);
  pen.shape(poly([[-5, -108], [7, -108], [9, -66], [-7, -66]]), RW.accent, 2);
  // badan kayu lebar, rompi, sabuk
  pen.shape((c) => {
    c.moveTo(-28, -112);
    c.lineTo(28, -112);
    c.lineTo(38, -156);
    c.quadraticCurveTo(0, -168, -38, -156);
    c.closePath();
  }, wood);
  pen.shape(poly([[-38, -156], [-16, -162], [-9, -112], [-28, -112]]), RW.primary, 2);
  pen.shape(poly([[38, -156], [16, -162], [9, -112], [28, -112]]), RW.primary, 2);
  pen.shape(poly([[-31, -118], [31, -118], [31, -108], [-31, -108]]), RW.accent, 2);
  pen.limb([[-16, -158], [0, -148], [16, -158]], 3, RW.accent);
  // bahu besar berornamen
  pen.shape((c) => c.ellipse(-34, -152, 15, 10, -0.2, 0, TAU), RW.accent);
  pen.shape((c) => c.ellipse(36, -152, 15, 10, 0.2, 0, TAU), RW.accent);
  pen.dot(36, -152, 3.5, RW.highlight, 1);
  // leher + kepala
  pen.limb([[2, -160], [4, -172]], 12, wood);
  rahwanaHead(pen);
  // lengan depan kekar + kepalan
  pen.limb([[34, -150], [54, -124], [70, -136]], 12, wood);
  pen.dot(71, -136, 8, wood);
  pen.dot(60, -130, 3, RW.accent, 1);
  pen.limb([[71, -136], [86, 30]], 3, RW.wood);
}

const PUPPETS = {
  arjuna: { draw: drawArjuna, head: arjunaHead, headCenter: [0, -176] },
  rahwana: { draw: drawRahwana, head: rahwanaHead, headCenter: [4, -194] },
};

function placePuppet(ctx, id, x, facing, scale, shadow = false) {
  ctx.save();
  ctx.translate(x, GROUND);
  ctx.scale(facing * scale, scale);
  PUPPETS[id].draw(new Pen(ctx, shadow));
  ctx.restore();
}

// ------------------------------------------------------------------ layer stage

function drawBackdrop(ctx) {
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fillRect(0, 0, W, H);
  // saka (tiang) pendopo di kiri-kanan kelir
  for (const x of [8, 926]) {
    ctx.fillStyle = P.NIGHT_MID;
    ctx.fillRect(x, 84, 26, 416);
    ctx.fillStyle = withAlpha('BLENCONG_GOLD', 0.35);
    ctx.fillRect(x, 96, 26, 3);
    ctx.fillRect(x, 104, 26, 1);
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 84, 26, 416);
  }
}

function drawKelir(ctx) {
  const { x, y, w, h } = K;
  const light = ctx.createRadialGradient(LAMP.x, 118, 10, LAMP.x, 200, 620);
  light.addColorStop(0, P.HIT_FLASH);
  light.addColorStop(0.18, P.KELIR_BRIGHT);
  light.addColorStop(0.62, P.KELIR_WARM);
  light.addColorStop(1, P.BLENCONG_BARA);
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = getPattern(ctx, 'kelirCloth');
  ctx.fillRect(x, y, w, h);
  const vignette = ctx.createRadialGradient(LAMP.x, 250, 260, LAMP.x, 250, 640);
  vignette.addColorStop(0, withAlpha('NIGHT_DEEP', 0));
  vignette.addColorStop(1, withAlpha('NIGHT_DEEP', 0.6));
  ctx.fillStyle = vignette;
  ctx.fillRect(x, y, w, h);
  // plisir atas bermotif parang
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

function drawGamelan(ctx) {
  ctx.fillStyle = P.NIGHT_MID;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 2;
  // kendang (gendang tong) di kiri
  ctx.beginPath();
  ctx.ellipse(66, 420, 22, 18, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(46, 432, 40, 8);
  // saron: bilah di atas rancakan
  ctx.beginPath();
  ctx.moveTo(94, 440);
  ctx.lineTo(100, 418);
  ctx.lineTo(176, 418);
  ctx.lineTo(182, 440);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = P.NIGHT_MID;
    ctx.fillRect(102 + i * 12.5, 408, 10, 9);
    ctx.strokeRect(102 + i * 12.5, 408, 10, 9);
  }
  // gong di gayor (rangka) kanan
  const gx = 870;
  ctx.fillStyle = P.NIGHT_MID;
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

function drawBlencong(ctx) {
  const fx = LAMP.x;
  const fy = 100;
  const halo = ctx.createRadialGradient(fx, fy, 2, fx, fy, 110);
  halo.addColorStop(0, withAlpha('BLENCONG_GOLD', 0.75));
  halo.addColorStop(0.35, withAlpha('BLENCONG_BARA', 0.22));
  halo.addColorStop(1, withAlpha('BLENCONG_BARA', 0));
  ctx.fillStyle = halo;
  ctx.fillRect(fx - 110, fy - 110, 220, 220);
  // rantai
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, 84);
  ctx.lineTo(fx, 108);
  ctx.stroke();
  // badan lampu bersayap (garuda) dari kuningan
  const pen = new Pen(ctx);
  pen.shape((c) => {
    c.moveTo(fx - 22, 114);
    c.quadraticCurveTo(fx - 40, 108, fx - 44, 96);
    c.quadraticCurveTo(fx - 30, 104, fx - 14, 108);
    c.closePath();
  }, P.BLENCONG_BARA, 2);
  pen.shape((c) => {
    c.moveTo(fx + 22, 114);
    c.quadraticCurveTo(fx + 40, 108, fx + 44, 96);
    c.quadraticCurveTo(fx + 30, 104, fx + 14, 108);
    c.closePath();
  }, P.BLENCONG_BARA, 2);
  pen.shape((c) => c.ellipse(fx, 114, 22, 8, 0, 0, TAU), P.BLENCONG_GOLD, 2);
  pen.shape((c) => c.ellipse(fx, 117, 18, 4, 0, 0, Math.PI), withAlpha('INK_OUTLINE', 0.35), 0);
  // api
  pen.shape((c) => {
    c.moveTo(fx, 84);
    c.quadraticCurveTo(fx + 9, 98, fx + 5, 106);
    c.quadraticCurveTo(fx, 110, fx - 5, 106);
    c.quadraticCurveTo(fx - 9, 98, fx, 84);
    c.closePath();
  }, P.BLENCONG_GOLD, 1.5);
  pen.shape((c) => c.ellipse(fx, 101, 2.5, 5, 0, 0, TAU), P.HIT_FLASH, 0);
}

function drawGebog(ctx) {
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
}

function drawTitle(ctx) {
  ctx.save();
  ctx.filter = 'blur(3px)';
  text(ctx, 'KELIR', LAMP.x + 6, 234, { size: 116, fill: withAlpha('INK_OUTLINE', 0.25), spacing: 14 });
  ctx.restore();
  ctx.save();
  ctx.font = font(116);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '14px';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const tx = LAMP.x + 7;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 16;
  ctx.strokeText('KELIR', tx, 226);
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.lineWidth = 7;
  ctx.strokeText('KELIR', tx, 226);
  const fill = ctx.createLinearGradient(0, 140, 0, 226);
  fill.addColorStop(0, P.NIGHT_MID);
  fill.addColorStop(1, P.INK_OUTLINE);
  ctx.fillStyle = fill;
  ctx.fillText('KELIR', tx, 226);
  ctx.restore();

  // subjudul diapit ornamen belah ketupat (diukur dari lebar teks supaya tidak menabrak)
  const sub = 'WAYANG GOLEK DUEL';
  const subSpacing = 6;
  text(ctx, sub, LAMP.x, 264, { size: 20, fill: P.INK_OUTLINE, spacing: subSpacing });
  ctx.save();
  ctx.font = font(20);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${subSpacing}px`;
  const halfW = ctx.measureText(sub).width / 2;
  ctx.restore();
  const pen = new Pen(ctx);
  for (const dir of [-1, 1]) {
    const x0 = LAMP.x + dir * (halfW + 10);
    pen.shape(poly([[x0, 251], [x0 + dir * 6, 257], [x0, 263], [x0 - dir * 6, 257]]), P.BLENCONG_BARA, 1.5);
  }
}

function drawMenu(ctx) {
  const items = [
    { label: '2P VERSUS', y: 300, selected: true },
    { label: '1P VS DALANG', y: 350, selected: false },
  ];
  const w = 236;
  const h = 40;
  const x = LAMP.x - w / 2;
  for (const it of items) {
    ctx.beginPath();
    slantPath(ctx, x - 6, it.y - 6, w + 12, h + 12, 10, false);
    ctx.fillStyle = it.selected ? getPattern(ctx, 'batikKawung') : withAlpha('INK_OUTLINE', 0.55);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    slantPath(ctx, x, it.y, w, h, 8, false);
    ctx.fillStyle = P.NIGHT_DEEP;
    ctx.fill();
    ctx.strokeStyle = it.selected ? P.BLENCONG_GOLD : withAlpha('BLENCONG_GOLD', 0.4);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, it.label, LAMP.x + 4, it.y + 28, {
      size: it.selected ? 22 : 19,
      fill: it.selected ? P.HIT_FLASH : P.KELIR_WARM,
      spacing: 3,
    });
    if (it.selected) {
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        gununganPath(ctx, LAMP.x + dir * (w / 2 + 26), it.y + 20, 0.32);
        ctx.fillStyle = P.BLENCONG_GOLD;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = P.INK_OUTLINE;
        ctx.stroke();
      }
    }
  }
  text(ctx, 'W / S  PILIH     F  MULAI     M  SUARA', LAMP.x, 420, { size: 13, fill: withAlpha('INK_OUTLINE', 0.8), spacing: 2 });
}

function drawNameplates(ctx, positions) {
  const plates = [
    { f: FIGHTERS.arjuna, x: positions.arjuna, color: P.ARJUNA_CYAN },
    { f: FIGHTERS.rahwana, x: positions.rahwana, color: P.RAHWANA_CRIMSON },
  ];
  for (const { f, x, color } of plates) {
    text(ctx, f.name.toUpperCase(), x, 475, { size: 19, fill: P.HIT_FLASH, outlineWidth: 5, spacing: 2 });
    text(ctx, f.epithet.toUpperCase(), x, 493, { size: 12, fill: color, outlineWidth: 4, spacing: 3 });
  }
}

// ------------------------------------------------------------------ HUD band (pratinjau)

function drawHudBand(ctx) {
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

function drawPortrait(ctx, id, cx, cy, mirror) {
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
  const { head, headCenter } = PUPPETS[id];
  const s = id === 'rahwana' ? 1.05 : 1.45;
  ctx.translate(cx, cy + 8);
  ctx.scale((mirror ? -1 : 1) * s, s);
  ctx.translate(-headCenter[0], -headCenter[1]);
  head(new Pen(ctx));
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.stroke();
}

function drawHealthBar(ctx, { x, mirror, hp, ghost, colors }) {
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
  const span = w + slant;
  const fillSpan = (ratio, color) => {
    ctx.fillStyle = color;
    if (!mirror) ctx.fillRect(x, y, span * ratio, h);
    else ctx.fillRect(x - slant + span * (1 - ratio), y, span * ratio, h);
  };
  fillSpan(ghost, P.DAMAGE_GHOST);
  fillSpan(hp, colors.hpBar);
  ctx.fillStyle = withAlpha(colors.hpBarShine, 0.4);
  ctx.fillRect(x - slant, y + 3, span + slant, 4);
  ctx.restore();

  ctx.beginPath();
  slantPath(ctx, x, y, w, h, slant, mirror);
  ctx.lineWidth = 2;
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.stroke();
}

function drawMeter(ctx, { x, mirror, ratio, colors }) {
  const y = 46;
  const w = 200;
  const h = 8;
  ctx.beginPath();
  slantPath(ctx, x, y, w, h, 5, mirror);
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const full = ratio >= 1;
  ctx.fillStyle = full ? P.BLENCONG_GOLD : colors.meter;
  const span = w + 5;
  if (!mirror) ctx.fillRect(x, y, span * ratio, h);
  else ctx.fillRect(x - 5 + span * (1 - ratio), y, span * ratio, h);
  ctx.restore();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = full ? P.HIT_FLASH : P.INK_OUTLINE;
  ctx.stroke();
}

function drawPip(ctx, cx, cy, lit) {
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

function drawTimer(ctx) {
  ctx.beginPath();
  gununganPath(ctx, LAMP.x, 41, 1.02);
  ctx.fillStyle = P.INK_OUTLINE;
  ctx.fill();
  ctx.beginPath();
  gununganPath(ctx, LAMP.x, 42, 0.92);
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = getPattern(ctx, 'batikKawung');
  ctx.fillRect(LAMP.x - 40, 0, 80, 84);
  ctx.restore();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = P.BLENCONG_GOLD;
  ctx.stroke();
  text(ctx, '99', LAMP.x, 60, { size: 32, fill: P.HIT_FLASH, outlineWidth: 6 });
}

function drawHud(ctx) {
  drawHudBand(ctx);
  // Nilai contoh untuk pratinjau: P1 penuh, P2 kena hit (ghost terlihat), meter P2 penuh.
  const a = FIGHTERS.arjuna;
  const r = FIGHTERS.rahwana;
  drawHealthBar(ctx, { x: 92, mirror: false, hp: 1, ghost: 1, colors: AJ });
  drawHealthBar(ctx, { x: 548, mirror: true, hp: 82 / r.maxHp, ghost: 98 / r.maxHp, colors: RW });
  drawMeter(ctx, { x: 96, mirror: false, ratio: 0.64, colors: AJ });
  drawMeter(ctx, { x: 664, mirror: true, ratio: 1, colors: RW });
  text(ctx, a.shortName, 98, 75, { size: 17, align: 'left', outlineWidth: 4, spacing: 2 });
  text(ctx, r.shortName, 862, 75, { size: 17, align: 'right', outlineWidth: 4, spacing: 2 });
  drawPip(ctx, 384, 66, true);
  drawPip(ctx, 404, 66, false);
  drawPip(ctx, 556, 66, false);
  drawPip(ctx, 576, 66, false);
  drawPortrait(ctx, 'arjuna', 46, 42, false);
  drawPortrait(ctx, 'rahwana', 914, 42, true);
  drawTimer(ctx);
}

// ------------------------------------------------------------------ lantai: legenda pratinjau

function drawFloorLegend(ctx) {
  PALETTE_TOKENS.forEach((t, i) => {
    const x = 14 + i * 17;
    ctx.fillStyle = P[t];
    ctx.fillRect(x, 516, 14, 12);
    ctx.lineWidth = 1;
    ctx.strokeStyle = withAlpha('KELIR_WARM', 0.5);
    ctx.strokeRect(x + 0.5, 516.5, 13, 11);
  });
  text(ctx, 'PRATINJAU WAVE 1  ·  BONEKA = SILUET PLACEHOLDER', 946, 527, { size: 11, align: 'right', fill: withAlpha('KELIR_WARM', 0.7), spacing: 1.5 });
}

// ------------------------------------------------------------------ bayangan di kelir

let shadowLayer = null;

function makeLayer() {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(W, H);
  const c = globalThis.document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

/** Bayangan boneka jatuh di kelir, menjauh dari blencong; dipotong di batas kelir. */
function drawCastShadows(ctx, puppets) {
  shadowLayer ??= makeLayer();
  const s = shadowLayer.getContext('2d');
  s.clearRect(0, 0, W, H);
  for (const p of puppets) {
    const dx = (p.x - LAMP.x) * 0.12;
    placePuppet(s, p.id, p.x + dx, p.facing, p.scale * 1.05, true);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(K.x, K.y, K.w, K.h);
  ctx.clip();
  ctx.globalAlpha = 0.24;
  ctx.filter = 'blur(5px)';
  ctx.drawImage(shadowLayer, 0, -8);
  ctx.restore();
}

// ------------------------------------------------------------------ entry

/** Render satu frame statis kartu pratinjau Wave 1. */
export function renderWave1Preview(ctx) {
  const puppets = [
    { id: 'arjuna', x: 236, facing: 1, scale: 1.12 },
    { id: 'rahwana', x: 738, facing: -1, scale: 1.12 },
  ];
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  drawBackdrop(ctx);
  drawKelir(ctx);
  drawCastShadows(ctx, puppets);
  drawGamelan(ctx);
  drawTitle(ctx);
  drawMenu(ctx);
  for (const p of puppets) placePuppet(ctx, p.id, p.x, p.facing, p.scale);
  drawGebog(ctx);
  drawNameplates(ctx, { arjuna: puppets[0].x, rahwana: puppets[1].x });
  drawBlencong(ctx);
  drawHud(ctx);
  drawFloorLegend(ctx);
  ctx.restore();
}
