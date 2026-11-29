// Aturan pertarungan KELIR: match, babak, hit/block, combo scaling, meter, proyektil,
// pushbox + corner pushback, KO / waktu habis, Best-of-3.
// stepCombat(match, snapshots) = satu tick 60 Hz simulasi penuh (pure, deterministik).
// Hit-stop dibekukan di sini; slow-mo, kamera, layar, banner diurus engine.js (Wave 3).

import { FPS, STAGE, COMBAT_RULES, comboScale, rectsOverlap, toWorldRect, phaseAt } from './moves.js';
import { PlayerInput } from './input.js';
import {
  STEP_MS, DT, createFighter, resetFighter, stepFighter, hurtboxOf, pushboxOf, attackBoxOf, isGuarding,
  isActionable, enterHitstun, enterBlockstun, enterKo, enterWin,
} from './fighters.js';

const R = COMBAT_RULES;

export function createMatch() {
  const match = {
    round: 0,
    wins: [0, 0],
    timerFrames: 0,
    phase: 'fight', // 'fight' | 'roundOver' | 'matchOver'
    fighters: [createFighter('arjuna'), createFighter('rahwana')],
    inputs: [new PlayerInput(), new PlayerInput()],
    projectiles: [],
    nextProjectileId: 1,
    events: [],
    frame: 0,
    hitstopMs: 0,
    frozen: false,
    roundResult: null,
    results: [],
    winner: null,
  };
  startRound(match);
  return match;
}

/** Mulai babak berikutnya: HP penuh, posisi awal, timer 99 s. */
export function startRound(match) {
  match.round += 1;
  match.timerFrames = R.roundTimeSec * FPS;
  match.phase = 'fight';
  match.projectiles = [];
  match.hitstopMs = 0;
  match.frozen = false;
  match.roundResult = null;
  match.fighters.forEach((f, i) => resetFighter(f, { x: STAGE.spawnX[i], facing: i === 0 ? 1 : -1, keepMeter: R.meterCarryOver }));
  match.inputs.forEach((p) => p.reset());
  match.events.push({ type: 'roundStart', round: match.round });
  return match;
}

/** Sisa waktu babak dalam detik bulat ke atas (untuk HUD). */
export function timerSeconds(match) {
  return Math.ceil(match.timerFrames / FPS);
}

/** Satu tick simulasi. snapshots = [InputSnapshot P1, InputSnapshot P2]. */
export function stepCombat(match, snapshots = []) {
  const fighting = match.phase === 'fight';
  const frozen = match.hitstopMs > 0;
  match.inputs.forEach((inp, i) => inp.update(fighting ? snapshots[i] : null, { advance: !frozen }));
  if (frozen) {
    match.hitstopMs = Math.max(0, match.hitstopMs - STEP_MS);
    match.frozen = true;
    return match;
  }
  match.frozen = false;
  match.frame += 1;

  const threatened = [isThreatened(match, 0), isThreatened(match, 1)];
  match.fighters.forEach((f, i) => {
    stepFighter(f, match.inputs[i], match.fighters[1 - i], { threatened: threatened[i], events: match.events, control: fighting });
  });

  spawnProjectiles(match);
  stepProjectiles(match);
  if (fighting) {
    resolveHits(match);
    match.timerFrames = Math.max(0, match.timerFrames - 1);
  }
  match.projectiles = match.projectiles.filter((p) => p.alive);
  resolvePush(match);
  if (fighting) checkRoundEnd(match);
  else settleRoundOver(match);
  return match;
}

// ------------------------------------------------------------------ ancaman (proximity guard)

export function isThreatened(match, side) {
  const self = match.fighters[side];
  const opp = match.fighters[1 - side];
  if (opp.state === 'attack') {
    const ph = phaseAt(opp.move, opp.moveFrame);
    if ((ph === 'startup' || ph === 'active') && Math.abs(opp.x - self.x) < R.threatRange) return true;
  }
  return match.projectiles.some((p) => p.alive && p.owner !== side && Math.sign(self.x - p.x) === p.dir
    && Math.abs(self.x - p.x) < R.threatRange);
}

// ------------------------------------------------------------------ proyektil

export function projectileRect(p) {
  return toWorldRect(p.move.projectile.rect, p.x, p.y, p.dir);
}

