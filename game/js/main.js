// Bootstrap KELIR — versi checkpoint (sementara, diganti total di Wave 3).
// ?view=wave2 (default): 1 frame statis dari simulasi asli: combo 3 hit Arjuna, Tusuk Keris
//                        mengenai Rahwana, di Stage 1 + HUD.
// ?view=poses          : lembar pose kedua boneka (semua state + strike tiap move).
// ?view=title          : title screen dengan boneka asli.
// ?view=wave1          : kartu pratinjau Wave 1 (wave1Preview.js, dihapus di Wave 3).

import { initTextures } from './textures.js';
import { createAudio } from './audio.js';
import { KeyboardSource, emptySnapshot } from './input.js';
import { STAGE, getMove, totalFrames } from './moves.js';
import { createFighter } from './fighters.js';
import { createMatch, stepCombat } from './combat.js';
import { drawBackground, drawKelir, drawProps, drawGebog, drawLamp, blencongPos } from './stageRenderer.js';
import { drawPuppet, drawPuppetShadows } from './puppetRenderer.js';
import { createVfx, drawAttackSmear, drawProjectile, drawWave, drawMeterAura } from './vfx.js';
import { drawHud, drawTitleScreen, drawNameplates, text, FONT_STACK } from './hud.js';
import { PALETTE as P, withAlpha } from './palette.js';
import { renderWave1Preview } from './wave1Preview.js';

const FONT_TIMEOUT_MS = 1500;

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

// ------------------------------------------------------------------ komposisi layer (design §5)

function renderFight(ctx, match, vfx, { t, combo }) {
  const lamp = blencongPos(t);
  drawBackground(ctx);
  drawKelir(ctx, t);
  drawPuppetShadows(ctx, match.fighters, { t, lampX: lamp.x });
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
  drawHud(ctx, match, { t, combo });
}

/** Jalankan simulasi asli sampai combo 3 hit Arjuna mendarat, lalu bekukan beberapa tick kemudian. */
function stageWave2Frame() {
  const match = createMatch();
  const vfx = createVfx({ seed: 29 });
  const S = (o = {}) => ({ ...emptySnapshot(), ...o });
  // konteks babak 2: Arjuna sudah menang babak 1 dan sempat kena di babak ini
  Object.assign(match, { round: 2, wins: [1, 0], timerFrames: 61 * 60 });
  Object.assign(match.fighters[0], { hp: 64, ghostHp: 64, meter: 58 });
  match.fighters[0].x = 330;
  match.fighters[1].x = 500;
  let hits = 0;
  let after = -1;
  let comboAge = 0;
  for (let t = 0; t < 240; t++) {
    stepCombat(match, [S({ up: t < 2, right: t < 2, light: t === 39 || t === 56, heavy: t === 63 }), S()]);
    for (const e of match.events) {
      const ids = (i) => match.fighters[i].id;
      if (e.type === 'hit') {
        hits += 1;
        comboAge = 0;
        vfx.spawnHit(e, ids(e.attacker), ids(e.target));
      } else if (e.type === 'block') vfx.spawnBlock(e, ids(e.target));
      else if (e.type === 'land') vfx.spawnDust(e.x, ids(e.who));
    }
    match.events.length = 0;
    vfx.update();
    comboAge += 1000 / 60;
    if (hits >= 3 && after < 0) after = 0;
    // tunggu hit-stop (6 tick) + hit flash 75 ms selesai supaya boneka terlihat utuh
    if (after >= 0 && ++after > 11) break;
  }
  return { match, vfx, combo: { side: 0, hits: match.fighters[1].comboCount, ageMs: comboAge } };
}

function renderWave2(ctx) {
  const { match, vfx, combo } = stageWave2Frame();
  renderFight(ctx, match, vfx, { t: 1.4, combo });
}

// ------------------------------------------------------------------ lembar pose

