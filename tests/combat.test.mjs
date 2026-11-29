// Unit test KELIR (Node 22, node:test). Satu file untuk semua modul pure, dikelompokkan per wave.
// Jalankan: node --test tests/combat.test.mjs

import { describe, it } from 'node:test';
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
