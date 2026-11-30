// VFX KELIR: pool 120 partikel (serpihan kayu, percikan emas/bara), hit-spark kelopak/cakra
// di titik kontak, swoosh serangan, proyektil Panah Bayu, gelombang Amuk Dasamuka.
// Deterministik: PRNG ber-seed, update() per langkah tetap (dipanggil engine, juga saat hit-stop).

import { PALETTE as P, withAlpha, FIGHTER_COLORS } from './palette.js';
import { STAGE, phaseAt, activeHitbox, toWorldRect } from './moves.js';
import { mulberry32 } from './textures.js';

const TAU = Math.PI * 2;
const STEP = 1 / 60;
export const POOL_SIZE = 120;
const SPARK_POOL = 12;

const WOOD = { arjuna: P.ARJUNA_WOOD, rahwana: P.RAHWANA_WOOD };
const STRENGTH = {
  light: { count: 15, speed: 260, spark: 26 },
  heavy: { count: 22, speed: 340, spark: 48 },
  special: { count: 28, speed: 420, spark: 58 },
};

/**
 * @param {{ seed?: number, poolSize?: number }} [opts]
 */
export function createVfx({ seed = 777, poolSize = POOL_SIZE } = {}) {
  const rng = mulberry32(seed);
  const parts = Array.from({ length: poolSize }, () => ({ active: false }));
  const sparks = Array.from({ length: SPARK_POOL }, () => ({ active: false }));
  let cursor = 0;
  let sparkCursor = 0;

  function emit(p) {
    // ambil slot bebas; kalau penuh, timpa yang tertua (round-robin)
    for (let i = 0; i < poolSize; i++) {
      const slot = parts[(cursor + i) % poolSize];
      if (!slot.active) {
        cursor = (cursor + i + 1) % poolSize;
        return Object.assign(slot, p, { active: true, age: 0 });
      }
    }
    const slot = parts[cursor];
    cursor = (cursor + 1) % poolSize;
    return Object.assign(slot, p, { active: true, age: 0 });
  }

  function burst(x, y, { n, speed, dir = 0, spread = Math.PI, colors, kind, life = [0.3, 0.6], size = [2, 5], gravity = 900 }) {
    for (let i = 0; i < n; i++) {
      const base = dir === 0 ? rng() * TAU : (dir > 0 ? 0 : Math.PI);
      const a = dir === 0 ? base : base + (rng() - 0.5) * spread - Math.PI / 6;
      const v = speed * (0.35 + rng() * 0.75);
      emit({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: life[0] + rng() * (life[1] - life[0]), size: size[0] + rng() * (size[1] - size[0]),
        rot: rng() * TAU, vr: (rng() - 0.5) * 18, gravity, color: colors[Math.floor(rng() * colors.length)],
      });
    }
  }

  function spark(x, y, { radius, petals = 8, cakra = false, color = P.BLENCONG_GOLD, life = 0.22 }) {
    const s = sparks[sparkCursor];
    sparkCursor = (sparkCursor + 1) % SPARK_POOL;
    Object.assign(s, { active: true, x, y, radius, petals, cakra, color, life, age: 0, rot: rng() * TAU });
  }

  return {
    get activeCount() {
      return parts.filter((p) => p.active).length;
    },

    /** Event 'hit' dari combat.js. */
    spawnHit(e, attackerId, targetId) {
      const st = STRENGTH[e.strength] ?? STRENGTH.light;
      const bara = attackerId === 'rahwana';
      burst(e.x, e.y, { n: Math.round(st.count * 0.45), speed: st.speed, dir: e.dir, spread: 1.6, colors: [WOOD[targetId], P.INK_OUTLINE], kind: 'chip', size: [2.5, 5.5] });
      burst(e.x, e.y, {
        n: Math.round(st.count * 0.55), speed: st.speed * 1.2, dir: e.dir, spread: 2.2,
        colors: bara ? [P.BLENCONG_BARA, P.RAHWANA_CRIMSON, P.BLENCONG_GOLD] : [P.BLENCONG_GOLD, P.ARJUNA_GOLD, P.ARJUNA_CYAN],
        kind: 'spark', life: [0.18, 0.42], size: [1.5, 3.5], gravity: 300,
      });
      const light = e.strength === 'light';
      spark(e.x, e.y, { radius: st.spark, petals: light ? 6 : 8, cakra: !light, color: bara ? P.BLENCONG_BARA : P.BLENCONG_GOLD, life: light ? 0.22 : 0.32 });
    },

    /** Event 'block': percikan kayu + bintang kecil. */
    spawnBlock(e, targetId) {
      burst(e.x, e.y, { n: 10, speed: 220, dir: e.dir, spread: 2.4, colors: [WOOD[targetId], P.KELIR_WARM], kind: 'chip', life: [0.2, 0.4], size: [2, 4] });
      spark(e.x, e.y, { radius: 18, petals: 4, color: P.HIT_FLASH, life: 0.14 });
    },

    /** Event 'ko': burst besar bara + emas. */
    spawnKo(e) {
      burst(e.x, e.y, { n: 60, speed: 520, colors: [P.BLENCONG_GOLD, P.BLENCONG_BARA, P.RAHWANA_CRIMSON, P.HIT_FLASH], kind: 'spark', life: [0.5, 1.2], size: [2, 5], gravity: 250 });
      spark(e.x, e.y, { radius: 90, petals: 12, cakra: true, color: P.BLENCONG_GOLD, life: 0.45 });
    },

    /** Debu kayu kecil saat mendarat. */
    spawnDust(x, id) {
      burst(x, STAGE.groundY - 2, { n: 6, speed: 120, colors: [WOOD[id], P.GEBOG_LIGHT], kind: 'chip', life: [0.2, 0.35], size: [1.5, 3], gravity: 400 });
    },

    update(dt = STEP) {
      for (const p of parts) {
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        p.vy += p.gravity * dt;
        p.vx *= 0.98;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > STAGE.groundY + 4 && p.vy > 0) {
          p.y = STAGE.groundY + 4;
          p.vy *= -0.3;
          p.vx *= 0.6;
        }
      }
      for (const s of sparks) {
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) s.active = false;
      }
    },

    /** Partikel + hit-spark (layer 6). */
    draw(ctx) {
      for (const p of parts) {
        if (!p.active) continue;
        const k = 1 - p.age / p.life;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, k * 1.6);
        if (p.kind === 'chip') {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
          ctx.strokeStyle = P.INK_OUTLINE;
          ctx.lineWidth = 1;
          ctx.strokeRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.6);
          ctx.lineTo(p.size * 0.6, 0);
          ctx.lineTo(0, p.size * 1.6);
          ctx.lineTo(-p.size * 0.6, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      for (const s of sparks) if (s.active) drawSpark(ctx, s);
    },
  };
}

