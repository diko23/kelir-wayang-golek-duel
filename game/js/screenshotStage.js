// Staging screenshot deterministik KELIR (?shot=1..4). Setiap shot menjalankan engine + simulasi
// asli dengan input skrip, lalu membekukan frame paling fotogenik. Tidak ada posisi boneka yang
// "ditempel": state awal diatur (HP, posisi, ronde), sisanya hasil simulasi. Modul pure.

import { emptySnapshot } from './input.js';
import { createGame, startMatch, update, STEP } from './engine.js';
import { createVfx, feedVfx } from './vfx.js';

export const SHOT_NAMES = Object.freeze({
  1: '01-title-select',
  2: '02-midfight-clash',
  3: '03-ko-dramatic',
  4: '04-stage1-special',
});

const S = (o = {}) => ({ ...emptySnapshot(), ...o });

/** Satu tick engine + teruskan event ke VFX (sama seperti loop di main.js). */
function tick(game, vfx, input = {}) {
  update(game, STEP, input);
  for (const e of game.out) if (game.match) feedVfx(vfx, game.match.fighters, e);
  game.out.length = 0;
  vfx.update(STEP * game.slowmo.scale);
}

/** Match 2P yang langsung di layar fight (intro dilewati), lalu state awal diatur. */
function stagedFight(game, setup) {
  startMatch(game, '2p');
  game.screen = 'fight';
  game.screenMs = 0;
  game.banner = null;
  game.out.length = 0;
  setup(game.match);
  return game.match;
}

function shotTitle() {
  const game = createGame({ seed: 11 });
  const vfx = createVfx({ seed: 11 });
  for (let i = 0; i < 54; i++) tick(game, vfx);
  return { game, vfx };
}

/** Arjuna: lompat Tendang Selendang -> Sabet Tuding -> cancel Tusuk Keris (3 HIT) di babak 2. */
function shotClash() {
  const game = createGame({ seed: 22 });
  const vfx = createVfx({ seed: 22 });
  stagedFight(game, (m) => {
    Object.assign(m, { round: 2, wins: [1, 0], timerFrames: 61 * 60 });
    Object.assign(m.fighters[0], { x: 330, hp: 64, ghostHp: 64, meter: 58 });
    Object.assign(m.fighters[1], { x: 500, meter: 36 });
  });
  let hits = 0;
  let after = -1;
  for (let t = 0; t < 400; t++) {
    tick(game, vfx, { snapshots: [S({ up: t < 2, right: t < 2, light: t === 39 || t === 56, heavy: t === 63 }), S()] });
    if (hits < 3) hits = game.match.fighters[1].comboCount;
    if (hits >= 3 && after < 0) after = 0;
    // hit-stop (6 tick) + hit flash 75 ms selesai: Rahwana tampil berwarna, spark masih mekar
    if (after >= 0 && ++after > 11) break;
  }
  return { game, vfx };
}

/** K.O. babak 1: Tusuk Keris Arjuna menghabisi Rahwana, slow-mo + zoom + banner K.O.! */
function shotKo() {
  const game = createGame({ seed: 33 });
  const vfx = createVfx({ seed: 33 });
  stagedFight(game, (m) => {
    Object.assign(m, { timerFrames: 47 * 60 });
    Object.assign(m.fighters[0], { x: 360, hp: 41, ghostHp: 41, meter: 30 });
    Object.assign(m.fighters[1], { x: 520, hp: 12, ghostHp: 12, meter: 64 });
  });
  let koAt = -1;
  for (let t = 0; t < 600; t++) {
    tick(game, vfx, { snapshots: [S({ heavy: t === 0 }), S()] });
    if (koAt < 0 && game.slowmo.remainingMs > 0) koAt = t;
    if (koAt >= 0 && t - koAt >= 14) break;
  }
  return { game, vfx };
}

/** Rahwana melepas Amuk Dasamuka di Stage 1, Arjuna melompat di atas gelombang. */
function shotSpecial() {
  const game = createGame({ seed: 44 });
  const vfx = createVfx({ seed: 44 });
  stagedFight(game, (m) => {
    Object.assign(m, { round: 3, wins: [1, 1], timerFrames: 34 * 60 });
    Object.assign(m.fighters[0], { x: 430, hp: 71, ghostHp: 71, meter: 44 });
    Object.assign(m.fighters[1], { x: 650, hp: 83, ghostHp: 83, meter: 100 });
  });
  for (let t = 0; t < 21; t++) tick(game, vfx, { snapshots: [S({ up: t >= 4 && t < 6 }), S({ special: t === 0 })] });
  return { game, vfx };
}

const SHOTS = { 1: shotTitle, 2: shotClash, 3: shotKo, 4: shotSpecial };

/** State beku deterministik untuk screenshot n (1..4): { game, vfx }. */
export function stageShot(n) {
  const fn = SHOTS[n];
  if (!fn) throw new Error(`shot tidak dikenal: ${n}`);
  return fn();
}