function spawnProjectiles(match) {
  for (const f of match.fighters) {
    const m = f.move;
    if (f.state !== 'attack' || !m.projectile || f.spawned || f.moveFrame < m.startup) continue;
    f.spawned = true;
    const pr = m.projectile;
    const p = {
      id: match.nextProjectileId++, owner: f.side, move: m, moveId: m.id,
      x: f.x + pr.spawn.x * f.facing, y: f.y + pr.spawn.y, dir: f.facing, vx: pr.speed * f.facing,
      age: 0, alive: true,
    };
    match.projectiles.push(p);
    match.events.push({ type: 'projectile', who: f.side, id: p.id, x: p.x, y: p.y, dir: p.dir });
  }
}

function stepProjectiles(match) {
  for (const p of match.projectiles) {
    if (!p.alive) continue;
    if (p.age > 0) p.x += p.vx * DT;
    p.age += 1;
    const out = p.x < STAGE.left - 40 || p.x > STAGE.right + 40;
    if (p.age > p.move.projectile.lifetimeFrames || out) {
      p.alive = false;
      match.events.push({ type: 'projectileEnd', who: p.owner, id: p.id, x: p.x, y: p.y, reason: out ? 'wall' : 'expire' });
    }
  }
}

// ------------------------------------------------------------------ hit

function overlapCenter(a, b) {
  const x0 = Math.max(a.x, b.x);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y0 = Math.max(a.y, b.y);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

function gainMeter(f, amount) {
  f.meter = Math.min(R.meterMax, f.meter + amount);
}

function damage(f, amount) {
  f.hp = Math.max(0, f.hp - amount);
  f.ghostDelayMs = R.damageGhostDelayMs;
}

/** Lawan terpojok: dorongan yang tidak bisa diterima lawan dialihkan ke penyerang. */
function cornerPush(atk, def, dir, kbx) {
  const half = def.def.pushbox.w / 2;
  const cornered = dir > 0 ? def.x + half >= STAGE.right - R.cornerMargin : def.x - half <= STAGE.left + R.cornerMargin;
  if (cornered) atk.pushVx = -dir * kbx * R.cornerPushback;
}

/**
 * Cek & terapkan semua hit tick ini secara simultan (adil untuk trade P1/P2):
 * status guard dihitung dulu, tiap defender maksimal satu hit per tick.
 */
export function resolveHits(match) {
  const { fighters } = match;
  const hits = [];
  for (let i = 0; i < 2; i++) {
    const atk = fighters[i];
    const def = fighters[1 - i];
    const hurt = hurtboxOf(def);
    const box = attackBoxOf(atk);
    if (hurt && box && rectsOverlap(box, hurt)) {
      hits.push({ attacker: i, melee: true, move: atk.move, box, hurt, dir: Math.sign(def.x - atk.x) || atk.facing });
    }
  }
  for (const p of match.projectiles) {
    if (!p.alive) continue;
    const hurt = hurtboxOf(fighters[1 - p.owner]);
    const box = projectileRect(p);
    if (hurt && rectsOverlap(box, hurt)) hits.push({ attacker: p.owner, melee: false, projectile: p, move: p.move, box, hurt, dir: p.dir });
  }
  const guarding = fighters.map(isGuarding);
  const taken = [false, false];
  for (const h of hits) {
    const d = 1 - h.attacker;
    if (taken[d]) continue;
    taken[d] = true;
    applyHit(match, h, guarding[d]);
  }
  return hits.length;
}

function applyHit(match, h, guarded) {
  const atk = match.fighters[h.attacker];
  const def = match.fighters[1 - h.attacker];
  const m = h.move;
  const at = overlapCenter(h.box, h.hurt);
  if (h.melee) atk.hasHit = true;
  else {
    h.projectile.alive = false;
    match.events.push({ type: 'projectileEnd', who: h.attacker, id: h.projectile.id, x: at.x, y: at.y, reason: guarded ? 'block' : 'hit' });
  }
  const base = { attacker: h.attacker, target: 1 - h.attacker, x: at.x, y: at.y, dir: h.dir, moveId: m.id, slot: m.slot, strength: m.strength };

  if (guarded) {
    const chip = m.damage * R.chipRatio;
    damage(def, chip);
    gainMeter(atk, m.meterGain * R.meter.attackerOnBlock);
    gainMeter(def, m.meterGain * R.meter.defenderOnBlock);
    if (def.hp > 0) {
      enterBlockstun(def, { frames: m.blockstun, vx: h.dir * m.knockback.x * R.blockPushRatio });
      match.hitstopMs = Math.max(match.hitstopMs, m.hitstopMs * R.blockHitstopRatio);
      match.events.push({ ...base, type: 'block', chip });
    } else {
      knockOut(match, def, h, base, chip, 1);
    }
    if (h.melee) cornerPush(atk, def, h.dir, m.knockback.x * R.blockPushRatio);
    return;
  }

  const n = def.state === 'hitstun' ? def.comboCount + 1 : 1;
  const dmg = m.damage * comboScale(n);
  damage(def, dmg);
  def.comboCount = n;
  def.comboDamage = (n === 1 ? 0 : def.comboDamage) + dmg;
  def.flashMs = R.hitFlashMs;
  gainMeter(atk, m.meterGain * R.meter.attackerOnHit);
  gainMeter(def, m.meterGain * R.meter.defenderOnHit);
  if (def.hp > 0) {
    enterHitstun(def, { frames: m.hitstun, vx: h.dir * m.knockback.x, vy: m.knockback.y });
    match.hitstopMs = Math.max(match.hitstopMs, m.hitstopMs);
    match.events.push({ ...base, type: 'hit', damage: dmg, combo: n, ko: false });
  } else {
    knockOut(match, def, h, base, dmg, n);
  }
  if (h.melee) cornerPush(atk, def, h.dir, m.knockback.x);
}

function knockOut(match, def, h, base, dmg, n) {
  const kb = h.move.knockback;
  def.flashMs = R.hitFlashMs;
  enterKo(def, { vx: h.dir * Math.max(Math.abs(kb.x), R.koLaunch.x), vy: Math.min(kb.y, R.koLaunch.y) });
  match.hitstopMs = Math.max(match.hitstopMs, R.koHitstopMs);
  match.events.push({ ...base, type: 'hit', damage: dmg, combo: n, ko: true });
  match.events.push({ type: 'ko', loser: base.target, winner: base.attacker, x: base.x, y: base.y });
}

// ------------------------------------------------------------------ pushbox & batas panggung

function clampToStage(f) {
  const half = f.def.pushbox.w / 2;
  const lo = STAGE.left + half;
  const hi = STAGE.right - half;
  const before = f.x;
  f.x = Math.min(hi, Math.max(lo, f.x));
  return f.x - before;
}

/** Pisahkan pushbox yang tumpang tindih; fighter yang mentok dinding tidak tembus. */
export function resolvePush(match) {
  const [a, b] = match.fighters;
  clampToStage(a);
  clampToStage(b);
  const pa = pushboxOf(a);
  const pb = pushboxOf(b);
  const vOverlap = pa.y < pb.y + pb.h && pa.y + pa.h > pb.y;
  if (!vOverlap) return;
  const minDist = (pa.w + pb.w) / 2;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minDist) return;
  const sA = dx > 0 ? -1 : dx < 0 ? 1 : (a.facing >= 0 ? -1 : 1);
  const half = (minDist - Math.abs(dx)) / 2;
  a.x += sA * half;
  b.x -= sA * half;
  if (clampToStage(a) !== 0) b.x = a.x - sA * minDist;
  if (clampToStage(b) !== 0) a.x = b.x + sA * minDist;
  clampToStage(a);
}