function renderPoses(ctx) {
  const t = 0.6;
  drawBackground(ctx);
  ctx.fillStyle = P.KELIR_BRIGHT;
  ctx.fillRect(0, 0, 960, 540);
  const cells = [
    ['idle'], ['walk'], ['block'], ['crouch'], ['jump'], ['hitstun'],
    ['light'], ['heavy'], ['air'], ['special'], ['ko'], ['win'],
  ];
  const rows = [['arjuna', 0], ['arjuna', 6], ['rahwana', 0], ['rahwana', 6]];
  rows.forEach(([id, start], row) => {
    const baseY = 128 + row * 135;
    ctx.fillStyle = withAlpha('KELIR_WARM', 0.6);
    ctx.fillRect(0, baseY, 960, 3);
    for (let c = 0; c < 6; c++) {
      const [name] = cells[start + c];
      const f = createFighter(id);
      f.x = 80 + c * 160;
      f.y = baseY;
      if (['light', 'heavy', 'air', 'special'].includes(name)) {
        const mv = getMove(id, name);
        Object.assign(f, { state: 'attack', move: mv, moveFrame: mv.startup, onGround: !mv.airOnly });
      } else {
        Object.assign(f, { state: name, vx: name === 'walk' ? 150 : 0, walkPhase: 0.25, stunFrames: 10, onGround: name !== 'jump', vy: -200 });
        if (name === 'ko') f.cempuritTilt = -f.facing * 0.9;
        if (name === 'hitstun') f.cempuritTilt = -0.25;
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(c * 160, baseY - 132, 160, 135);
      ctx.clip();
      ctx.translate(f.x, f.y);
      ctx.scale(0.5, 0.5);
      ctx.translate(-f.x, -f.y);
      drawPuppet(ctx, f, { t });
      ctx.restore();
      text(ctx, `${id.toUpperCase()} · ${name.toUpperCase()}`, f.x, baseY - 116, { size: 11, fill: P.INK_OUTLINE, spacing: 1 });
    }
  });
  void totalFrames;
}

// ------------------------------------------------------------------ title

function renderTitle(ctx) {
  const t = 0.9;
  const xs = [236, 738];
  const puppets = xs.map((x, i) => {
    const f = createFighter(i === 0 ? 'arjuna' : 'rahwana');
    f.x = x;
    return f;
  });
  drawBackground(ctx);
  drawKelir(ctx, t);
  drawPuppetShadows(ctx, puppets, { t, lampX: blencongPos(t).x, scale: 1.12 });
  drawProps(ctx, t, { lamp: false });
  drawTitleScreen(ctx, { menuIndex: 0, t });
  for (const f of puppets) drawPuppet(ctx, f, { t, scale: 1.12 });
  drawGebog(ctx);
  drawNameplates(ctx, xs);
  drawLamp(ctx, t);
}

// ------------------------------------------------------------------ boot

const VIEWS = { wave2: renderWave2, poses: renderPoses, title: renderTitle, wave1: renderWave1Preview };

async function boot() {
  const canvas = document.getElementById('kelir');
  const ctx = canvas.getContext('2d');
  const fontLoaded = await loadDisplayFont();
  initTextures();
  const view = new URLSearchParams(location.search).get('view') ?? 'wave2';
  (VIEWS[view] ?? renderWave2)(ctx);
  canvas.dataset.ready = '1';
  canvas.dataset.view = view;
  canvas.dataset.font = fontLoaded ? 'chakra-petch' : 'fallback';

  // Papan uji audio: F/J clack, G/K kendang, H/L gong, tombol lain saron. M = mute.
  const audio = createAudio();
  const keys = new KeyboardSource().attach(window);
  const SOUND_FOR = { KeyF: 'woodClack', KeyJ: 'woodClack', KeyG: 'kendangThump', KeyK: 'kendangThump', KeyH: 'gong', KeyL: 'gong' };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    audio.unlock();
    if (keys.systemPressed('mute')) audio.toggleMute();
    else audio.play(SOUND_FOR[e.code] ?? 'uiSelect');
    keys.endFrame();
  });
  void STAGE;
}

boot();
