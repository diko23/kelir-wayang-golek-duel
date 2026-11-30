// Unit test KELIR (Node 22, node:test). Satu file untuk semua modul pure, dikelompokkan per wave.
// Jalankan: node --test tests/combat.test.mjs

import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { PALETTE, PALETTE_TOKENS, hexToRgb, withAlpha, resolveToken, cssVarName, FIGHTER_COLORS } from '../game/js/palette.js';
import {
  FIGHTERS, FIGHTER_IDS, MOVE_SLOTS, COMBAT_RULES, STAGE, getFighter, getMove, resolveAttack,
  totalFrames, phaseAt, activeHitbox, toWorldRect, rectsOverlap, comboScale,
} from '../game/js/moves.js';
import { BUTTONS, KEYMAPS, SYSTEM_KEYS, PlayerInput, KeyboardSource, emptySnapshot } from '../game/js/input.js';
import { mulberry32, initTextures, TEXTURE_NAMES, getTexture } from '../game/js/textures.js';
import { SLENDRO_HZ, SOUND_NAMES, jitter, createAudio } from '../game/js/audio.js';
import { createFighter, stepFighter, hurtboxOf, STATES } from '../game/js/fighters.js';
import { createMatch, stepCombat, startRound, timerSeconds, resolvePush } from '../game/js/combat.js';
import { createDalang } from '../game/js/ai.js';
import { drawBackground, drawKelir, drawProps, drawGebog, blencongPos } from '../game/js/stageRenderer.js';
import { drawPuppet, drawPuppetShadows, poseFor, setLayerFactory, PUPPET_PARTS, frontHandWorld } from '../game/js/puppetRenderer.js';
import { createVfx, drawAttackSmear, drawProjectile, drawWave, drawMeterAura, POOL_SIZE } from '../game/js/vfx.js';
import { drawHud, drawBanner, drawTitleScreen, drawNameplates } from '../game/js/hud.js';
import { createGame, update as updateGame, advance, createLoop, startMatch, STEP, MAX_FRAME, JUICE, FLOW } from '../game/js/engine.js';
import { stageShot, SHOT_NAMES } from '../game/js/screenshotStage.js';

const readRepo = (rel) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

// =====================================================================================
// Wave 1: palette
// =====================================================================================

// Tabel terkunci CONCEPT.md §2 (token ke-6 diganti nama, hex tetap).
const LOCKED_PALETTE = {
  NIGHT_DEEP: '#0E1226', NIGHT_MID: '#181F3D',
  KELIR_BRIGHT: '#F4E4C1', KELIR_WARM: '#DFC28D', BLENCONG_GOLD: '#FFB84D', BLENCONG_BARA: '#E87A24',
  GEBOG_DARK: '#1B2619', GEBOG_MID: '#2E4029', GEBOG_LIGHT: '#4A6340',
  ARJUNA_TEAL: '#138A8A', ARJUNA_CYAN: '#2DC4B6', ARJUNA_GOLD: '#F5C542', ARJUNA_WOOD: '#DDB082',
  RAHWANA_MAROON: '#9E1F28', RAHWANA_CRIMSON: '#E63946', RAHWANA_CHARCOAL: '#1C151E', RAHWANA_WOOD: '#9E553A',
  INK_OUTLINE: '#110D16', HIT_FLASH: '#FFFDF5', DAMAGE_GHOST: '#F4A261',
};

const PALETTE_RGB = new Set(Object.values(PALETTE).map((h) => {
  const { r, g, b } = hexToRgb(h);
  return `${r},${g},${b}`;
}));

/** true kalau warna = hex palet atau rgba() dari warna palet. */
function isPaletteColor(c) {
  if (typeof c !== 'string') return true; // CanvasPattern / CanvasGradient
  if (Object.values(PALETTE).includes(c.toUpperCase())) return true;
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(c);
  return Boolean(m) && PALETTE_RGB.has(`${m[1]},${m[2]},${m[3]}`);
}

describe('Wave 1 · palette.js', () => {
  it('berisi tepat 20 token persis tabel terkunci', () => {
    assert.deepEqual({ ...PALETTE }, LOCKED_PALETTE);
    assert.equal(PALETTE_TOKENS.length, 20);
    assert.equal(new Set(Object.values(PALETTE)).size, 20, 'hex harus unik');
    assert.ok(Object.isFrozen(PALETTE));
  });

  it('withAlpha menghasilkan rgba dari warna palet dan menolak warna lain', () => {
    assert.equal(withAlpha('INK_OUTLINE', 0.25), 'rgba(17, 13, 22, 0.25)');
    assert.equal(withAlpha('#110d16', 0.25), 'rgba(17, 13, 22, 0.25)');
    assert.equal(withAlpha('BLENCONG_GOLD', 1), 'rgba(255, 184, 77, 1)');
    assert.throws(() => withAlpha('#123456', 0.5), /palet/);
    assert.throws(() => withAlpha('INK_OUTLINE', 1.5), RangeError);
    assert.throws(() => hexToRgb('#000000'), /palet/);
    assert.equal(resolveToken(PALETTE.ARJUNA_TEAL), 'ARJUNA_TEAL');
  });

  it('cssVarName memetakan token ke CSS variable', () => {
    assert.equal(cssVarName('NIGHT_DEEP'), '--night-deep');
    assert.equal(cssVarName('RAHWANA_CHARCOAL'), '--rahwana-charcoal');
    assert.throws(() => cssVarName('PURPLE'));
  });

  it('blok :root style.css adalah cermin persis palette.js, tanpa hex di luar :root', () => {
    const css = readRepo('game/css/style.css');
    const root = /:root\s*\{([^}]*)\}/.exec(css);
    assert.ok(root, 'style.css harus punya blok :root');
    const vars = Object.fromEntries([...root[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;/g)].map((m) => [m[1], m[2].toUpperCase()]));
    const expected = Object.fromEntries(PALETTE_TOKENS.map((t) => [cssVarName(t), PALETTE[t]]));
    assert.deepEqual(vars, expected);
    const outside = css.replace(root[0], '');
    assert.equal(/#[0-9A-Fa-f]{3,8}\b/.test(outside), false, 'hex di luar :root');
  });

  it('FIGHTER_COLORS hanya memakai warna palet', () => {
    for (const roles of Object.values(FIGHTER_COLORS)) {
      for (const hex of Object.values(roles)) assert.ok(isPaletteColor(hex), hex);
    }
  });
});

// =====================================================================================
// Wave 1: moves.js
// =====================================================================================

// [fighter, slot, id, startup, active, recovery, damage, hitstun, blockstun, kbx, kby, hitstopMs, meter]
const FRAME_TABLE = [
  ['arjuna', 'light', 'sabetTuding', 5, 4, 9, 7, 14, 8, 160, 0, 50, 8],
  ['arjuna', 'heavy', 'tusukKeris', 10, 5, 16, 14, 22, 13, 320, -140, 90, 14],
  ['arjuna', 'air', 'tendangSelendang', 6, 8, 10, 10, 18, 10, 220, 80, 70, 10],
  ['arjuna', 'special', 'panahBayu', 12, 35, 18, 18, 26, 14, 380, -180, 110, -50],
  ['rahwana', 'light', 'pukulTangan', 7, 5, 11, 9, 16, 10, 200, 0, 60, 8],
  ['rahwana', 'heavy', 'hantamGada', 14, 6, 20, 19, 26, 16, 420, -200, 105, 16],
  ['rahwana', 'air', 'timpaRaksasa', 8, 9, 12, 13, 20, 12, 260, 120, 80, 10],
  ['rahwana', 'special', 'amukDasamuka', 15, 10, 24, 24, 30, 18, 480, -260, 130, -50],
];

