// Bootstrap KELIR: satu-satunya modul yang menyentuh DOM (canvas, keyboard, font, AudioContext).
// ?shot=1..4 : render satu frame beku deterministik dari screenshotStage.js (untuk screenshots/).
// ?debug=1   : expose window.KELIR_DEBUG = { game, vfx, audio } untuk play-test otomatis.

import { PALETTE as P } from './palette.js';
import { initTextures } from './textures.js';
import { createAudio } from './audio.js';
import { KeyboardSource } from './input.js';
import { createFighter } from './fighters.js';
import { createGame, update as updateGame, createLoop } from './engine.js';
import { stageShot } from './screenshotStage.js';
import { drawBackground, drawKelir, drawProps, drawGebog, drawLamp, blencongPos } from './stageRenderer.js';
import { drawPuppet, drawPuppetShadows } from './puppetRenderer.js';
import { createVfx, feedVfx, drawAttackSmear, drawProjectile, drawWave, drawMeterAura } from './vfx.js';
import { drawHud, drawBanner, drawTitleScreen, drawNameplates, text, FONT_STACK } from './hud.js';

const FONT_TIMEOUT_MS = 1500;
const W = 960;
const H = 540;
const TITLE_X = [236, 738];
const titlePuppets = [createFighter('arjuna', { x: TITLE_X[0] }), createFighter('rahwana', { x: TITLE_X[1] })];

async function loadDisplayFont() {
  if (!document.fonts?.load) return false;
  try {
    const faces = await Promise.race([
      document.fonts.load(`700 48px ${FONT_STACK}`),
      new Promise((resolve) => setTimeout(() => resolve([]), FONT_TIMEOUT_MS)),
    ]);
    return faces.length > 0;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ render (design §5)

function renderTitle(ctx, game, t) {
  drawBackground(ctx);
  drawKelir(ctx, t);
  drawPuppetShadows(ctx, titlePuppets, { t, lampX: blencongPos(t).x, scale: 1.12 });
  drawProps(ctx, t, { lamp: false });
  drawTitleScreen(ctx, { menuIndex: game.menuIndex, t });
  for (const f of titlePuppets) drawPuppet(ctx, f, { t, scale: 1.12 });
  drawGebog(ctx);
  drawNameplates(ctx, TITLE_X);
  drawLamp(ctx, t);
}

function renderFight(ctx, game, vfx, t) {
  const { match, camera: cam } = game;
  ctx.save();
  ctx.translate(cam.shakeX, cam.shakeY);
  ctx.translate(cam.focusX, cam.focusY);
  ctx.rotate(cam.angle);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.focusX, -cam.focusY);
  drawBackground(ctx);
  drawKelir(ctx, t);
  drawPuppetShadows(ctx, match.fighters, { t, lampX: blencongPos(t).x });
  drawProps(ctx, t);
  for (const f of match.fighters) drawMeterAura(ctx, f, t);
  const order = [...match.fighters].sort((a, b) => (a.state === 'attack') - (b.state === 'attack'));
  for (const f of order) drawPuppet(ctx, f, { t });
  for (const f of match.fighters) {
    drawAttackSmear(ctx, f);
    drawWave(ctx, f);
  }
  for (const p of match.projectiles) drawProjectile(ctx, p);
  vfx.draw(ctx);
  drawGebog(ctx);
  ctx.restore();
  drawHud(ctx, match, { t, combo: game.combo });
}

function render(ctx, game, vfx, { muted = false } = {}) {
  const t = game.timeMs / 1000;
  ctx.fillStyle = P.NIGHT_DEEP;
  ctx.fillRect(0, 0, W, H);
  if (game.screen === 'title' || !game.match) renderTitle(ctx, game, t);
  else renderFight(ctx, game, vfx, t);
  drawBanner(ctx, game.banner);
  if (muted) text(ctx, 'SUARA MATI (M)', W - 14, H - 14, { size: 12, align: 'right', fill: P.KELIR_WARM, outlineWidth: 4, spacing: 1 });
}

// ------------------------------------------------------------------ audio dari event

function playEvent(audio, e) {
  switch (e.type) {
    case 'menuMove':
    case 'rematch':
      audio.play('uiSelect');
      break;
    case 'menuConfirm':
    case 'introBanner':
    case 'matchBanner':
      audio.play('roundStart');
      break;
    case 'fightBanner':
      audio.play('kendangThump');
      break;
    case 'attack':
      if (e.slot === 'special') audio.play('saron', { note: 4, octave: 2, gain: 0.3 });
      break;
    case 'hit':
      if (e.ko) {
        audio.play('kendangThump');
        audio.play('gong', { delay: 0.04 });
      } else if (e.strength === 'light') audio.play('woodClack');
      else {
        audio.play('kendangThump');
        audio.play('woodClack', { gain: 0.45 });
      }
      if (e.combo >= 2) audio.play('saron', { note: e.combo - 2, octave: 2, gain: 0.26, delay: 0.05 });
      break;
    case 'block':
      audio.play('woodClack', { gain: 0.45 });
      break;
    case 'koLand':
      audio.play('kendangThump', { gain: 0.6 });
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------------ boot

async function boot() {
  const canvas = document.getElementById('kelir');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const fontLoaded = await loadDisplayFont();
  initTextures();
  canvas.dataset.font = fontLoaded ? 'chakra-petch' : 'fallback';

  const shot = Number(params.get('shot'));
  if (shot >= 1 && shot <= 4) {
    const { game, vfx } = stageShot(shot);
    render(ctx, game, vfx);
    canvas.dataset.shot = String(shot);
    canvas.dataset.ready = '1';
    return;
  }

  const game = createGame({ seed: (Date.now() & 0xffff) + 1 });
  const vfx = createVfx({ seed: 7 });
  const audio = createAudio();
  const keys = new KeyboardSource().attach(window);
  const unlock = () => audio.unlock();
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
  canvas.focus();
  if (params.get('debug') === '1') window.KELIR_DEBUG = { game, vfx, audio };

  const loop = createLoop({
    now: () => performance.now(),
    raf: (cb) => requestAnimationFrame(cb),
    update: (dt) => {
      if (keys.systemPressed('mute')) audio.toggleMute();
      const p1 = keys.snapshot('p1');
      const p2 = keys.snapshot('p2');
      // Mode 1P: pemain boleh memakai kedua set tombol; P2 dikendalikan Dalang AI.
      const solo = game.mode === '1p' && game.screen !== 'title';
      const merged = solo ? Object.fromEntries(Object.keys(p1).map((k) => [k, p1[k] || p2[k]])) : p1;
      updateGame(game, dt, {
        snapshots: [merged, p2],
        system: {
          confirm: keys.systemPressed('confirm'),
          back: keys.systemPressed('back'),
          menuUp: keys.systemPressed('menuUp'),
          menuDown: keys.systemPressed('menuDown'),
          rematch: keys.systemPressed('rematch'),
        },
      });
      for (const e of game.out) {
        playEvent(audio, e);
        if (game.match) feedVfx(vfx, game.match.fighters, e);
      }
      game.out.length = 0;
      vfx.update(dt * game.slowmo.scale);
      keys.endFrame();
    },
    render: () => render(ctx, game, vfx, { muted: audio.isMuted() }),
  });
  loop.start();
  canvas.dataset.ready = '1';
}

boot();
