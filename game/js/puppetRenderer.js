// Boneka wayang golek KELIR: 11 komponen ber-pivot, digambar prosedural di Canvas 2D.
// Komponen: cempurit, dodot, torso, bahu, lenganAtas, lenganBawah, tangan, tuding, leher,
// kepala, mahkota. Hierarki: root (posisi + kemiringan cempurit + squash, pivot di pangkal
// cempurit) -> dodot di pinggang -> torso (lean di pinggang) -> bahu/lengan (FK) & leher -> kepala
// (tilt di leher) -> mahkota. Tuding (tongkat tangan) ditarik dari tangan ke tangan dalang di bawah
// gebog dan melengkung saat menyerang. Renderer hanya MEMBACA FighterState.

import { PALETTE as P, FIGHTER_COLORS } from './palette.js';
import { STAGE, phaseAt } from './moves.js';
import { getPattern } from './textures.js';

export const PUPPET_PARTS = Object.freeze([
  'cempurit', 'dodot', 'torso', 'bahu', 'lenganAtas', 'lenganBawah', 'tangan', 'tuding', 'leher', 'kepala', 'mahkota',
]);

const TAU = Math.PI * 2;
const AJ = FIGHTER_COLORS.arjuna;
const RW = FIGHTER_COLORS.rahwana;

// ------------------------------------------------------------------ pena

/**
 * Pena boneka. mode: 'normal' (warna + outline tinta), 'shadow' (satu warna, tanpa outline,
 * untuk bayangan di kelir), 'flash' (siluet HIT_FLASH + outline, untuk hit flash).
 */
export class Pen {
  constructor(ctx, mode = 'normal') {
    this.ctx = ctx;
    this.mode = mode;
  }

  style(s) {
    if (this.mode === 'shadow') return P.INK_OUTLINE;
    if (this.mode === 'flash') return P.HIT_FLASH;
    return s.startsWith('tex:') ? getPattern(this.ctx, s.slice(4)) : s;
  }

