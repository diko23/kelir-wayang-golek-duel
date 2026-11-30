// Engine KELIR: alur layar (title -> intro -> fight -> roundEnd -> matchEnd), slow-mo K.O.,
// kamera (trauma shake + zoom), banner, badge combo, dan loop fixed 60 Hz.
// Modul pure: tanpa DOM. Waktu & render disuntik lewat createLoop(); input berupa snapshot.
// Hit-stop dibekukan di combat.stepCombat; engine menjalankan simulasi dengan skala waktu slow-mo.

import { FIGHTERS } from './moves.js';
import { emptySnapshot } from './input.js';
import { createMatch, startRound, stepCombat } from './combat.js';
import { createDalang } from './ai.js';

export const STEP = 1 / 60;
export const MAX_FRAME = 0.1;

/** Angka juice (CONCEPT §4). Tuning hanya di sini dan di moves.js. */
export const JUICE = Object.freeze({
  trauma: Object.freeze({ light: 0.25, heavy: 0.55, special: 0.75, ko: 1.0, block: 0.12 }),
  traumaDecay: 1.6,
  maxOffset: 14,
  maxAngle: 0.01,
  koSlowmo: Object.freeze({ scale: 0.35, ms: 1100 }),
  koZoom: 1.08,
  zoomRate: 6,
});

/** Durasi alur layar (ms, waktu nyata). */
export const FLOW = Object.freeze({
  introMs: 900,
  fightBannerMs: 700,
  roundEndMs: 2900,
  timeOverMs: 2200,
  comboHoldMs: 1300,
});

const SCREENS = ['title', 'intro', 'fight', 'roundEnd', 'matchEnd'];

export function emptySystem() {
  return { confirm: false, back: false, menuUp: false, menuDown: false, rematch: false };
}

/**
 * @param {{ seed?: number, screen?: string }} [opts]
 */
export function createGame({ seed = 2911, screen = 'title' } = {}) {
  return {
    screen,
    screenMs: 0,
    timeMs: 0,
    mode: '2p',
    menuIndex: 0,
    seed,
    match: null,
    dalang: null,
    simAccumulator: 0,
    slowmo: { scale: 1, remainingMs: 0, pending: false },
    camera: { trauma: 0, zoom: 1, targetZoom: 1, focusX: 480, focusY: 300, shakeX: 0, shakeY: 0, angle: 0 },
    banner: null,
    combo: null,
    out: [],
  };
}

function setScreen(game, screen) {
  if (!SCREENS.includes(screen)) throw new Error(`layar tidak dikenal: ${screen}`);
  game.screen = screen;
  game.screenMs = 0;
}

function showBanner(game, text, extra = {}) {
  game.banner = { text, ageMs: 0, ...extra };
}

/** Mulai match baru (dipakai menu & rematch). mode: '2p' | '1p'. */
export function startMatch(game, mode = game.mode) {
  game.mode = mode;
  game.match = createMatch();
  game.dalang = mode === '1p' ? createDalang({ seed: game.seed }) : null;
  game.simAccumulator = 0;
  game.slowmo = { scale: 1, remainingMs: 0, pending: false };
  game.combo = null;
  game.camera.trauma = 0;
  game.camera.targetZoom = 1;
  enterIntro(game);
  return game;
}

function enterIntro(game) {
  setScreen(game, 'intro');
  showBanner(game, `BABAK ${game.match.round}`);
  game.out.push({ type: 'introBanner', round: game.match.round });
}

function addTrauma(game, amount) {
  game.camera.trauma = Math.min(1, game.camera.trauma + amount);
}

/** Proses event simulasi: juice, banner, badge combo; teruskan ke main lewat game.out. */
function consumeMatchEvents(game) {
  const m = game.match;
  for (const e of m.events) {
    game.out.push(e);
    if (e.type === 'hit') {
      addTrauma(game, JUICE.trauma[e.ko ? 'ko' : e.strength] ?? JUICE.trauma.light);
      if (e.combo >= 2) game.combo = { side: e.attacker, hits: e.combo, ageMs: 0 };
    } else if (e.type === 'block') {
      addTrauma(game, JUICE.trauma.block);
    } else if (e.type === 'ko') {
      game.slowmo.pending = true;
      game.camera.focusX = e.x;
      game.camera.focusY = e.y;
      showBanner(game, 'K.O.!', { tone: 'ko' });
    } else if (e.type === 'roundEnd') {
      setScreen(game, 'roundEnd');
      if (e.reason === 'time') showBanner(game, e.winner === null ? 'SERI!' : 'WAKTU HABIS!');
      else if (e.reason === 'doubleKo') showBanner(game, 'SERI!');
    }
  }
  m.events.length = 0;
}

function updateCamera(game, dt) {
  const cam = game.camera;
  cam.trauma = Math.max(0, cam.trauma - JUICE.traumaDecay * dt);
  const shake = cam.trauma * cam.trauma;
  const t = game.timeMs / 1000;
  // noise deterministik: jumlah sinus dengan frekuensi tak sebanding
  cam.shakeX = JUICE.maxOffset * shake * (Math.sin(t * 47.3) * 0.6 + Math.sin(t * 91.7 + 1.3) * 0.4);
  cam.shakeY = JUICE.maxOffset * shake * (Math.sin(t * 53.1 + 2.1) * 0.6 + Math.sin(t * 79.9 + 0.4) * 0.4);
  cam.angle = JUICE.maxAngle * shake * Math.sin(t * 37.7 + 0.7);
  cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, JUICE.zoomRate * dt);
}