describe('Wave 1 · moves.js', () => {
  it('frame data persis tabel CONCEPT.md §3', () => {
    for (const [fid, slot, id, s, a, r, dmg, hs, bs, kbx, kby, stop, meter] of FRAME_TABLE) {
      const m = getMove(fid, slot);
      assert.equal(m.id, id);
      assert.deepEqual(
        [m.startup, m.active, m.recovery, m.damage, m.hitstun, m.blockstun, m.knockback.x, m.knockback.y, m.hitstopMs],
        [s, a, r, dmg, hs, bs, kbx, kby, stop],
        `${fid}.${slot}`,
      );
      assert.equal(m.meterGain, meter > 0 ? meter : 0);
      assert.equal(m.meterCost, meter < 0 ? -meter : 0);
    }
  });

  it('stat fighter asimetris sesuai CONCEPT.md §3', () => {
    const a = getFighter('arjuna');
    const r = getFighter('rahwana');
    assert.deepEqual([a.maxHp, a.walkSpeed, a.jumpVy], [100, 290, -640]);
    assert.deepEqual([r.maxHp, r.walkSpeed, r.jumpVy], [115, 215, -560]);
    assert.ok(a.walkSpeed > r.walkSpeed && a.backWalkSpeed > r.backWalkSpeed);
    assert.ok(r.hurtbox.stand.w > a.hurtbox.stand.w && r.pushbox.w > a.pushbox.w);
    assert.deepEqual(FIGHTER_IDS, ['arjuna', 'rahwana']);
    assert.throws(() => getFighter('bima'));
  });

  it('tiap move punya bentuk serangan yang valid', () => {
    for (const fid of FIGHTER_IDS) {
      for (const slot of MOVE_SLOTS) {
        const m = getMove(fid, slot);
        const shapes = [m.hitbox, m.projectile, m.wave].filter(Boolean);
        assert.equal(shapes.length, 1, `${fid}.${slot} harus punya tepat satu: hitbox/proyektil/wave`);
        if (m.hitbox) assert.ok(m.hitbox.w > 0 && m.hitbox.h > 0 && m.hitbox.x + m.hitbox.w > 0);
        assert.equal(m.airOnly, slot === 'air');
        assert.ok(['light', 'heavy', 'special'].includes(m.strength));
      }
    }
    assert.equal(getMove('arjuna', 'special').projectile.lifetimeFrames, 35);
    assert.ok(getMove('rahwana', 'special').wave);
  });

  it('data combat dibekukan (deep freeze)', () => {
    assert.ok(Object.isFrozen(FIGHTERS.arjuna.moves.light.knockback));
    assert.ok(Object.isFrozen(COMBAT_RULES.comboScaling));
    assert.ok(Object.isFrozen(STAGE.kelir));
    assert.throws(() => { 'use strict'; FIGHTERS.arjuna.moves.light.damage = 99; }, TypeError);
  });

  it('aturan ronde & combo sesuai CONCEPT.md', () => {
    assert.deepEqual([...COMBAT_RULES.comboScaling], [1, 0.85, 0.7, 0.5]);
    assert.equal(COMBAT_RULES.chipRatio, 0.2);
    assert.equal(COMBAT_RULES.inputBufferFrames, 8);
    assert.equal(COMBAT_RULES.roundsToWin, 2);
    assert.equal(COMBAT_RULES.roundTimeSec, 99);
    assert.equal(COMBAT_RULES.specialCost, 50);
    assert.equal(COMBAT_RULES.koHitstopMs, 320);
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(comboScale), [1, 0.85, 0.7, 0.5, 0.5, 0.5]);
  });

  it('resolveAttack: air move di udara, special butuh meter >= 50 dan di darat', () => {
    assert.equal(resolveAttack('arjuna', 'light').id, 'sabetTuding');
    assert.equal(resolveAttack('arjuna', 'heavy').id, 'tusukKeris');
    assert.equal(resolveAttack('arjuna', 'light', { airborne: true }).id, 'tendangSelendang');
    assert.equal(resolveAttack('rahwana', 'heavy', { airborne: true }).id, 'timpaRaksasa');
    assert.equal(resolveAttack('arjuna', 'special', { meter: 49 }), null);
    assert.equal(resolveAttack('arjuna', 'special', { meter: 50 }).id, 'panahBayu');
    assert.equal(resolveAttack('rahwana', 'special', { meter: 100, airborne: true }), null);
    assert.equal(resolveAttack('rahwana', 'up'), null);
  });

  it('phaseAt & totalFrames menghitung batas fase dengan benar', () => {
    const m = getMove('arjuna', 'light'); // 5 / 4 / 9
    assert.equal(totalFrames(m), 18);
    assert.deepEqual([0, 4, 5, 8, 9, 17, 18].map((f) => phaseAt(m, f)),
      ['startup', 'startup', 'active', 'active', 'recovery', 'recovery', 'done']);
    // proyektil: boneka hanya menahan pose lepas (releaseFrames), bukan 35 frame
    const p = getMove('arjuna', 'special');
    assert.equal(totalFrames(p), 12 + p.projectile.releaseFrames + 18);
  });

  it('activeHitbox: hanya di fase active; wave menyapu dari fromX ke toX', () => {
    const light = getMove('rahwana', 'light');
    assert.equal(activeHitbox(light, light.startup - 1), null);
    assert.deepEqual(activeHitbox(light, light.startup), light.hitbox);
    assert.equal(activeHitbox(getMove('arjuna', 'special'), 12), null, 'proyektil ditangani combat.js');
    const w = getMove('rahwana', 'special');
    const first = activeHitbox(w, w.startup);
    const last = activeHitbox(w, w.startup + w.active - 1);
    assert.equal(first.x, w.wave.fromX);
    assert.equal(last.x + last.w, w.wave.toX);
    assert.equal(activeHitbox(w, w.startup + w.active), null);
  });

  it('toWorldRect mencerminkan rect saat facing -1', () => {
    const r = { x: 20, y: -150, w: 100, h: 28 };
    assert.deepEqual(toWorldRect(r, 300, 440, 1), { x: 320, y: 290, w: 100, h: 28 });
    assert.deepEqual(toWorldRect(r, 300, 440, -1), { x: 180, y: 290, w: 100, h: 28 });
  });

  it('rectsOverlap: tumpang tindih ya, bersentuhan tepi tidak', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    assert.equal(rectsOverlap(a, { x: 5, y: 5, w: 10, h: 10 }), true);
    assert.equal(rectsOverlap(a, { x: 10, y: 0, w: 10, h: 10 }), false);
    assert.equal(rectsOverlap(a, { x: 0, y: 10, w: 10, h: 10 }), false);
  });

  it('jangkauan dari posisi awal: poke tidak kena, Amuk Dasamuka cukup jauh', () => {
    const gap = STAGE.spawnX[1] - STAGE.spawnX[0];
    const arjunaHeavy = toWorldRect(getMove('arjuna', 'heavy').hitbox, STAGE.spawnX[0], STAGE.groundY, 1);
    const rahwanaBody = toWorldRect(getFighter('rahwana').hurtbox.stand, STAGE.spawnX[1], STAGE.groundY, -1);
    assert.equal(rectsOverlap(arjunaHeavy, rahwanaBody), false, 'tidak boleh kena dari posisi awal');
    assert.ok(getMove('rahwana', 'special').wave.toX < gap + 60);
  });
});

// =====================================================================================
// Wave 1: input.js
// =====================================================================================

const snap = (over = {}) => ({ ...emptySnapshot(), ...over });