/** Terjemahkan satu event simulasi ke VFX (dipakai main.js & screenshotStage.js). */
export function feedVfx(vfx, fighters, e) {
  const id = (i) => fighters[i].id;
  if (e.type === 'hit') {
    vfx.spawnHit(e, id(e.attacker), id(e.target));
    if (e.ko) vfx.spawnKo(e);
  } else if (e.type === 'block') {
    vfx.spawnBlock(e, id(e.target));
  } else if (e.type === 'land' || e.type === 'koLand') {
    vfx.spawnDust(e.x, id(e.who));
  }
}

/** Hit-spark geometris: kelopak bunga (+ roda cakra untuk serangan berat) yang mekar lalu pudar. */
function drawSpark(ctx, s) {
  const u = s.age / s.life;
  const r = s.radius * (0.45 + 0.75 * Math.sqrt(u));
  const fade = 1 - u;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot + u * 0.8);
  ctx.globalAlpha = Math.min(1, fade * 1.4);
  for (let i = 0; i < s.petals; i++) {
    ctx.save();
    ctx.rotate((i / s.petals) * TAU);
    ctx.beginPath();
    ctx.moveTo(r * 0.18, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.2, r, 0);
    ctx.quadraticCurveTo(r * 0.55, r * 0.2, r * 0.18, 0);
    ctx.fillStyle = s.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.stroke();
    ctx.restore();
  }
  if (s.cakra) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, TAU);
    ctx.lineWidth = 3;
    ctx.strokeStyle = P.INK_OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = P.HIT_FLASH;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.2 * fade), 0, TAU);
  ctx.fillStyle = P.HIT_FLASH;
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ dari state simulasi

/** Serangan tusuk/pukul lurus memakai garis dorong, bukan busur. */
const THRUST_MOVES = new Set(['tusukKeris', 'pukulTangan']);

