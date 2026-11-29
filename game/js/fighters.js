// Fighter FSM KELIR: satu tick 60 Hz per panggilan stepFighter().
// State: idle, walk, crouch, block, jump, land, attack, hitstun, blockstun, ko, win.
// Modul pure (tanpa DOM). Aturan hit/damage ada di combat.js; file ini hanya transisi state,
// gerak, gravitasi, input buffer, dan data visual (squash, cempuritTilt) yang dibaca renderer.

import {
  FPS, STAGE, COMBAT_RULES, getFighter, resolveAttack, totalFrames, phaseAt, activeHitbox, toWorldRect,
} from './moves.js';

export const DT = 1 / FPS;
export const STEP_MS = 1000 / FPS;

export const STATES = Object.freeze(['idle', 'walk', 'crouch', 'block', 'jump', 'land', 'attack', 'hitstun', 'blockstun', 'ko', 'win']);
const ACTIONABLE = new Set(['idle', 'walk', 'crouch', 'block']);
const GUARD_STATES = new Set(['idle', 'walk', 'crouch', 'block', 'blockstun']);
const ATTACK_PRIORITY = ['special', 'heavy', 'light'];

export function createFighter(id, { x, facing } = {}) {
  const def = getFighter(id);
  const f = {
    id, def, side: def.side,
    x: 0, y: STAGE.groundY, vx: 0, vy: 0, pushVx: 0, facing: 1, onGround: true,
    hp: def.maxHp, ghostHp: def.maxHp, ghostDelayMs: 0, meter: 0,
    state: 'idle', stateFrame: 0,
    move: null, moveFrame: 0, hasHit: false, spawned: false, airAttackUsed: false,
    prejump: 0, jumpDir: 0, crouching: false, guard: false,
    stunFrames: 0, comboCount: 0, comboDamage: 0,
    flashMs: 0, squash: { sx: 1, sy: 1 }, cempuritTilt: 0, walkPhase: 0, koDir: 0,
  };
  resetFighter(f, { x: x ?? STAGE.spawnX[def.side], facing: facing ?? (def.side === 0 ? 1 : -1), keepMeter: false });
  return f;
}

/** Reset ke awal babak. Meter dibawa ke babak berikutnya kalau keepMeter. */
export function resetFighter(f, { x, facing, keepMeter = COMBAT_RULES.meterCarryOver }) {
  Object.assign(f, {
    x, y: STAGE.groundY, vx: 0, vy: 0, pushVx: 0, facing, onGround: true,
    hp: f.def.maxHp, ghostHp: f.def.maxHp, ghostDelayMs: 0, meter: keepMeter ? f.meter : 0,
    state: 'idle', stateFrame: 0, move: null, moveFrame: 0, hasHit: false, spawned: false,
    airAttackUsed: false, prejump: 0, jumpDir: 0, crouching: false, guard: false,
    stunFrames: 0, comboCount: 0, comboDamage: 0, flashMs: 0, cempuritTilt: 0, walkPhase: 0, koDir: 0,
  });
  f.squash = { sx: 1, sy: 1 };
  return f;
}

export function setState(f, state) {
  if (f.state !== state) {
    f.state = state;
    f.stateFrame = 0;
  }
}

function emit(events, e) {
  if (events) events.push(e);
}

/** Squash/stretch sesaat (kembali ke 1 di updateVisual). */
export function kickSquash(f, sx, sy) {
  f.squash.sx = sx;
  f.squash.sy = sy;
}

// ------------------------------------------------------------------ transisi dipanggil combat.js

export function startAttack(f, m, events) {
  setState(f, 'attack');
  f.stateFrame = 0;
  f.move = m;
  f.moveFrame = 0;
  f.hasHit = false;
  f.spawned = false;
  if (m.meterCost) f.meter = Math.max(0, f.meter - m.meterCost);
  if (f.onGround) f.vx = 0;
  if (m.airOnly) f.airAttackUsed = true;
  f.guard = false;
  f.crouching = false;
  emit(events, { type: 'attack', who: f.side, moveId: m.id, slot: m.slot, strength: m.strength });
}

export function enterHitstun(f, { frames, vx, vy }) {
  setState(f, 'hitstun');
  f.stateFrame = 0;
  f.stunFrames = frames;
  f.move = null;
  f.guard = false;
  f.crouching = false;
  f.vx = vx;
  if (vy < 0) {
    f.onGround = false;
    f.vy = vy;
  } else if (!f.onGround) {
    f.vy = Math.max(f.vy, 0) + vy;
  }
  kickSquash(f, 0.9, 1.08);
}

export function enterBlockstun(f, { frames, vx }) {
  setState(f, 'blockstun');
  f.stateFrame = 0;
  f.stunFrames = frames;
  f.move = null;
  f.vx = vx;
  kickSquash(f, 0.95, 1.03);
}

export function enterKo(f, { vx, vy }) {
  setState(f, 'ko');
  f.move = null;
  f.guard = false;
  f.crouching = false;
  f.stunFrames = 0;
  f.vx = vx;
  f.vy = vy;
  f.onGround = false;
  f.koDir = Math.sign(vx) || -f.facing;
  kickSquash(f, 0.86, 1.12);
}