  shape(build, fill, line = 2.5) {
    const c = this.ctx;
    c.beginPath();
    build(c);
    c.fillStyle = this.style(fill);
    c.fill();
    if (this.mode !== 'shadow' && line > 0) {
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
    if (this.mode !== 'shadow') {
      c.strokeStyle = P.INK_OUTLINE;
      c.lineWidth = width + 5;
      c.stroke();
    }
    c.strokeStyle = this.style(fill);
    c.lineWidth = width;
    c.stroke();
  }

  /** Kurva kuadrat tebal (tuding melengkung). */
  rod(x0, y0, cx, cy, x1, y1, width, fill) {
    const c = this.ctx;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(cx, cy, x1, y1);
    if (this.mode !== 'shadow') {
      c.strokeStyle = P.INK_OUTLINE;
      c.lineWidth = width + 4;
      c.stroke();
    }
    c.strokeStyle = this.style(fill);
    c.lineWidth = width;
    c.stroke();
  }

  /** Garis detail (mata, lipatan). Hanya mode normal. */
  detail(pts, width, color) {
    if (this.mode !== 'normal') return;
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

const poly = (pts) => (c) => {
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
};

// ------------------------------------------------------------------ rig

const RIGS = {
  arjuna: {
    waist: [0, -104], neck: [4, -160], headCenter: [0, -176],
    shoulderF: [16, -144], shoulderB: [-12, -148], armF: [27, 25], armB: [27, 26],
    armW: 6, handR: 4.5, tudingW: 2.5, cempuritW: 6, tudingSpread: [12, -16], crouchSink: 62,
  },
  rahwana: {
    waist: [0, -110], neck: [4, -172], headCenter: [4, -194],
    shoulderF: [34, -150], shoulderB: [-30, -150], armF: [33, 24], armB: [36, 28],
    armW: 12, handR: 8, tudingW: 3, cempuritW: 8, tudingSpread: [15, -20], crouchSink: 75,
  },
};

// ------------------------------------------------------------------ pose

const BASE = {
  lean: 0, bob: 0, sink: 0, shiftX: 0, head: 0, sway: 0, bendF: 0, bendB: 0, flare: 0, prop: null,
};

const POSES = {
  arjuna: {
    idle: { fA1: 0.84, fA2: -1.45, bA1: 2.07, bA2: -0.93 },
    crouch: { fA1: 0.5, fA2: -1.7, bA1: 2.2, bA2: -1.0, lean: 0.14, head: 0.12 },
    block: { fA1: -0.45, fA2: -1.95, bA1: 1.55, bA2: -1.25, lean: -0.1, head: 0.14 },
    jumpUp: { fA1: -0.35, fA2: -0.9, bA1: 2.6, bA2: -0.5, sway: 5, lean: -0.05 },
    jumpDown: { fA1: 0.3, fA2: -1.2, bA1: 2.3, bA2: -0.7, sway: -6, lean: 0.08 },
    squat: { fA1: 0.9, fA2: -1.5, bA1: 2.1, bA2: -0.9, sink: 10, lean: 0.06 },
    hit: { fA1: -0.95, fA2: -0.35, bA1: 2.85, bA2: 0.35, lean: -0.34, head: -0.45, sway: -8 },
    ko: { fA1: 1.45, fA2: 0.1, bA1: 1.85, bA2: 0.2, lean: -0.35, head: 0.65, sway: -4 },
    win: { fA1: -1.35, fA2: -0.15, bA1: 2.25, bA2: -1.7, head: -0.14, lean: -0.04 },
  },
  rahwana: {
    idle: { fA1: 0.92, fA2: -1.56, bA1: 2.08, bA2: -0.95 },
    crouch: { fA1: 0.6, fA2: -1.8, bA1: 2.2, bA2: -1.0, lean: 0.16, head: 0.12 },
    block: { fA1: -0.5, fA2: -1.85, bA1: 1.5, bA2: -1.3, lean: -0.12, head: 0.16 },
    jumpUp: { fA1: -0.6, fA2: -0.6, bA1: 2.9, bA2: -0.4, sway: 5, lean: -0.06 },
    jumpDown: { fA1: 0.1, fA2: -0.9, bA1: 2.5, bA2: -0.6, sway: -6, lean: 0.1 },
    squat: { fA1: 1.0, fA2: -1.6, bA1: 2.1, bA2: -0.9, sink: 14, lean: 0.08 },
    hit: { fA1: -0.85, fA2: -0.4, bA1: 2.9, bA2: 0.3, lean: -0.3, head: -0.4, sway: -8 },
    ko: { fA1: 1.4, fA2: 0.15, bA1: 1.7, bA2: 0.25, lean: -0.3, head: 0.6, sway: -4 },
    win: { fA1: -1.2, fA2: -0.4, bA1: -1.95, bA2: -0.3, head: -0.28, lean: -0.08 },
  },
};

/** Keyframe serangan: windup (akhir startup) & strike (fase active). */
const MOVE_POSES = {
  sabetTuding: {
    windup: { fA1: -1.05, fA2: -1.2, lean: -0.08 },
    strike: { fA1: 0.18, fA2: -0.12, lean: 0.12, bendF: 12, shiftX: 4 },
  },
  tusukKeris: {
    windup: { fA1: 1.65, fA2: -2.6, lean: -0.14, shiftX: -5, prop: 'keris' },
    strike: { fA1: 0.04, fA2: 0.02, lean: 0.24, shiftX: 12, bendF: 16, prop: 'keris' },
  },
  tendangSelendang: {
    windup: { fA1: -0.6, fA2: -1.0, bA1: 2.9, lean: -0.16, sway: -12 },
    strike: { fA1: 0.9, fA2: -0.2, bA1: 2.0, lean: 0.2, sway: 20, flare: 1 },
  },
  panahBayu: {
    windup: { fA1: 0.0, fA2: -0.05, bA1: 3.05, bA2: -2.75, lean: -0.08, head: -0.05, prop: 'bow' },
    strike: { fA1: 0.0, fA2: -0.05, bA1: 3.12, bA2: -0.35, lean: 0.04, bendB: 14, prop: 'bow' },
  },
  pukulTangan: {
    windup: { fA1: 1.4, fA2: -2.4, lean: -0.08 },
    strike: { fA1: 0.06, fA2: -0.06, lean: 0.16, shiftX: 8, bendF: 10 },
  },
  hantamGada: {
    windup: { fA1: -1.95, fA2: -0.55, lean: -0.22, head: -0.16, prop: 'gada' },
    strike: { fA1: 0.72, fA2: 0.18, lean: 0.3, shiftX: 10, bendF: 16, prop: 'gada' },
  },
  timpaRaksasa: {
    windup: { fA1: -1.45, fA2: -0.4, bA1: -1.95, bA2: -0.3, lean: -0.12 },
    strike: { fA1: 1.2, fA2: 0.1, bA1: 1.4, bA2: 0.1, lean: 0.28, sway: 10 },
  },
  amukDasamuka: {
    windup: { fA1: -1.65, fA2: -0.3, bA1: -1.85, bA2: -0.2, lean: -0.24, head: -0.42, sink: -6 },
    strike: { fA1: 1.25, fA2: 0.2, bA1: 1.3, bA2: 0.2, lean: 0.34, sink: 14, head: 0.2, bendF: 14, bendB: 10 },
  },
};

const easeOut = (u) => 1 - (1 - u) * (1 - u);
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const clamp01 = (u) => Math.max(0, Math.min(1, u));

function full(id, part) {
  return { ...BASE, ...POSES[id].idle, ...part };
}

function lerpPose(a, b, u) {
  const out = { ...a };
  for (const k of Object.keys(b)) {
    if (typeof b[k] === 'number' && typeof a[k] === 'number') out[k] = a[k] + (b[k] - a[k]) * u;
    else if (u >= 0.5 || a[k] == null) out[k] = b[k];
  }
  return out;
}

/** Pose boneka untuk FighterState pada waktu t (detik, untuk gerak napas). */
export function poseFor(f, t = 0) {
  const id = f.id;
  const lib = POSES[id];
  const heavy = id === 'rahwana';
  const idle = full(id, {});
  const breathe = (p, amp = heavy ? 2 : 1.4) => ({
    ...p,
    bob: p.bob + Math.sin(t * (heavy ? 1.7 : 2.3) + f.side * 1.3) * amp,
    fA1: p.fA1 + Math.sin(t * 1.9 + f.side) * 0.04,
    sway: p.sway + Math.sin(t * 1.3 + f.side) * 1.5,
  });
  switch (f.state) {
    case 'idle':
      return breathe(idle);
    case 'walk': {
      const ph = f.walkPhase * TAU;
      const dir = Math.sign(f.vx) * f.facing;
      return {
        ...idle,
        bob: -Math.abs(Math.sin(ph)) * (heavy ? 6 : 4),
        lean: dir * 0.06,
        fA1: idle.fA1 + Math.sin(ph) * 0.18,
        bA1: idle.bA1 - Math.sin(ph) * 0.18,
        sway: Math.sin(ph) * 4 - dir * 3,
        bendF: -dir * 4,
        bendB: -dir * 4,
      };
    }
    case 'crouch':
      return breathe(full(id, { ...lib.crouch, sink: RIGS[id].crouchSink }), 1);
    case 'block':
    case 'blockstun': {
      const p = full(id, { ...lib.block, sink: f.crouching ? RIGS[id].crouchSink : 0 });
      return f.state === 'blockstun' ? { ...p, shiftX: -3, bendF: -8 } : p;
    }
    case 'jump':
      if (f.onGround) return full(id, lib.squat);
      return lerpPose(full(id, lib.jumpUp), full(id, lib.jumpDown), clamp01((f.vy + 200) / 500));
    case 'land':
      return lerpPose(full(id, lib.squat), idle, clamp01(f.stateFrame / f.def.landingLagFrames));
    case 'attack':
      return attackPose(f, idle);
    case 'hitstun': {
      const hit = full(id, lib.hit);
      return f.stunFrames > 5 ? hit : lerpPose(idle, hit, f.stunFrames / 5);
    }
    case 'ko':
      return full(id, lib.ko);
    case 'win': {
      const p = full(id, lib.win);
      return { ...p, bob: -Math.abs(Math.sin(t * 3.2)) * 4, head: p.head + Math.sin(t * 6.4) * 0.05 };
    }
    default:
      return idle;
  }
}

function attackPose(f, idle) {
  const m = f.move;
  const kf = MOVE_POSES[m.id];
  const windup = lerpPose(idle, kf.windup, 1);
  const strike = lerpPose(idle, kf.strike, 1);
  const ph = phaseAt(m, f.moveFrame);
  if (ph === 'startup') return lerpPose(idle, windup, easeOut(clamp01((f.moveFrame + 1) / m.startup)));
  if (ph === 'active') return strike;
  const rec = f.moveFrame - (m.startup + (m.projectile ? m.projectile.releaseFrames : m.active));
  return lerpPose(strike, { ...idle, prop: kf.strike.prop }, easeInOut(clamp01(rec / m.recovery)));
}

// ------------------------------------------------------------------ kinematika

function rotAround([px, py], [cx, cy], a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [cx + (px - cx) * c - (py - cy) * s, cy + (px - cx) * s + (py - cy) * c];
}

/** Siku & tangan di ruang torso; tangan juga di ruang root (untuk tuding). */
function solveArms(rig, pose) {
  const arm = (S, [l1, l2], a1, a2) => {
    const e = [S[0] + l1 * Math.cos(a1), S[1] + l1 * Math.sin(a1)];
    const h = [e[0] + l2 * Math.cos(a1 + a2), e[1] + l2 * Math.sin(a1 + a2)];
    return { s: S, e, h, dir: a1 + a2, root: rotAround(h, rig.waist, pose.lean) };
  };
  return {
    front: arm(rig.shoulderF, rig.armF, pose.fA1, pose.fA2),
    back: arm(rig.shoulderB, rig.armB, pose.bA1, pose.bA2),
  };
}

function inTorso(ctx, rig, pose, draw) {
  ctx.save();
  ctx.translate(rig.waist[0], rig.waist[1]);
  ctx.rotate(pose.lean);
  ctx.translate(-rig.waist[0], -rig.waist[1]);
  draw();
  ctx.restore();
}

function inHead(ctx, rig, pose, draw) {
  ctx.save();
  ctx.translate(rig.neck[0], rig.neck[1]);
  ctx.rotate(pose.head);
  ctx.translate(-rig.neck[0], -rig.neck[1]);
  draw();
  ctx.restore();
}

/** Tuding: dari tangan (ruang root) turun ke tangan dalang di bawah gebog, melengkung `bend`. */
function drawTuding(pen, rig, hand, spread, bend, color) {
  const [hx, hy] = hand;
  const ax = hx + spread;
  const ay = 34;
  const mx = (hx + ax) / 2;
  const my = (hy + ay) / 2;
  const len = Math.hypot(ax - hx, ay - hy) || 1;
  const nx = -(ay - hy) / len;
  const ny = (ax - hx) / len;
  pen.rod(hx, hy, mx + nx * bend, my + ny * bend, ax, ay, rig.tudingW, color);
}

// ------------------------------------------------------------------ properti senjata

function drawProp(pen, prop, hand, dir) {
  if (!prop) return;
  const c = pen.ctx;
  c.save();
  c.translate(hand[0], hand[1]);
  c.rotate(dir);
  if (prop === 'keris') {
    // bilah ber-luk (gelombang) + hulu emas
    pen.shape((k) => {
      k.moveTo(4, -3);
      for (let i = 0; i <= 5; i++) k.lineTo(10 + i * 7, (i % 2 ? -5.5 : -2.5));
      k.lineTo(52, 0);
      for (let i = 5; i >= 0; i--) k.lineTo(10 + i * 7, (i % 2 ? 2.5 : 5.5));
      k.lineTo(4, 3);
      k.closePath();
    }, P.KELIR_BRIGHT, 1.8);
    pen.shape(poly([[-8, -3], [5, -5], [5, 5], [-8, 3]]), AJ.accent, 1.5);
  } else if (prop === 'gada') {
    pen.limb([[-6, 0], [30, 0]], 7, P.RAHWANA_WOOD);
    pen.shape((k) => k.ellipse(46, 0, 19, 12, 0, 0, TAU), P.RAHWANA_CHARCOAL, 2.5);
    pen.shape(poly([[34, -4], [58, -4], [58, 4], [34, 4]]), RW.accent, 1.5);
    pen.dot(64, 0, 3.5, RW.accent, 1.2);
  } else if (prop === 'bow') {
    // gendewa: busur emas tegak dengan tali
    pen.detail([[-2, -40], [-2, 40]], 1.2, P.KELIR_BRIGHT);
    c.beginPath();
    c.moveTo(-2, -40);
    c.quadraticCurveTo(22, 0, -2, 40);
    c.lineCap = 'round';
    if (pen.mode !== 'shadow') {
      c.strokeStyle = P.INK_OUTLINE;
      c.lineWidth = 7;
      c.stroke();
    }
    c.strokeStyle = pen.style(AJ.accent);
    c.lineWidth = 3.5;
    c.stroke();
  }
  c.restore();
}

// ------------------------------------------------------------------ Raden Arjuna

export function arjunaHead(pen) {
  pen.shape((c) => {
    c.moveTo(-4, -186);
    c.bezierCurveTo(-18, -210, -40, -200, -30, -180);
    c.quadraticCurveTo(-26, -170, -10, -166);
    c.closePath();
  }, AJ.hair);
  pen.detail([[-6, -190], [-20, -201], [-31, -190]], 2.5, AJ.accent);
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
  pen.detail([[5, -175], [12, -173.5]], 1.6, P.INK_OUTLINE);
  pen.detail([[4, -179], [12, -179]], 1.2, P.RAHWANA_WOOD);
}

function arjunaMahkota(pen) {
  pen.limb([[-7, -183], [12, -185]], 2.5, AJ.accent);
  pen.dot(3, -186, 2, AJ.highlight, 1);
  pen.shape(poly([[-3, -176], [-9, -168], [-2, -164]]), AJ.accent, 1.5);
}

const ARJUNA = {
  back(pen, rig, pose, kin) {
    const { s, e, h } = kin.back;
    pen.limb([s, e, h], rig.armW, 'tex:woodArjuna');
    pen.dot(h[0], h[1], rig.handR - 0.5, 'tex:woodArjuna');
    // ujung selendang berkibar ke belakang
    const sw = pose.sway;
    const fl = pose.flare;
    pen.shape((c) => {
      c.moveTo(-8, -140);
      c.bezierCurveTo(-34 + fl * 40, -132 + fl * 30, -56 + sw + fl * 90, -118 + fl * 40, -66 + sw * 1.6 + fl * 150, -72 + fl * 20);
      c.lineTo(-52 + sw + fl * 135, -80 + fl * 22);
      c.lineTo(-48 + sw + fl * 120, -66 + fl * 18);
      c.bezierCurveTo(-40 + sw * 0.6 + fl * 70, -98 + fl * 26, -26 + fl * 30, -116 + fl * 10, -6, -124);
      c.closePath();
    }, AJ.highlight);
  },
  dodot(pen, rig, pose) {
    const sw = pose.sway * 0.5;
    pen.shape((c) => {
      c.moveTo(-17, -104);
      c.lineTo(17, -104);
      c.quadraticCurveTo(26 + sw * 0.5, -82, 32 + sw, -58);
      c.lineTo(-30 + sw, -58);
      c.quadraticCurveTo(-24 + sw * 0.5, -82, -17, -104);
      c.closePath();
    }, AJ.primary);
    pen.shape(poly([[-29 + sw, -66], [31 + sw, -66], [32 + sw, -58], [-30 + sw, -58]]), AJ.accent, 2);
    pen.detail([[6, -100], [10 + sw * 0.6, -66]], 1.4, P.INK_OUTLINE);
    pen.detail([[12, -100], [18 + sw * 0.8, -66]], 1.4, P.INK_OUTLINE);
  },
  torso(pen) {
    pen.shape((c) => {
      c.moveTo(-16, -106);
      c.lineTo(16, -106);
      c.lineTo(20, -146);
      c.quadraticCurveTo(0, -154, -19, -146);
      c.closePath();
    }, 'tex:woodArjuna');
    pen.shape(poly([[-18, -110], [18, -110], [18, -102], [-18, -102]]), AJ.accent, 2);
    pen.shape(poly([[11, -149], [20, -143], [-12, -104], [-19, -111]]), AJ.highlight, 2);
    pen.limb([[-10, -145], [0, -138], [10, -145]], 2.5, AJ.accent);
    pen.dot(-12, -147, 3.2, AJ.accent, 1.2); // bahu belakang (kelat bahu)
  },
  neck(pen) {
    pen.limb([[2, -148], [4, -160]], 7, 'tex:woodArjuna');
  },
  head(pen) {
    arjunaHead(pen);
    arjunaMahkota(pen);
  },
  front(pen, rig, pose, kin) {
    const { s, e, h, dir } = kin.front;
    pen.dot(s[0], s[1], 3.6, AJ.accent, 1.2); // bahu depan
    pen.limb([s, e, h], rig.armW, 'tex:woodArjuna');
    const mid = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
    pen.dot(mid[0], mid[1], 2.4, AJ.accent, 1); // kelat lengan atas
    pen.dot(h[0], h[1], rig.handR, 'tex:woodArjuna');
    pen.dot((e[0] + h[0] * 2) / 3, (e[1] + h[1] * 2) / 3, 2.5, AJ.accent, 1); // gelang
    drawProp(pen, pose.prop, h, dir);
  },
};

// ------------------------------------------------------------------ Prabu Rahwana

export function rahwanaHead(pen) {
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
  pen.shape(poly([[-6, -178], [4, -166], [18, -160], [12, -154], [-6, -156]]), RW.hair, 1.5);
  pen.shape(poly([[14, -180], [31, -178], [26, -173], [16, -175]]), RW.hair, 1.5);
  pen.limb([[6, -195], [22, -196]], 3, RW.hair);
  pen.dot(15, -189, 4.6, P.HIT_FLASH);
  pen.dot(16.5, -189, 2, P.INK_OUTLINE, 0);
  pen.shape(poly([[21, -171], [26, -171], [24, -164]]), P.HIT_FLASH, 1.2);
}

function rahwanaMahkota(pen) {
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
  pen.shape(poly([[-15, -196], [17, -200], [14, -224], [2, -238], [-12, -224]]), RW.accent);
  pen.dot(2, -214, 4, RW.highlight);
  pen.detail([[-13, -204], [16, -207]], 2, P.RAHWANA_MAROON);
}

const RAHWANA = {
  back(pen, rig, pose, kin) {
    const sw = pose.sway;
    // rambut gimbal
    pen.shape((c) => {
      c.moveTo(-8, -202);
      c.bezierCurveTo(-48, -204, -66 + sw * 0.4, -160, -62 + sw, -112);
      c.lineTo(-50 + sw, -122);
      c.lineTo(-48 + sw * 0.8, -100);
      c.lineTo(-36 + sw * 0.6, -116);
      c.lineTo(-30 + sw * 0.5, -96);
      c.lineTo(-18, -130);
      c.closePath();
    }, RW.hair);
    // jubah gelap
    pen.shape(poly([[-42, -158], [-64 + sw, -54], [60 + sw, -54], [42, -158]]), RW.hair);
    const { s, e, h } = kin.back;
    pen.limb([s, e, h], rig.armW - 1, 'tex:woodRahwana');
    pen.dot(h[0], h[1], rig.handR - 1, 'tex:woodRahwana');
  },
  dodot(pen, rig, pose) {
    const sw = pose.sway * 0.4;
    pen.shape(poly([[-28, -110], [28, -110], [44 + sw, -56], [-44 + sw, -56]]), RW.primary);
    pen.shape(poly([[-41 + sw, -66], [41 + sw, -66], [44 + sw, -56], [-44 + sw, -56]]), RW.highlight, 2);
    pen.shape(poly([[-5, -108], [7, -108], [9 + sw, -66], [-7 + sw, -66]]), RW.accent, 2);
  },
  torso(pen) {
    pen.shape((c) => {
      c.moveTo(-28, -112);
      c.lineTo(28, -112);
      c.lineTo(38, -156);
      c.quadraticCurveTo(0, -168, -38, -156);
      c.closePath();
    }, 'tex:woodRahwana');
    pen.shape(poly([[-38, -156], [-16, -162], [-9, -112], [-28, -112]]), RW.primary, 2);
    pen.shape(poly([[38, -156], [16, -162], [9, -112], [28, -112]]), RW.primary, 2);
    pen.shape(poly([[-31, -118], [31, -118], [31, -108], [-31, -108]]), RW.accent, 2);
    pen.limb([[-16, -158], [0, -148], [16, -158]], 3, RW.accent);
    // bahu besar berornamen
    pen.shape((c) => c.ellipse(-34, -152, 15, 10, -0.2, 0, TAU), RW.accent);
  },
  neck(pen) {
    pen.limb([[2, -160], [4, -172]], 12, 'tex:woodRahwana');
  },
  head(pen) {
    rahwanaHead(pen);
    rahwanaMahkota(pen);
  },
  front(pen, rig, pose, kin) {
    const { s, e, h, dir } = kin.front;
    pen.limb([s, e, h], rig.armW, 'tex:woodRahwana');
    pen.shape((c) => c.ellipse(36, -152, 15, 10, 0.2, 0, TAU), RW.accent);
    pen.dot(36, -152, 3.5, RW.highlight, 1);
    pen.dot((e[0] + h[0]) / 2, (e[1] + h[1]) / 2, 3, RW.accent, 1);
    pen.dot(h[0], h[1], rig.handR, 'tex:woodRahwana');
    drawProp(pen, pose.prop, h, dir);
  },
};

const DRAW = { arjuna: ARJUNA, rahwana: RAHWANA };

// ------------------------------------------------------------------ gambar boneka

/** Gambar satu boneka ke ctx dengan Pen tertentu (normal / shadow / flash). */
function drawWithPen(ctx, f, pose, mode, { scale = 1, offsetX = 0, offsetY = 0 } = {}) {
  const rig = RIGS[f.id];
  const parts = DRAW[f.id];
  const kin = solveArms(rig, pose);
  const pen = new Pen(ctx, mode);
  const wood = FIGHTER_COLORS[f.id].wood;
  ctx.save();
  ctx.translate(f.x + offsetX, f.y + offsetY);
  ctx.rotate(f.cempuritTilt ?? 0);
  ctx.scale((f.facing ?? 1) * scale * (f.squash?.sx ?? 1), scale * (f.squash?.sy ?? 1));
  ctx.translate(pose.shiftX, pose.bob + pose.sink);

  drawTuding(pen, rig, kin.back.root, rig.tudingSpread[1], pose.bendB, wood);
  inTorso(ctx, rig, pose, () => parts.back(pen, rig, pose, kin));
  pen.limb([[0, rig.waist[1] + 40], [0, 34]], rig.cempuritW, wood);
  parts.dodot(pen, rig, pose);
  inTorso(ctx, rig, pose, () => {
    parts.torso(pen, rig, pose);
    parts.neck(pen, rig, pose);
    inHead(ctx, rig, pose, () => parts.head(pen));
    parts.front(pen, rig, pose, kin);
  });
  drawTuding(pen, rig, kin.front.root, rig.tudingSpread[0], pose.bendF, wood);
  ctx.restore();
}

/**
 * Gambar boneka (layer 5). opts.t = waktu (detik) untuk napas; opts.scale untuk title screen.
 * Hit flash: siluet HIT_FLASH di atas boneka selama f.flashMs > 0.
 */
export function drawPuppet(ctx, f, { t = 0, scale = 1, pose = poseFor(f, t) } = {}) {
  drawWithPen(ctx, f, pose, 'normal', { scale });
  if (f.flashMs > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.35 + f.flashMs / 75);
    drawWithPen(ctx, f, pose, 'flash', { scale });
    ctx.restore();
  }
}

// ------------------------------------------------------------------ bayangan di kelir (layer 3)

let layerFactory = (w, h) => {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = globalThis.document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
let shadowLayer = null;

/** Ganti pembuat canvas offscreen (untuk test di Node). */
export function setLayerFactory(fn) {
  layerFactory = fn;
  shadowLayer = null;
}

/**
 * Bayangan semua boneka di layar kelir: menjauh dari api blencong, diperbesar sedikit,
 * di-blur, dipotong di batas kelir.
 */
export function drawPuppetShadows(ctx, fighters, { t = 0, lampX = STAGE.blencong.x, scale = 1, alpha = 0.24 } = {}) {
  shadowLayer ??= layerFactory(STAGE.width, STAGE.height);
  const s = shadowLayer.getContext('2d');
  s.clearRect(0, 0, STAGE.width, STAGE.height);
  for (const f of fighters) {
    const dx = (f.x - lampX) * 0.12;
    drawWithPen(s, f, poseFor(f, t), 'shadow', { scale: scale * 1.05, offsetX: dx, offsetY: -8 });
  }
  const { x, y, w, h } = STAGE.kelir;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.filter = 'blur(5px)';
  ctx.drawImage(shadowLayer, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------------ portrait

/** Kepala + mahkota saja, di koordinat kepala (untuk portrait chip HUD). */
export function drawPuppetHead(ctx, id) {
  const pen = new Pen(ctx);
  DRAW[id].head(pen);
}

export function headCenter(id) {
  return RIGS[id].headCenter;
}

/** Posisi tangan depan di dunia (untuk VFX swoosh/titik lepas). */
export function frontHandWorld(f, t = 0) {
  const rig = RIGS[f.id];
  const pose = poseFor(f, t);
  const [hx, hy] = solveArms(rig, pose).front.root;
  const lx = (hx + pose.shiftX) * (f.squash?.sx ?? 1);
  const ly = (hy + pose.bob + pose.sink) * (f.squash?.sy ?? 1);
  const [rx, ry] = rotAround([lx * f.facing, ly], [0, 0], f.cempuritTilt ?? 0);
  return { x: f.x + rx, y: f.y + ry };
}