/** Swoosh di area hitbox selama fase active (membuat jangkauan serangan terbaca). */
export function drawAttackSmear(ctx, f) {
  if (f.state !== 'attack' || f.move.projectile || f.move.wave) return;
  if (phaseAt(f.move, f.moveFrame) !== 'active') return;
  const r = toWorldRect(activeHitbox(f.move, f.moveFrame), f.x, f.y, f.facing);
  const color = f.id === 'arjuna' ? 'ARJUNA_CYAN' : 'RAHWANA_CRIMSON';
  const u = (f.moveFrame - f.move.startup) / Math.max(1, f.move.active - 1);
  if (THRUST_MOVES.has(f.move.id)) {
    const y = r.y + r.h / 2;
    const tip = f.facing > 0 ? r.x + r.w : r.x;
    const tail = tip - f.facing * r.w * (0.9 - u * 0.4);
    ctx.save();
    ctx.globalAlpha = 0.9 * (1 - u * 0.5);
    ctx.lineCap = 'round';
    for (const [dy, wid] of [[-7, 3], [0, 6], [7, 3]]) {
      ctx.beginPath();
      ctx.moveTo(tail + f.facing * Math.abs(dy) * 3, y + dy);
      ctx.lineTo(tip, y + dy * 0.3);
      ctx.strokeStyle = withAlpha('INK_OUTLINE', 0.55);
      ctx.lineWidth = wid + 4;
      ctx.stroke();
      ctx.strokeStyle = P[color];
      ctx.lineWidth = wid;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const cx = f.facing > 0 ? r.x : r.x + r.w;
  const cy = r.y + r.h / 2;
  const rad = r.w * 0.95;
  const a0 = f.facing > 0 ? -0.9 : Math.PI + 0.9;
  const sweep = f.facing > 0 ? 1.8 : -1.8;
  ctx.save();
  ctx.globalAlpha = 0.85 * (1 - u * 0.6);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, rad, a0, a0 + sweep * (0.5 + u * 0.5), sweep < 0);
  ctx.strokeStyle = withAlpha('INK_OUTLINE', 0.6);
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = P[color];
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = P.HIT_FLASH;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** Proyektil Panah Bayu: anak panah emas dengan ekor angin teal. */
export function drawProjectile(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.dir, 1);
  for (let i = 0; i < 3; i++) {
    const wob = Math.sin(p.age * 0.9 + i * 2.1) * 4;
    ctx.beginPath();
    ctx.moveTo(-10, (i - 1) * 6);
    ctx.quadraticCurveTo(-40, (i - 1) * 10 + wob, -78 + i * 8, (i - 1) * 7 - wob);
    ctx.strokeStyle = withAlpha('ARJUNA_CYAN', 0.75 - i * 0.18);
    ctx.lineWidth = 4 - i;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(14, 0);
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = P.ARJUNA_WOOD;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(12, -8);
  ctx.lineTo(16, 0);
  ctx.lineTo(12, 8);
  ctx.closePath();
  ctx.fillStyle = P.ARJUNA_GOLD;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = P.INK_OUTLINE;
  ctx.stroke();
  ctx.restore();
}

/** Gelombang bara Amuk Dasamuka menyapu gebog (dibaca dari fighter state). */
export function drawWave(ctx, f) {
  if (f.state !== 'attack' || !f.move.wave || phaseAt(f.move, f.moveFrame) !== 'active') return;
  const r = toWorldRect(activeHitbox(f.move, f.moveFrame), f.x, f.y, f.facing);
  const base = STAGE.groundY + 2;
  const tongues = 7;
  ctx.save();
  // jejak bara: dari tangan Rahwana sampai gelombang, makin pendek ke belakang (arah sapuan terbaca)
  const startX = f.x + f.facing * f.move.wave.fromX;
  const nearX = f.facing > 0 ? r.x : r.x + r.w;
  const steps = Math.max(2, Math.round(Math.abs(nearX - startX) / 16));
  for (const [color, hMul] of [[P.BLENCONG_BARA, 1], [P.BLENCONG_GOLD, 0.55]]) {
    ctx.beginPath();
    ctx.moveTo(startX, base);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = startX + (nearX - startX) * u;
      const h = (8 + 30 * u) * hMul * (0.75 + 0.25 * Math.sin(i * 2.7 + f.moveFrame * 1.9));
      ctx.lineTo(x, base - h);
      if (i < steps) ctx.lineTo(x + ((nearX - startX) / steps) * 0.5, base - h * 0.45);
    }
    ctx.lineTo(nearX, base);
    ctx.closePath();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let layer = 0; layer < 3; layer++) {
    const color = [P.RAHWANA_CRIMSON, P.BLENCONG_BARA, P.BLENCONG_GOLD][layer];
    const hScale = [1, 0.75, 0.45][layer];
    ctx.beginPath();
    ctx.moveTo(r.x - 10, base);
    for (let i = 0; i <= tongues; i++) {
      const x = r.x + (r.w * i) / tongues;
      const flick = Math.sin(f.moveFrame * 1.7 + i * 2.3 + layer) * 8;
      const tip = (r.h + 18) * hScale * (0.7 + 0.3 * Math.sin(i * 1.9 + f.moveFrame));
      ctx.quadraticCurveTo(x - r.w / tongues / 2, base - tip * 0.4, x + flick * 0.3, base - tip);
    }
    ctx.lineTo(r.x + r.w + 10, base);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (layer === 0) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = P.INK_OUTLINE;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Aura sakti tipis di sekitar boneka saat meter penuh (warna fighter). */
export function drawMeterAura(ctx, f, t = 0) {
  if (f.meter < 100) return;
  const c = FIGHTER_COLORS[f.id].meter;
  ctx.save();
  ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 6);
  const g = ctx.createRadialGradient(f.x, f.y - 110, 10, f.x, f.y - 110, 130);
  g.addColorStop(0, c);
  g.addColorStop(1, withAlpha(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(f.x - 130, f.y - 240, 260, 240);
  ctx.restore();
}