export function enterWin(f) {
  setState(f, 'win');
  f.vx = 0;
  f.guard = false;
  f.crouching = false;
}

// ------------------------------------------------------------------ query

/** Hurtbox dunia, atau null kalau tidak bisa dikenai (KO). */
export function hurtboxOf(f) {
  if (f.state === 'ko') return null;
  const hb = f.def.hurtbox;
  let r = hb.stand;
  if (!f.onGround) r = hb.air;
  else if (f.crouching && (f.state === 'crouch' || f.state === 'block' || f.state === 'blockstun')) r = hb.crouch;
  return toWorldRect(r, f.x, f.y, f.facing);
}

export function pushboxOf(f) {
  const { w, h } = f.def.pushbox;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

/** Hitbox serangan dunia yang aktif tick ini (null kalau tidak ada / sudah kena). */
export function attackBoxOf(f) {
  if (f.state !== 'attack' || f.hasHit) return null;
  const r = activeHitbox(f.move, f.moveFrame);
  return r ? toWorldRect(r, f.x, f.y, f.facing) : null;
}

/** Sedang menahan block yang sah (di darat, tidak menyerang). */
export function isGuarding(f) {
  return f.guard && f.onGround && GUARD_STATES.has(f.state);
}

export function isActionable(f) {
  return ACTIONABLE.has(f.state);
}

// ------------------------------------------------------------------ tick

/**
 * Satu tick simulasi untuk satu fighter.
 * @param {object} f FighterState
 * @param {import('./input.js').PlayerInput} input sudah di-update tick ini
 * @param {object} opp FighterState lawan (untuk facing)
 * @param {{ threatened?: boolean, events?: object[], control?: boolean }} [opts]
 *   threatened: lawan sedang mengancam (block stance kalau menahan mundur);
 *   control:false = abaikan input (setelah babak selesai).
 */
export function stepFighter(f, input, opp, { threatened = false, events = null, control = true } = {}) {
  tickTimers(f);
  f.stateFrame += 1;

  switch (f.state) {
    case 'attack':
      f.moveFrame += 1;
      if (control && tryCancel(f, input, events)) break;
      if (f.moveFrame >= totalFrames(f.move)) endAttack(f);
      break;
    case 'hitstun':
      if (f.stunFrames > 0) f.stunFrames -= 1;
      if (f.stunFrames <= 0 && f.onGround) recover(f);
      break;
    case 'blockstun':
      f.guard = control && input.isHoldingBack(f.facing);
      if (f.stunFrames > 0) f.stunFrames -= 1;
      if (f.stunFrames <= 0) setState(f, f.crouching ? 'crouch' : 'idle');
      break;
    case 'land':
      if (f.stateFrame >= f.def.landingLagFrames) setState(f, 'idle');
      break;
    case 'jump':
      if (f.onGround && f.prejump > 0) {
        f.prejump -= 1;
        if (f.prejump === 0) takeoff(f, events);
      }
      break;
    default:
      break;
  }

  if (ACTIONABLE.has(f.state)) {
    if (control) groundControl(f, input, opp, threatened, events);
    else idleOut(f);
  } else if (f.state === 'jump' && !f.onGround && control) {
    airControl(f, input, events);
  }

  integrate(f, events);
  updateVisual(f);
  return f;
}

function tickTimers(f) {
  if (f.flashMs > 0) f.flashMs = Math.max(0, f.flashMs - STEP_MS);
  if (f.ghostHp > f.hp) {
    if (f.ghostDelayMs > 0) f.ghostDelayMs = Math.max(0, f.ghostDelayMs - STEP_MS);
    else f.ghostHp = Math.max(f.hp, f.ghostHp - Math.max(0.35, (f.ghostHp - f.hp) * 0.1));
  } else {
    f.ghostHp = f.hp;
  }
}

function faceOpponent(f, opp) {
  if (opp && opp.x !== f.x) f.facing = Math.sign(opp.x - f.x);
}

function idleOut(f) {
  setState(f, 'idle');
  f.vx = 0;
  f.guard = false;
  f.crouching = false;
}

function groundControl(f, input, opp, threatened, events) {
  faceOpponent(f, opp);
  for (const btn of ATTACK_PRIORITY) {
    if (!input.buffered(btn)) continue;
    input.consume(btn);
    const m = resolveAttack(f.id, btn, { airborne: false, meter: f.meter });
    if (m) {
      startAttack(f, m, events);
      return;
    }
  }
  if (input.held('up')) {
    startJump(f, input.axisX());
    return;
  }
  const back = input.isHoldingBack(f.facing);
  if (input.held('down')) {
    f.crouching = true;
    f.guard = back;
    f.vx = 0;
    setState(f, back ? 'block' : 'crouch');
    return;
  }
  f.crouching = false;
  const ax = input.axisX();
  if (ax === 0) {
    f.guard = false;
    f.vx = 0;
    setState(f, 'idle');
  } else if (!back) {
    f.guard = false;
    f.vx = ax * f.def.walkSpeed;
    setState(f, 'walk');
  } else {
    f.guard = true;
    if (threatened) {
      f.vx = 0;
      setState(f, 'block');
    } else {
      f.vx = ax * f.def.backWalkSpeed;
      setState(f, 'walk');
    }
  }
}

function airControl(f, input, events) {
  if (f.airAttackUsed) return;
  for (const btn of ['heavy', 'light']) {
    if (!input.buffered(btn)) continue;
    input.consume(btn);
    startAttack(f, resolveAttack(f.id, btn, { airborne: true }), events);
    return;
  }
}

function tryCancel(f, input, events) {
  if (!f.hasHit || !f.onGround) return false;
  const routes = COMBAT_RULES.cancelRoutes[f.move.slot];
  if (!routes) return false;
  for (const btn of ['special', 'heavy']) {
    if (!routes.includes(btn) || !input.buffered(btn)) continue;
    const m = resolveAttack(f.id, btn, { airborne: false, meter: f.meter });
    if (!m) continue;
    input.consume(btn);
    startAttack(f, m, events);
    return true;
  }
  return false;
}

function endAttack(f) {
  f.move = null;
  f.moveFrame = 0;
  setState(f, f.onGround ? 'idle' : 'jump');
}

function recover(f) {
  setState(f, 'idle');
  f.stunFrames = 0;
  f.comboCount = 0;
  f.comboDamage = 0;
  f.vx = 0;
}

function startJump(f, ax) {
  setState(f, 'jump');
  f.prejump = f.def.prejumpFrames;
  f.jumpDir = ax;
  f.vx = 0;
  f.airAttackUsed = false;
  f.guard = false;
  f.crouching = false;
  kickSquash(f, 1.08, 0.9);
}

function takeoff(f, events) {
  const ax = f.jumpDir;
  f.vx = ax === 0 ? 0 : ax === f.facing ? ax * f.def.jumpForwardVx : ax * f.def.jumpBackVx;
  f.vy = f.def.jumpVy;
  f.onGround = false;
  kickSquash(f, 0.9, 1.1);
  emit(events, { type: 'jump', who: f.side });
}

function land(f, events) {
  f.y = STAGE.groundY;
  f.vy = 0;
  f.onGround = true;
  if (f.state === 'jump') {
    f.vx = 0;
    setState(f, 'idle');
    kickSquash(f, 1.12, 0.88);
    emit(events, { type: 'land', who: f.side, x: f.x });
  } else if (f.state === 'attack' && f.move?.airOnly) {
    f.move = null;
    f.vx = 0;
    setState(f, 'land');
    kickSquash(f, 1.14, 0.86);
    emit(events, { type: 'land', who: f.side, x: f.x });
  } else if (f.state === 'hitstun') {
    kickSquash(f, 1.1, 0.9);
    if (f.stunFrames <= 0) recover(f);
  } else if (f.state === 'ko') {
    f.vx *= 0.5;
    kickSquash(f, 1.16, 0.84);
    emit(events, { type: 'koLand', who: f.side, x: f.x });
  }
}

function integrate(f, events) {
  const friction = COMBAT_RULES.groundFriction;
  if (!f.onGround) {
    f.vy += f.def.gravity * DT;
    f.x += f.vx * DT;
    f.y += f.vy * DT;
    if (f.y >= STAGE.groundY) land(f, events);
  } else {
    f.x += f.vx * DT;
    if (f.state === 'hitstun' || f.state === 'blockstun' || f.state === 'ko') {
      f.vx *= friction;
      if (Math.abs(f.vx) < 2) f.vx = 0;
    }
  }
  if (f.pushVx !== 0) {
    f.x += f.pushVx * DT;
    f.pushVx *= friction;
    if (Math.abs(f.pushVx) < 2) f.pushVx = 0;
  }
}

/** Data visual murni (dibaca puppetRenderer): squash kembali ke 1, kemiringan cempurit. */
function updateVisual(f) {
  const s = f.squash;
  let tx = 1;
  let ty = 1;
  let tilt = 0;
  let rate = 0.3;
  switch (f.state) {
    case 'walk':
      f.walkPhase += Math.abs(f.vx) * DT * 0.045;
      tilt = (f.vx / f.def.walkSpeed) * 0.07;
      break;
    case 'attack': {
      const ph = phaseAt(f.move, f.moveFrame);
      if (ph === 'startup') tilt = -f.facing * 0.06;
      else if (ph === 'active') {
        tilt = f.facing * 0.11;
        tx = 1.06;
        ty = 0.96;
      } else tilt = f.facing * 0.04;
      break;
    }
    case 'hitstun':
      tilt = Math.max(-0.5, Math.min(0.5, (f.vx / 420) * 0.42));
      break;
    case 'blockstun':
      tilt = Math.sign(f.vx) * 0.1;
      break;
    case 'jump':
      tilt = (f.vx / 600) * 0.25;
      break;
    case 'ko':
      tilt = f.koDir * 1.15;
      rate = 0.1;
      break;
    default:
      break;
  }
  s.sx += (tx - s.sx) * 0.25;
  s.sy += (ty - s.sy) * 0.25;
  f.cempuritTilt += (tilt - f.cempuritTilt) * rate;
}