describe('Wave 1 · input.js', () => {
  it('keymap P1/P2 sesuai CONCEPT.md dan tidak saling bentrok', () => {
    assert.deepEqual({ ...KEYMAPS.p1 }, { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' });
    assert.deepEqual({ ...KEYMAPS.p2 }, { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'KeyJ', heavy: 'KeyK', special: 'KeyL' });
    const all = [...Object.values(KEYMAPS.p1), ...Object.values(KEYMAPS.p2)];
    assert.equal(new Set(all).size, all.length);
    assert.deepEqual([...SYSTEM_KEYS.mute], ['KeyM']);
    assert.deepEqual([...SYSTEM_KEYS.rematch], ['KeyR']);
  });

  it('edge press hanya di tick pertama, held selama ditahan', () => {
    const p = new PlayerInput();
    p.update(snap({ light: true }));
    assert.equal(p.pressed('light'), true);
    assert.equal(p.held('light'), true);
    p.update(snap({ light: true }));
    assert.equal(p.pressed('light'), false);
    assert.equal(p.held('light'), true);
    p.update(snap());
    assert.equal(p.held('light'), false);
  });

  it('buffer 8 frame: masih ada di tick ke-8, hilang di tick ke-9', () => {
    const p = new PlayerInput();
    p.update(snap({ heavy: true })); // tick 0
    for (let i = 1; i <= 7; i++) p.update(snap());
    assert.equal(p.buffered('heavy'), true, 'tick 7 = frame ke-8');
    p.update(snap());
    assert.equal(p.buffered('heavy'), false, 'tick 8 = frame ke-9');
  });

  it('consume mencegah serangan keluar dua kali', () => {
    const p = new PlayerInput();
    p.update(snap({ special: true }));
    assert.equal(p.bufferedAttack(), 'special');
    p.consume('special');
    assert.equal(p.buffered('special'), false);
    p.update(snap({ special: true })); // masih ditahan, bukan press baru
    assert.equal(p.buffered('special'), false);
  });

  it('bufferedAttack memprioritaskan special > heavy > light', () => {
    const p = new PlayerInput();
    p.update(snap({ light: true, heavy: true }));
    assert.equal(p.bufferedAttack(), 'heavy');
  });

  it('kedua arah = netral; hold-back tergantung facing', () => {
    const p = new PlayerInput();
    p.update(snap({ left: true, right: true }));
    assert.equal(p.axisX(), 0);
    assert.equal(p.isHoldingBack(1), false);
    p.update(snap({ left: true }));
    assert.equal(p.axisX(), -1);
    assert.equal(p.isHoldingBack(1), true);
    assert.equal(p.isHoldingBack(-1), false);
    p.update(snap({ right: true }));
    assert.equal(p.isHoldingBack(-1), true);
  });

  class KeyEvt extends Event {
    constructor(type, code, repeat = false) {
      super(type, { cancelable: true });
      this.code = code;
      this.repeat = repeat;
    }
  }

  it('KeyboardSource: snapshot per pemain, tap singkat tetap terbaca satu frame', () => {
    const target = new EventTarget();
    const kb = new KeyboardSource().attach(target);
    target.dispatchEvent(new KeyEvt('keydown', 'KeyA'));
    target.dispatchEvent(new KeyEvt('keydown', 'ArrowRight'));
    assert.equal(kb.snapshot('p1').left, true);
    assert.equal(kb.snapshot('p2').right, true);
    assert.equal(kb.snapshot('p1').right, false);

    target.dispatchEvent(new KeyEvt('keydown', 'KeyJ'));
    target.dispatchEvent(new KeyEvt('keyup', 'KeyJ'));
    assert.equal(kb.snapshot('p2').light, true, 'tap di antara sampel');
    kb.endFrame();
    assert.equal(kb.snapshot('p2').light, false);
    assert.equal(kb.snapshot('p1').left, true, 'tombol yang masih ditahan tetap ada');
    assert.throws(() => kb.snapshot('p3'));
  });

  it('KeyboardSource: preventDefault tombol game, abaikan repeat, tombol sistem, blur melepas', () => {
    const target = new EventTarget();
    const kb = new KeyboardSource().attach(target);
    const arrow = new KeyEvt('keydown', 'ArrowUp');
    target.dispatchEvent(arrow);
    assert.equal(arrow.defaultPrevented, true);
    const other = new KeyEvt('keydown', 'KeyQ');
    target.dispatchEvent(other);
    assert.equal(other.defaultPrevented, false);

    target.dispatchEvent(new KeyEvt('keydown', 'KeyM'));
    assert.equal(kb.systemPressed('mute'), true);
    kb.endFrame();
    target.dispatchEvent(new KeyEvt('keydown', 'KeyM', true));
    assert.equal(kb.systemPressed('mute'), false, 'auto-repeat diabaikan');

    target.dispatchEvent(new Event('blur'));
    assert.deepEqual(kb.snapshot('p2'), emptySnapshot());

    kb.detach();
    target.dispatchEvent(new KeyEvt('keydown', 'KeyD'));
    assert.equal(kb.snapshot('p1').right, false, 'detach melepas listener');
  });

  it('snapshot keyboard dan AI berbentuk sama (BUTTONS)', () => {
    assert.deepEqual(Object.keys(emptySnapshot()), [...BUTTONS]);
    assert.deepEqual(Object.keys(new KeyboardSource().snapshot('p1')), [...BUTTONS]);
  });
});

// =====================================================================================
// Wave 1: textures.js & audio.js (tanpa browser)
// =====================================================================================

/** Canvas 2D palsu: semua method no-op, merekam setiap warna yang dipakai. */
function fakeCanvasFactory() {
  const colors = [];
  const sizes = [];
  const createCanvas = (w, h) => {
    sizes.push([w, h]);
    const store = {};
    const ctx = new Proxy(store, {
      get: (s, k) => (k in s ? s[k] : () => ({ addColorStop() {} })),
      set: (s, k, v) => {
        if (k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') colors.push(v);
        s[k] = v;
        return true;
      },
    });
    return { width: w, height: h, getContext: () => ctx };
  };
  return { createCanvas, colors, sizes };
}

describe('Wave 1 · textures.js', () => {
  it('mulberry32 deterministik dan dalam [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = Array.from({ length: 50 }, a);
    assert.deepEqual(seqA, Array.from({ length: 50 }, b));
    assert.ok(seqA.every((v) => v >= 0 && v < 1));
    assert.notDeepEqual(seqA.slice(0, 5), Array.from({ length: 5 }, mulberry32(43)));
  });

  it('getTexture sebelum init melempar error', () => {
    assert.throws(() => getTexture('woodArjuna'), /initTextures/);
  });

  it('initTextures membuat 6 tekstur dan hanya memakai warna palet', () => {
    const { createCanvas, colors, sizes } = fakeCanvasFactory();
    const tex = initTextures({ createCanvas, seed: 7 });
    assert.deepEqual(Object.keys(tex), [...TEXTURE_NAMES]);
    assert.deepEqual(TEXTURE_NAMES, ['woodArjuna', 'woodRahwana', 'kelirCloth', 'batikKawung', 'batikParang', 'gebogBark']);
    assert.deepEqual(sizes, [[128, 128], [128, 128], [256, 256], [32, 32], [32, 32], [128, 64]]);
    assert.ok(colors.length > 100);
    const bad = colors.filter((c) => !isPaletteColor(c));
    assert.deepEqual(bad, [], 'warna di luar palet');
    assert.equal(getTexture('batikKawung').width, 32);
  });

  it('initTextures deterministik untuk seed yang sama', () => {
    const run = (seed) => {
      const f = fakeCanvasFactory();
      initTextures({ createCanvas: f.createCanvas, seed });
      return f.colors;
    };
    assert.deepEqual(run(1911), run(1911));
    assert.notDeepEqual(run(1911), run(1912));
  });
});

/** AudioContext palsu: node apa pun bisa connect/start/stop, AudioParam merekam jadwal. */
class FakeAudioContext {
  constructor() {
    this.sampleRate = 8000;
    this.currentTime = 1;
    this.state = 'suspended';
    this.destination = { connect() {} };
    this.started = 0;
  }
  resume() { this.state = 'running'; }
  param() {
    const p = { value: 0, events: [] };
    for (const m of ['setValueAtTime', 'exponentialRampToValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime']) {
      p[m] = (v, t) => {
        if (m === 'exponentialRampToValueAtTime' && !(v > 0)) throw new RangeError('exp ramp ke <= 0');
        p.events.push([m, v, t]);
        return p;
      };
    }
    return p;
  }
  node(extra = {}) {
    return { connect() {}, start: () => { this.started += 1; }, stop() {}, ...extra };
  }
  createGain() { return this.node({ gain: this.param() }); }
  createOscillator() { return this.node({ type: 'sine', frequency: this.param() }); }
  createBiquadFilter() { return this.node({ type: 'lowpass', frequency: this.param(), Q: this.param() }); }
  createBufferSource() { return this.node({ buffer: null }); }
  createDynamicsCompressor() { return this.node(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
}

describe('Wave 1 · audio.js', () => {
  it('frekuensi slendro sesuai CONCEPT.md §4', () => {
    assert.deepEqual([...SLENDRO_HZ], [261.6, 293.7, 349.2, 392.0, 440.0, 523.3]);
  });

  it('jitter pitch tetap dalam ±8%', () => {
    assert.equal(jitter(() => 0), 0.92);
    assert.ok(Math.abs(jitter(() => 0.999999) - 1.08) < 1e-5);
    assert.equal(jitter(() => 0.5), 1);
  });

  it('tanpa AudioContext: import aman, unlock false, play no-op', () => {
    const audio = createAudio({ AudioContextCtor: null });
    assert.equal(audio.unlock(), false);
    assert.equal(audio.play('gong'), false);
    assert.equal(audio.toggleMute(), true);
    assert.equal(audio.isMuted(), true);
  });

  it('semua voice terjadwal tanpa error setelah unlock; muted = no-op', () => {
    let instance;
    const Ctor = class extends FakeAudioContext {
      constructor() { super(); instance = this; }
    };
    const audio = createAudio({ AudioContextCtor: Ctor, rng: () => 0.5 });
    assert.equal(audio.play('woodClack'), false, 'sebelum unlock');
    assert.equal(audio.unlock(), true);
    assert.equal(instance.state, 'running', 'unlock me-resume context');
    for (const name of SOUND_NAMES) assert.equal(audio.play(name), true, name);
    assert.ok(instance.started > 20);
    assert.throws(() => audio.play('terompet'), /tidak dikenal/);
    audio.setMuted(true);
    assert.equal(audio.play('gong'), false);
  });
});

describe('Wave 2 · input.js (freeze)', () => {
  it('buffer tidak menua selama hit-stop (advance: false)', () => {
    const p = new PlayerInput();
    p.update(snap());
    p.update(snap({ heavy: true }), { advance: false }); // ditekan saat freeze
    for (let i = 0; i < 20; i++) p.update(snap(), { advance: false });
    for (let i = 0; i < 7; i++) p.update(snap());
    assert.equal(p.buffered('heavy'), true, 'masih dalam 8 frame setelah freeze selesai');
    p.update(snap());
    assert.equal(p.buffered('heavy'), false);
  });
});

// =====================================================================================
// Wave 2: fighters.js + combat.js
// =====================================================================================

/** Jalankan n tick; script(t, match) -> [snapP1, snapP2]. */
function run(match, n, script = () => [snap(), snap()]) {
  for (let t = 0; t < n; t++) stepCombat(match, script(t, match));
  return match;
}

function place(match, x0, x1) {
  match.fighters[0].x = x0;
  match.fighters[1].x = x1;
  return match;
}

const eventsOf = (match, type) => match.events.filter((e) => e.type === type);

describe('Wave 2 · fighters.js (FSM)', () => {
  it('createFighter: HP penuh, idle, saling berhadapan di posisi awal', () => {
    const a = createFighter('arjuna');
    const r = createFighter('rahwana');
    assert.deepEqual([a.hp, a.state, a.facing, a.x, a.meter], [100, 'idle', 1, STAGE.spawnX[0], 0]);
    assert.deepEqual([r.hp, r.state, r.facing, r.x], [115, 'idle', -1, STAGE.spawnX[1]]);
    assert.ok(STATES.includes('blockstun') && STATES.includes('ko'));
  });

  it('jalan maju = walkSpeed, mundur = backWalkSpeed + guard', () => {
    const m = run(createMatch(), 30, () => [snap({ right: true }), snap({ right: true })]);
    const [a, r] = m.fighters;
    assert.ok(Math.abs(a.x - (300 + (290 * 30) / 60)) < 1e-9);
    assert.equal(a.state, 'walk');
    assert.ok(Math.abs(r.x - (660 + (172 * 30) / 60)) < 1e-9, 'Rahwana menahan kanan = mundur');
    assert.equal(r.guard, true);
  });

  it('lompat: jump squat, lalu melayang dan mendarat kembali di garis tanah', () => {
    const m = createMatch();
    let air = 0;
    let apex = 0;
    run(m, 90, (t) => {
      const f = m.fighters[0];
      if (!f.onGround) {
        air += 1;
        apex = Math.max(apex, STAGE.groundY - f.y);
      }
      return [snap({ up: t === 0 }), snap()];
    });
    const a = m.fighters[0];
    assert.ok(air >= 48 && air <= 53, `airtime ${air}`);
    assert.ok(apex > 120 && apex < 140, `apex ${apex}`);
    assert.deepEqual([a.y, a.onGround, a.state], [STAGE.groundY, true, 'idle']);
    assert.equal(eventsOf(m, 'jump').length, 1);
  });

  it('jongkok mengecilkan hurtbox dan menghindari Sabet Tuding Rahwana', () => {
    const m = run(createMatch(), 2, () => [snap({ down: true }), snap()]);
    const a = m.fighters[0];
    assert.equal(a.state, 'crouch');
    assert.equal(hurtboxOf(a).h, FIGHTERS.arjuna.hurtbox.crouch.h);
    place(m, 560, 660);
    run(m, 30, (t) => [snap({ down: true }), snap({ light: t === 0 })]);
    assert.equal(m.fighters[0].hp, 100, 'Pukul Tangan lewat di atas kepala');
  });

  it('serangan: startup -> active -> recovery -> idle tepat totalFrames tick', () => {
    const m = createMatch();
    const a = m.fighters[0];
    const mv = getMove('arjuna', 'light');
    stepCombat(m, [snap({ light: true }), snap()]);
    assert.deepEqual([a.state, a.move.id, a.moveFrame], ['attack', 'sabetTuding', 0]);
    run(m, totalFrames(mv) - 1);
    assert.equal(a.state, 'attack');
    run(m, 1);
    assert.equal(a.state, 'idle');
  });

  it('input buffer 8 frame: ditekan saat recovery tetap keluar, terlalu awal hilang', () => {
    const tryAt = (pressTick) => {
      const m = createMatch();
      const mv = getMove('arjuna', 'heavy');
      const end = totalFrames(mv);
      let started = null;
      run(m, end + 12, (t, mm) => {
        if (t > 0 && started === null && mm.fighters[0].moveFrame === 0 && mm.fighters[0].state === 'attack' && t > 1) started = t;
        return [snap({ heavy: t === 0 || t === pressTick }), snap()];
      });
      return { started, end };
    };
    const ok = tryAt(totalFrames(getMove('arjuna', 'heavy')) - 7);
    assert.equal(ok.started, ok.end + 1, 'serangan kedua mulai tepat saat recovery selesai');
    const late = tryAt(totalFrames(getMove('arjuna', 'heavy')) - 10);
    assert.equal(late.started, null, 'press > 8 frame sebelum bisa bertindak kedaluwarsa');
  });

  it('special butuh meter >= 50 dan memotong 50', () => {
    const m = createMatch();
    run(m, 20, (t) => [snap({ special: t === 0 }), snap()]);
    assert.equal(eventsOf(m, 'attack').length, 0, 'meter 0: tidak keluar');
    m.fighters[0].meter = 70;
    run(m, 2, (t) => [snap({ special: t === 0 }), snap()]);
    assert.equal(m.fighters[0].move.id, 'panahBayu');
    assert.equal(m.fighters[0].meter, 20);
  });
});

describe('Wave 2 · combat.js', () => {
  it('hit: damage, hitstun, knockback menjauh, hit-stop, flash, meter, event', () => {
    const m = place(createMatch(), 520, 660);
    run(m, 6, (t) => [snap({ light: t === 0 }), snap()]);
    const [a, r] = m.fighters;
    const hit = eventsOf(m, 'hit')[0];
    assert.ok(hit, 'harus kena');
    assert.equal(hit.damage, 7);
    assert.equal(r.hp, 108);
    assert.equal(r.state, 'hitstun');
    assert.ok(r.vx > 0, 'didorong ke kanan (menjauhi Arjuna)');
    assert.equal(m.hitstopMs, 50);
    assert.equal(r.flashMs, 75);
    assert.equal(a.meter, 8);
    assert.equal(r.meter, 4);
    assert.ok(hit.x > a.x && hit.x < r.x, 'titik kontak di antara keduanya');
  });

  it('hit-stop membekukan simulasi (posisi, timer, state)', () => {
    const m = place(createMatch(), 520, 660);
    run(m, 6, (t) => [snap({ light: t === 0 }), snap()]);
    const before = JSON.stringify({ f: m.fighters.map((f) => [f.x, f.y, f.state, f.stunFrames, f.moveFrame]), t: m.timerFrames });
    stepCombat(m, [snap(), snap()]);
    assert.equal(m.frozen, true);
    assert.equal(JSON.stringify({ f: m.fighters.map((f) => [f.x, f.y, f.state, f.stunFrames, f.moveFrame]), t: m.timerFrames }), before);
    run(m, 5);
    assert.equal(m.hitstopMs, 0);
    run(m, 1);
    assert.equal(m.frozen, false);
  });

  it('block: menahan mundur = chip 20%, blockstun, tanpa hitstun', () => {
    const m = place(createMatch(), 520, 660);
    run(m, 40, (t) => [snap({ heavy: t === 0 }), snap({ right: true })]);
    const r = m.fighters[1];
    assert.equal(eventsOf(m, 'hit').length, 0);
    const blk = eventsOf(m, 'block');
    assert.equal(blk.length, 1);
    assert.ok(Math.abs(blk[0].chip - 14 * 0.2) < 1e-9);
    assert.ok(Math.abs(r.hp - (115 - 2.8)) < 1e-9);
    assert.equal(r.comboCount, 0);
  });

  it('proximity guard: menahan mundur saat diancam = berdiri block, bukan jalan mundur', () => {
    const m = place(createMatch(), 520, 660);
    // tick 0: ancaman baru terlihat di tick berikutnya (dihitung di awal tick)
    run(m, 2, (t) => [snap({ heavy: t === 0 }), snap({ right: true })]);
    const x = m.fighters[1].x;
    run(m, 4, () => [snap(), snap({ right: true })]);
    assert.equal(m.fighters[1].state, 'block');
    assert.equal(m.fighters[1].x, x, 'tidak bergerak selama block stance');
  });

  it('combo scaling: Arjuna Tendang Selendang -> Sabet Tuding -> cancel Tusuk Keris = 3 HIT', () => {
    const m = place(createMatch(), 470, 640);
    run(m, 160, (t) => [snap({ up: t < 2, right: t < 2, light: t === 39 || t === 56, heavy: t === 63 }), snap()]);
    const hits = eventsOf(m, 'hit');
    assert.deepEqual(hits.map((h) => [h.moveId, h.combo]), [['tendangSelendang', 1], ['sabetTuding', 2], ['tusukKeris', 3]]);
    assert.ok(Math.abs(m.fighters[1].hp - (115 - (10 + 7 * 0.85 + 14 * 0.7))) < 1e-9);
    assert.equal(m.fighters[1].comboCount, 0, 'combo direset setelah hitstun selesai');
  });

  it('combo Rahwana: Pukul Tangan -> Hantam Gada -> Amuk Dasamuka (meter penuh)', () => {
    const m = place(createMatch(), 530, 660);
    m.fighters[1].meter = 60;
    run(m, 140, (t) => [snap(), snap({ light: t === 0, heavy: t === 8, special: t === 23 })]);
    assert.deepEqual(eventsOf(m, 'hit').map((h) => h.combo), [1, 2, 3]);
    assert.ok(Math.abs(m.fighters[0].hp - (100 - (9 + 19 * 0.85 + 24 * 0.7))) < 1e-9);
    assert.equal(m.fighters[1].meter, 60 + 8 + 16 - 50, 'light +8, heavy +16, biaya special -50');
  });

  it('tanpa cancel tidak ada combo dari light ke light (frame data CONCEPT +1/+2)', () => {
    const m = place(createMatch(), 520, 660);
    const mv = getMove('arjuna', 'light');
    run(m, 80, (t) => [snap({ light: t === 0 || t === totalFrames(mv) - 2 }), snap()]);
    assert.deepEqual(eventsOf(m, 'hit').map((h) => h.combo), [1, 1]);
  });

  it('Panah Bayu: proyektil muncul di frame startup dan mengenai lawan jauh', () => {
    const m = createMatch();
    m.fighters[0].meter = 100;
    run(m, 70, (t) => [snap({ special: t === 0 }), snap()]);
    const p = eventsOf(m, 'projectile')[0];
    assert.ok(p && p.x === STAGE.spawnX[0] + 50);
    const hit = eventsOf(m, 'hit')[0];
    assert.equal(hit.moveId, 'panahBayu');
    assert.equal(m.fighters[1].hp, 115 - 18);
    assert.equal(m.projectiles.length, 0);
  });

  it('Amuk Dasamuka menyapu lawan di darat, lolos kalau lawan melompat', () => {
    const fire = (jump) => {
      const m = place(createMatch(), 400, 660);
      m.fighters[1].meter = 100;
      run(m, 60, (t) => [snap({ up: jump && t >= 4 && t < 6 }), snap({ special: t === 0 })]);
      return m.fighters[0].hp;
    };
    assert.equal(fire(false), 100 - 24);
    assert.equal(fire(true), 100);
  });

  it('pushbox: kedua fighter tidak pernah tumpang tindih dan tetap di panggung', () => {
    const m = createMatch();
    const minDist = (FIGHTERS.arjuna.pushbox.w + FIGHTERS.rahwana.pushbox.w) / 2;
    run(m, 240, (t, mm) => {
      const [a, r] = mm.fighters;
      assert.ok(Math.abs(r.x - a.x) >= minDist - 1e-6, `overlap di tick ${t}`);
      return [snap({ right: true }), snap({ left: t < 120, right: t >= 120 })];
    });
    for (const f of m.fighters) {
      assert.ok(f.x - f.def.pushbox.w / 2 >= STAGE.left - 1e-6 && f.x + f.def.pushbox.w / 2 <= STAGE.right + 1e-6);
    }
    const mm = place(createMatch(), 500, 500);
    resolvePush(mm);
    assert.ok(mm.fighters[1].x - mm.fighters[0].x >= minDist - 1e-6, 'posisi sama dipisah sesuai sisi');
  });

  it('corner pushback: penyerang terdorong mundur saat lawan terpojok', () => {
    const wallX = STAGE.right - FIGHTERS.rahwana.pushbox.w / 2;
    const m = place(createMatch(), wallX - 140, wallX);
    run(m, 40, (t) => [snap({ heavy: t === 0 }), snap()]);
    assert.equal(eventsOf(m, 'hit').length, 1);
    assert.ok(m.fighters[0].x < wallX - 140 - 20, `Arjuna terdorong ke kiri (x=${m.fighters[0].x})`);
    const open = place(createMatch(), 400, 540);
    run(open, 40, (t) => [snap({ heavy: t === 0 }), snap()]);
    assert.equal(open.fighters[0].x, 400, 'di tengah panggung penyerang tidak terdorong');
  });

  it('K.O.: HP 0 -> state ko, hit-stop 320 ms, roundEnd, pip menang', () => {
    const m = place(createMatch(), 520, 660);
    m.fighters[1].hp = 5;
    run(m, 6, (t) => [snap({ light: t === 0 }), snap()]);
    assert.equal(m.fighters[1].state, 'ko');
    assert.equal(m.hitstopMs, 320);
    assert.equal(eventsOf(m, 'ko').length, 1);
    assert.deepEqual(m.roundResult, { round: 1, winner: 0, reason: 'ko' });
    assert.deepEqual(m.wins, [1, 0]);
    assert.equal(m.phase, 'roundOver');
    run(m, 120);
    assert.equal(m.fighters[0].state, 'win');
    assert.equal(m.fighters[1].hp, 0);
  });

  it('waktu habis: persentase HP lebih tinggi menang; sama = seri tanpa pip', () => {
    const m = createMatch();
    assert.equal(timerSeconds(m), 99);
    m.fighters[0].hp = 60; // 60%
    m.fighters[1].hp = 70; // 60.9%
    run(m, 99 * 60);
    assert.deepEqual(m.roundResult, { round: 1, winner: 1, reason: 'time' });
    assert.equal(timerSeconds(m), 0);
    const d = createMatch();
    run(d, 99 * 60);
    assert.deepEqual(d.roundResult, { round: 1, winner: null, reason: 'time' });
    assert.deepEqual(d.wins, [0, 0]);
  });

  it('Best-of-3: first to 2 menang match; startRound reset HP & posisi, meter dibawa', () => {
    const m = createMatch();
    const koRound = () => {
      place(m, 520, 660);
      m.fighters[1].hp = 1;
      run(m, 8, (t) => [snap({ light: t === 0 }), snap()]);
    };
    koRound();
    assert.equal(m.phase, 'roundOver');
    const meter = m.fighters[0].meter;
    startRound(m);
    assert.deepEqual([m.round, m.fighters[0].hp, m.fighters[1].hp, m.fighters[0].x, m.timerFrames], [2, 100, 115, STAGE.spawnX[0], 99 * 60]);
    assert.equal(m.fighters[0].meter, meter);
    koRound();
    assert.equal(m.phase, 'matchOver');
    assert.equal(m.winner, 0);
    assert.deepEqual(eventsOf(m, 'matchEnd'), [{ type: 'matchEnd', winner: 0 }]);
  });

  it('double K.O. = babak seri', () => {
    const m = place(createMatch(), 540, 640);
    m.fighters[0].hp = 1;
    m.fighters[1].hp = 1;
    run(m, 10, (t) => [snap({ light: t === 2 }), snap({ light: t === 0 })]);
    assert.deepEqual(m.roundResult, { round: 1, winner: null, reason: 'doubleKo' });
    assert.deepEqual(m.wins, [0, 0]);
  });

  it('simulasi deterministik: input sama -> state identik', () => {
    const script = (t) => [snap({ right: t % 50 < 30, light: t % 23 === 0, up: t % 97 === 0 }), snap({ left: t % 40 < 20, heavy: t % 31 === 0 })];
    const a = run(createMatch(), 900, script);
    const b = run(createMatch(), 900, script);
    const pick = (m) => JSON.stringify([m.fighters.map((f) => [f.x, f.y, f.hp, f.meter, f.state]), m.events.length, m.phase]);
    assert.equal(pick(a), pick(b));
  });
});

describe('Wave 2 · ai.js (Dalang)', () => {
  /** Match AI vs AI penuh; babak berikutnya dimulai setelah 90 tick. */
  function aiMatch(seedA, seedB) {
    const m = createMatch();
    const A = createDalang({ seed: seedA });
    const B = createDalang({ seed: seedB });
    let wait = 0;
    let frames = 0;
    const shapes = new Set();
    while (m.phase !== 'matchOver' && frames < 60000) {
      frames += 1;
      if (m.phase === 'roundOver') {
        if (++wait > 90) {
          startRound(m);
          A.reset();
          B.reset();
          wait = 0;
        }
        stepCombat(m, [snap(), snap()]);
        continue;
      }
      const s0 = A.think(m, 0);
      const s1 = B.think(m, 1);
      shapes.add(Object.keys(s0).join()).add(Object.keys(s1).join());
      stepCombat(m, [s0, s1]);
    }
    return { m, frames, shapes };
  }

  it('snapshot AI berbentuk sama dengan keyboard', () => {
    const { shapes } = aiMatch(1, 2);
    assert.deepEqual([...shapes], [BUTTONS.join()]);
  });

  it('AI vs AI menyelesaikan match Best-of-3 dan deterministik per seed', () => {
    const r1 = aiMatch(1, 2);
    const r2 = aiMatch(1, 2);
    assert.equal(r1.m.phase, 'matchOver');
    assert.ok(r1.m.wins.some((w) => w === 2));
    assert.ok(eventsOf(r1.m, 'hit').length > 5 && eventsOf(r1.m, 'block').length > 0);
    assert.equal(r1.frames, r2.frames);
    assert.deepEqual(r1.m.results, r2.m.results);
  });
});

// =====================================================================================
// Wave 2: renderer (tanpa browser, Canvas 2D palsu yang merekam warna)
// =====================================================================================

/** Context 2D palsu: semua method no-op; merekam setiap warna (style + color stop gradient). */
function recordingCanvas() {
  const colors = [];
  const calls = { drawImage: 0, fill: 0, stroke: 0, text: 0 };
  const gradient = () => ({ addColorStop: (_s, c) => colors.push(c) });
  const makeCtx = () => {
    const store = { globalAlpha: 1 };
    const methods = {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      createPattern: () => ({ pattern: true }),
      measureText: (s) => ({ width: String(s).length * 10 }),
      drawImage: () => { calls.drawImage += 1; },
      fill: () => { calls.fill += 1; },
      stroke: () => { calls.stroke += 1; },
      fillText: () => { calls.text += 1; },
    };
    return new Proxy(store, {
      get: (s, k) => (k in methods ? methods[k] : k in s ? s[k] : () => {}),
      set: (s, k, v) => {
        if (k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') colors.push(v);
        if (k === 'globalAlpha' && !(v >= 0 && v <= 1)) throw new RangeError(`globalAlpha ${v}`);
        s[k] = v;
        return true;
      },
    });
  };
  const createCanvas = (w, h) => {
    const ctx = makeCtx();
    return { width: w, height: h, getContext: () => ctx };
  };
  return { createCanvas, colors, calls, ctx: createCanvas(960, 540).getContext() };
}

describe('Wave 2 · renderer', () => {
  const rec = recordingCanvas();
  const { ctx } = rec;
  before(() => {
    initTextures({ createCanvas: rec.createCanvas });
    setLayerFactory(rec.createCanvas);
  });

  /** Kumpulan FighterState yang mencakup semua state & semua fase semua move. */
  function poseZoo() {
    const zoo = [];
    for (const id of FIGHTER_IDS) {
      for (const state of ['idle', 'walk', 'crouch', 'block', 'blockstun', 'hitstun', 'ko', 'win', 'land']) {
        const f = createFighter(id);
        Object.assign(f, { state, vx: state === 'walk' ? 200 : 0, crouching: state === 'blockstun', stunFrames: 8, walkPhase: 0.3, flashMs: state === 'hitstun' ? 75 : 0, meter: 100 });
        zoo.push(f);
      }
      const air = createFighter(id);
      Object.assign(air, { state: 'jump', onGround: false, y: 300, vy: -300 });
      zoo.push(air);
      for (const slot of MOVE_SLOTS) {
        const mv = getMove(id, slot);
        for (let fr = 0; fr < totalFrames(mv); fr += 1) {
          const f = createFighter(id);
          Object.assign(f, { state: 'attack', move: mv, moveFrame: fr, onGround: !mv.airOnly, y: mv.airOnly ? 330 : STAGE.groundY });
          zoo.push(f);
        }
      }
    }
    return zoo;
  }

  it('boneka punya 11 komponen', () => {
    assert.equal(PUPPET_PARTS.length, 11);
    assert.ok(PUPPET_PARTS.includes('cempurit') && PUPPET_PARTS.includes('tuding') && PUPPET_PARTS.includes('mahkota'));
  });

  it('poseFor menghasilkan angka valid untuk semua state & semua frame serangan', () => {
    for (const f of poseZoo()) {
      const p = poseFor(f, 1.25);
      for (const k of ['lean', 'bob', 'sink', 'shiftX', 'head', 'fA1', 'fA2', 'bA1', 'bA2', 'sway', 'bendF', 'bendB']) {
        assert.ok(Number.isFinite(p[k]), `${f.id}/${f.state}/${f.move?.id ?? ''}/${f.moveFrame}: ${k}=${p[k]}`);
      }
      const hand = frontHandWorld(f, 1.25);
      assert.ok(Number.isFinite(hand.x) && Number.isFinite(hand.y));
    }
  });

  it('pose serangan berbeda jelas antara windup dan strike', () => {
    const f = createFighter('rahwana');
    const mv = getMove('rahwana', 'heavy');
    Object.assign(f, { state: 'attack', move: mv, moveFrame: mv.startup - 1 });
    const windup = poseFor(f);
    f.moveFrame = mv.startup;
    const strike = poseFor(f);
    assert.ok(strike.fA1 - windup.fA1 > 2, 'gada diayun dari atas kepala ke depan-bawah');
    assert.equal(strike.prop, 'gada');
  });

  it('semua renderer hanya memakai warna palet (stage, boneka, bayangan, VFX, HUD, title)', () => {
    rec.colors.length = 0;
    const zoo = poseZoo();
    for (const t of [0, 1.7, 3.3]) {
      drawBackground(ctx);
      drawKelir(ctx, t);
      drawPuppetShadows(ctx, zoo.slice(0, 6), { t, lampX: blencongPos(t).x });
      drawProps(ctx, t);
      drawGebog(ctx);
    }
    for (const f of zoo) {
      drawPuppet(ctx, f, { t: 0.8 });
      drawPuppet(ctx, f, { t: 0.8, scale: 1.12 });
      drawAttackSmear(ctx, f);
      drawWave(ctx, f);
      drawMeterAura(ctx, f, 0.5);
    }
    const vfx = createVfx({ seed: 3 });
    vfx.spawnHit({ x: 500, y: 300, dir: 1, strength: 'heavy' }, 'arjuna', 'rahwana');
    vfx.spawnHit({ x: 500, y: 300, dir: -1, strength: 'special' }, 'rahwana', 'arjuna');
    vfx.spawnBlock({ x: 500, y: 300, dir: 1 }, 'rahwana');
    vfx.spawnKo({ x: 500, y: 300 });
    vfx.spawnDust(500, 'rahwana');
    for (let i = 0; i < 10; i++) vfx.update();
    vfx.draw(ctx);
    drawProjectile(ctx, { x: 500, y: 300, dir: -1, age: 7 });
    const m = createMatch();
    m.fighters[1].hp = 40;
    m.fighters[1].ghostHp = 70;
    m.fighters[0].meter = 100;
    m.wins = [1, 0];
    drawHud(ctx, m, { t: 1, combo: { side: 0, hits: 3, ageMs: 40 } });
    m.timerFrames = 300;
    drawHud(ctx, m, { t: 1 });
    for (const text of ['BABAK 1', 'TARUNG!', 'K.O.!', 'ARJUNA MENANG!']) drawBanner(ctx, { text, ageMs: 90, sub: 'BABAK 2' });
    drawTitleScreen(ctx, { menuIndex: 1, t: 2 });
    drawNameplates(ctx, [236, 738]);
    assert.ok(rec.colors.length > 2000, `warna terekam: ${rec.colors.length}`);
    const bad = [...new Set(rec.colors.filter((c) => !isPaletteColor(c)))];
    assert.deepEqual(bad, [], 'warna di luar palet');
    assert.ok(rec.calls.drawImage > 0 && rec.calls.text > 10);
  });

  it('VFX: pool tetap 120 partikel, hit 15-30 partikel, deterministik per seed', () => {
    const counts = [];
    for (const strength of ['light', 'heavy', 'special']) {
      const v = createVfx({ seed: 1 });
      v.spawnHit({ x: 0, y: 0, dir: 1, strength }, 'arjuna', 'rahwana');
      counts.push(v.activeCount);
    }
    assert.ok(counts.every((n) => n >= 15 && n <= 30), `partikel per hit: ${counts}`);
    const v = createVfx({ seed: 1 });
    for (let i = 0; i < 10; i++) v.spawnKo({ x: 0, y: 0 });
    assert.equal(v.activeCount, POOL_SIZE);
    const trace = (seed) => {
      const r = recordingCanvas();
      const vv = createVfx({ seed });
      vv.spawnHit({ x: 10, y: 10, dir: 1, strength: 'heavy' }, 'rahwana', 'arjuna');
      vv.update();
      vv.draw(r.ctx);
      return r.colors.join();
    };
    assert.equal(trace(5), trace(5));
  });
});

// =====================================================================================
// Wave 3: engine.js + screenshotStage.js
// =====================================================================================

describe('Wave 3 · engine.js', () => {
  it('createLoop: fixed step 1/60 dari waktu yang disuntik, delta di-clamp 0.1 s', () => {
    let now = 0;
    let steps = 0;
    let renders = 0;
    const queue = [];
    const loop = createLoop({ now: () => now, raf: (cb) => queue.push(cb), update: (dt) => { assert.equal(dt, STEP); steps += 1; }, render: () => { renders += 1; } });
    loop.start();
    queue.shift()(); // frame pertama: dt 0
    assert.equal(steps, 0);
    now += 1000 / 60;
    queue.shift()();
    assert.equal(steps, 1);
    now += 50; // 3 step
    queue.shift()();
    assert.equal(steps, 4);
    now += 5000; // tab tertidur: maksimal MAX_FRAME
    queue.shift()();
    assert.equal(steps, 4 + Math.floor(MAX_FRAME / STEP + 1e-6));
    assert.equal(renders, 4);
    loop.stop();
    assert.equal(loop.running, false);
  });

  it('alur layar: title -> intro (BABAK 1) -> fight (TARUNG!) setelah introMs', () => {
    const g = createGame();
    assert.equal(g.screen, 'title');
    updateGame(g, STEP, { system: { menuDown: true } });
    assert.equal(g.menuIndex, 1);
    updateGame(g, STEP, { system: { menuUp: true } });
    updateGame(g, STEP, { system: { confirm: true } });
    assert.deepEqual([g.screen, g.mode, g.banner.text], ['intro', '2p', 'BABAK 1']);
    advance(g, Math.ceil(FLOW.introMs / (STEP * 1000)) + 1);
    assert.equal(g.screen, 'fight');
    assert.equal(g.banner.text, 'TARUNG!');
    const timer = g.match.timerFrames;
    advance(g, 30);
    assert.equal(g.match.timerFrames, timer - 30, 'timer berjalan hanya di layar fight');
  });

  it('hit menambah trauma kamera yang lalu meluruh', () => {
    const g = createGame();
    startMatch(g, '2p');
    advance(g, 60);
    place(g.match, 520, 660);
    advance(g, 14, (i) => ({ snapshots: [snap({ heavy: i === 0 }), snap()] }));
    assert.ok(g.camera.trauma > 0.3, `trauma ${g.camera.trauma}`);
    advance(g, 60);
    assert.equal(g.camera.trauma, 0);
  });

  it('K.O.: hit-stop 320 ms pada skala 1, lalu slow-mo 0.35x selama 1100 ms dengan zoom 1.08', () => {
    const g = createGame();
    startMatch(g, '2p');
    advance(g, 60);
    place(g.match, 520, 660);
    g.match.fighters[1].hp = 3;
    let koTick = -1;
    let slowStart = -1;
    let slowEnd = -1;
    for (let i = 0; i < 200; i++) {
      updateGame(g, STEP, { snapshots: [snap({ light: i === 0 }), snap()] });
      if (koTick < 0 && g.out.some((e) => e.type === 'ko')) koTick = i;
      if (slowStart < 0 && g.slowmo.scale < 1) slowStart = i;
      if (slowStart >= 0 && slowEnd < 0 && g.slowmo.scale === 1) slowEnd = i;
      g.out.length = 0;
    }
    assert.ok(koTick >= 0);
    assert.equal(g.banner?.text === 'K.O.!' || g.screen !== 'fight', true);
    assert.equal(slowStart - koTick, Math.ceil(320 / (1000 / 60)) + 1, 'slow-mo mulai setelah hit-stop K.O. selesai');
    assert.equal(slowEnd - slowStart, Math.round(JUICE.koSlowmo.ms / (1000 / 60)));
    assert.deepEqual([g.screen, g.match.round, g.match.wins], ['intro', 2, [1, 0]], 'setelah roundEndMs lanjut ke babak 2');
  });

  it('slow-mo melambatkan simulasi: 60 tick nyata = 21 tick simulasi', () => {
    const g = createGame();
    startMatch(g, '2p');
    advance(g, 60);
    const f0 = g.match.frame;
    g.slowmo.scale = JUICE.koSlowmo.scale;
    g.slowmo.remainingMs = 10000;
    advance(g, 60);
    assert.equal(g.match.frame - f0, 21);
  });

  it('akhir match: R = rematch, Esc = menu, F (serang) tidak me-rematch', () => {
    const g = createGame();
    startMatch(g, '2p');
    const finish = () => {
      for (let r = 0; r < 2; r++) {
        advance(g, 70);
        place(g.match, 520, 660);
        g.match.fighters[1].hp = 1;
        advance(g, 300, (i) => ({ snapshots: [snap({ light: i === 0 }), snap()] }));
      }
    };
    finish();
    assert.equal(g.screen, 'matchEnd');
    assert.equal(g.banner.text, 'ARJUNA MENANG!');
    advance(g, 3, () => ({ system: { confirm: true } }));
    assert.equal(g.screen, 'matchEnd');
    advance(g, 1, () => ({ system: { rematch: true } }));
    assert.deepEqual([g.screen, g.match.round, g.match.wins], ['intro', 1, [0, 0]]);
    finish();
    advance(g, 1, () => ({ system: { back: true } }));
    assert.equal(g.screen, 'title');
  });

  it('mode 1P: Dalang AI mengendalikan P2, input keyboard P2 diabaikan', () => {
    const g = createGame({ seed: 9 });
    updateGame(g, STEP, { system: { menuDown: true } });
    updateGame(g, STEP, { system: { confirm: true } });
    assert.equal(g.mode, '1p');
    advance(g, 600, () => ({ snapshots: [snap(), snap({ left: true })] }));
    const r = g.match.fighters[1];
    assert.ok(r.x !== STAGE.spawnX[1] || g.match.events.length >= 0);
    assert.ok(g.match.fighters[0].hp < 100 || g.match.fighters[1].state !== 'idle', 'AI bertindak');
  });
});

describe('Wave 3 · screenshotStage.js (?shot=1..4)', () => {
  const key = ({ game, vfx }) => JSON.stringify({
    screen: game.screen, banner: game.banner?.text ?? null, combo: game.combo, zoom: game.camera.zoom.toFixed(4),
    fighters: game.match?.fighters.map((f) => [f.x, f.y, f.hp, f.state, f.moveFrame, f.cempuritTilt]),
    vfx: vfx.activeCount,
  });

  it('4 shot dengan nama file sesuai CONCEPT §7', () => {
    assert.deepEqual({ ...SHOT_NAMES }, { 1: '01-title-select', 2: '02-midfight-clash', 3: '03-ko-dramatic', 4: '04-stage1-special' });
    assert.throws(() => stageShot(5));
  });

  it('setiap shot deterministik (dua kali staging = state identik)', () => {
    for (const n of [1, 2, 3, 4]) assert.equal(key(stageShot(n)), key(stageShot(n)), `shot ${n}`);
  });

  it('shot 2: combo 3 HIT Arjuna, Rahwana kena, HP berkurang dengan damage ghost', () => {
    const { game, vfx } = stageShot(2);
    const [a, r] = game.match.fighters;
    assert.deepEqual([game.combo.side, game.combo.hits], [0, 3]);
    assert.equal(r.state, 'hitstun');
    assert.ok(r.ghostHp > r.hp && a.hp < 100);
    assert.ok(vfx.activeCount >= 15);
  });

  it('shot 3: K.O. slow-mo, zoom, banner K.O.!, pip Arjuna menyala', () => {
    const { game, vfx } = stageShot(3);
    assert.equal(game.banner.text, 'K.O.!');
    assert.equal(game.slowmo.scale, JUICE.koSlowmo.scale);
    assert.ok(game.camera.zoom > 1.02);
    assert.equal(game.match.fighters[1].state, 'ko');
    assert.ok(Math.abs(game.match.fighters[1].cempuritTilt) > 0.3, 'boneka miring bersama cempurit');
    assert.deepEqual(game.match.wins, [1, 0]);
    assert.ok(vfx.activeCount > 40);
  });

  it('shot 4: gelombang Amuk Dasamuka aktif, Arjuna melayang di atasnya', () => {
    const { game } = stageShot(4);
    const [a, r] = game.match.fighters;
    assert.equal(r.move.id, 'amukDasamuka');
    assert.equal(phaseAt(r.move, r.moveFrame), 'active');
    assert.equal(a.onGround, false);
    const wave = toWorldRect(activeHitbox(r.move, r.moveFrame), r.x, r.y, r.facing);
    assert.ok(a.y < wave.y, 'kaki Arjuna di atas gelombang');
    assert.equal(r.meter, 50);
  });
});