// ------------------------------------------------------------------ akhir babak

/** Cek KO / waktu habis. Mengembalikan roundResult atau null. */
export function checkRoundEnd(match) {
  const [a, b] = match.fighters;
  let result = null;
  if (a.hp <= 0 || b.hp <= 0) {
    result = a.hp <= 0 && b.hp <= 0 ? { winner: null, reason: 'doubleKo' } : { winner: a.hp <= 0 ? 1 : 0, reason: 'ko' };
  } else if (match.timerFrames <= 0) {
    const ra = a.hp / a.def.maxHp;
    const rb = b.hp / b.def.maxHp;
    result = { winner: ra > rb ? 0 : rb > ra ? 1 : null, reason: 'time' };
  }
  if (result) endRound(match, result);
  return result;
}

function endRound(match, result) {
  match.phase = 'roundOver';
  match.roundResult = { round: match.round, ...result };
  match.results.push(match.roundResult);
  if (result.winner !== null) match.wins[result.winner] += 1;
  match.events.push({ type: 'roundEnd', ...match.roundResult, wins: [...match.wins] });
  const champ = match.wins.findIndex((w) => w >= R.roundsToWin);
  if (champ >= 0 || match.round >= R.maxRounds) {
    match.phase = 'matchOver';
    match.winner = champ >= 0 ? champ : null;
    match.events.push({ type: 'matchEnd', winner: match.winner });
  }
}

/** Setelah babak selesai: pemenang berpose menang begitu bisa bertindak. */
function settleRoundOver(match) {
  const w = match.roundResult?.winner;
  if (w === null || w === undefined) return;
  const f = match.fighters[w];
  if (f.state !== 'win' && f.onGround && isActionable(f)) enterWin(f);
}