function updateSlowmo(game, dt) {
  const s = game.slowmo;
  if (s.pending && game.match && game.match.hitstopMs <= 0) {
    s.pending = false;
    s.scale = JUICE.koSlowmo.scale;
    s.remainingMs = JUICE.koSlowmo.ms;
    game.camera.targetZoom = JUICE.koZoom;
    game.out.push({ type: 'slowmoStart' });
  }
  if (s.remainingMs > 0) {
    s.remainingMs -= dt * 1000;
    if (s.remainingMs <= 0) {
      s.remainingMs = 0;
      s.scale = 1;
      game.camera.targetZoom = 1;
    }
  }
}

/** Jalankan simulasi dengan skala waktu slow-mo. snapshots = [P1, P2] (P2 diganti AI di mode 1P). */
function runSimulation(game, dt, snapshots) {
  game.simAccumulator += dt * game.slowmo.scale;
  let steps = 0;
  while (game.simAccumulator >= STEP - 1e-9 && steps < 8) {
    game.simAccumulator -= STEP;
    steps += 1;
    const m = game.match;
    const p2 = game.dalang ? game.dalang.think(m, 1) : snapshots[1];
    stepCombat(m, [snapshots[0] ?? emptySnapshot(), p2 ?? emptySnapshot()]);
    consumeMatchEvents(game);
  }
  return steps;
}

/**
 * Satu langkah waktu nyata (biasanya STEP). input = { snapshots: [p1, p2], system: {...} }.
 * Mengisi game.out dengan event untuk audio/VFX (dikosongkan pemanggil).
 */
export function update(game, dt = STEP, input = {}) {
  const snapshots = input.snapshots ?? [emptySnapshot(), emptySnapshot()];
  const sys = { ...emptySystem(), ...input.system };
  const ms = dt * 1000;
  game.timeMs += ms;
  game.screenMs += ms;
  if (game.banner) game.banner.ageMs += ms;
  if (game.combo) {
    game.combo.ageMs += ms;
    if (game.combo.ageMs > FLOW.comboHoldMs) game.combo = null;
  }
  updateCamera(game, dt);

  switch (game.screen) {
    case 'title':
      if (sys.menuUp || sys.menuDown) {
        game.menuIndex = (game.menuIndex + (sys.menuDown ? 1 : -1) + 2) % 2;
        game.out.push({ type: 'menuMove', index: game.menuIndex });
      }
      if (sys.confirm) {
        game.out.push({ type: 'menuConfirm', index: game.menuIndex });
        startMatch(game, game.menuIndex === 0 ? '2p' : '1p');
      }
      break;
    case 'intro':
      if (game.screenMs >= FLOW.introMs) {
        setScreen(game, 'fight');
        showBanner(game, 'TARUNG!');
        game.out.push({ type: 'fightBanner' });
      }
      break;
    case 'fight':
      if (game.banner && game.banner.text === 'TARUNG!' && game.banner.ageMs > FLOW.fightBannerMs) game.banner = null;
      updateSlowmo(game, dt);
      runSimulation(game, dt, snapshots);
      break;
    case 'roundEnd': {
      updateSlowmo(game, dt);
      runSimulation(game, dt, snapshots);
      const r = game.match.roundResult;
      const wait = r && r.reason === 'ko' ? FLOW.roundEndMs : FLOW.timeOverMs;
      if (game.screenMs >= wait && game.slowmo.remainingMs <= 0 && !game.slowmo.pending) {
        if (game.match.phase === 'matchOver') {
          setScreen(game, 'matchEnd');
          const w = game.match.winner;
          const name = w === null ? null : Object.values(FIGHTERS)[w].shortName;
          showBanner(game, name ? `${name} MENANG!` : 'SERI!', { sub: 'R  TANDING ULANG     ESC  MENU' });
          game.out.push({ type: 'matchBanner', winner: w });
        } else {
          startRound(game.match);
          game.match.events.length = 0;
          game.combo = null;
          enterIntro(game);
        }
      }
      break;
    }
    case 'matchEnd':
      runSimulation(game, dt, snapshots);
      if (sys.rematch) {
        game.out.push({ type: 'rematch' });
        startMatch(game);
      } else if (sys.back) {
        setScreen(game, 'title');
        game.match = null;
        game.banner = null;
        game.combo = null;
      }
      break;
    default:
      break;
  }
  return game;
}

/** Status pause/tanpa input: jalankan engine n langkah (untuk test & staging screenshot). */
export function advance(game, steps, inputFn = () => ({})) {
  for (let i = 0; i < steps; i++) {
    update(game, STEP, inputFn(i, game));
    game.out.length = 0;
  }
  return game;
}

/**
 * Loop fixed timestep. now() dalam ms, raf(cb) menjadwalkan frame berikutnya.
 * update(dt) dipanggil 0..n kali per frame (dt = STEP), render(alpha) sekali per frame.
 * Selisih waktu per frame di-clamp MAX_FRAME (tab yang tertidur tidak memicu ledakan langkah).
 */
export function createLoop({ now, raf, update: onUpdate, render }) {
  let last = null;
  let acc = 0;
  let running = false;
  function frame() {
    if (!running) return;
    const t = now();
    const dt = last === null ? 0 : Math.min(MAX_FRAME, (t - last) / 1000);
    last = t;
    acc += dt;
    let n = 0;
    while (acc >= STEP - 1e-9) {
      onUpdate(STEP);
      acc -= STEP;
      n += 1;
    }
    render(acc / STEP, n);
    raf(frame);
  }
  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      raf(frame);
    },
    stop() {
      running = false;
    },
    /** Untuk test: satu frame dengan waktu sekarang. */
    tick: frame,
    get running() {
      return running;
    },
  };
}
