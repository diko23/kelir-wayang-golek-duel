// Input KELIR: keyboard 2P lokal + input buffer 8 frame.
// Keyboard dan Dalang AI sama-sama menghasilkan InputSnapshot
// { left, right, up, down, light, heavy, special } (boolean, "sedang ditahan").
// Inti (PlayerInput) pure. KeyboardSource hanya menyentuh EventTarget yang disuntik.

import { COMBAT_RULES } from './moves.js';

export const BUTTONS = Object.freeze(['left', 'right', 'up', 'down', 'light', 'heavy', 'special']);
export const ATTACK_BUTTONS = Object.freeze(['light', 'heavy', 'special']);

/** Pemetaan KeyboardEvent.code (tidak tergantung layout keyboard). */
export const KEYMAPS = Object.freeze({
  p1: Object.freeze({
    left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
    light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
  }),
  p2: Object.freeze({
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
    light: 'KeyJ', heavy: 'KeyK', special: 'KeyL',
  }),
});

/** Tombol sistem (menu, mute, rematch). Satu nama bisa punya beberapa code. */
export const SYSTEM_KEYS = Object.freeze({
  mute: Object.freeze(['KeyM']),
  rematch: Object.freeze(['KeyR']),
  confirm: Object.freeze(['Enter', 'Space', 'KeyF', 'KeyJ']),
  back: Object.freeze(['Escape']),
  menuUp: Object.freeze(['KeyW', 'ArrowUp']),
  menuDown: Object.freeze(['KeyS', 'ArrowDown']),
});

export function emptySnapshot() {
  return { left: false, right: false, up: false, down: false, light: false, heavy: false, special: false };
}

/**
 * State input satu pemain. Panggil update(snapshot) tepat sekali per tick simulasi.
 * buffered(btn) true kalau btn ditekan dalam `bufferFrames` tick terakhir dan belum dikonsumsi.
 */
export class PlayerInput {
  constructor(bufferFrames = COMBAT_RULES.inputBufferFrames) {
    this.bufferFrames = bufferFrames;
    this.reset();
  }

  reset() {
    this.frame = -1;
    this._held = emptySnapshot();
    this._prev = emptySnapshot();
    this._lastPress = Object.fromEntries(BUTTONS.map((b) => [b, -Infinity]));
  }

  /**
   * @param {object|null} snapshot InputSnapshot (null = semua lepas)
   * @param {{ advance?: boolean }} [opts] advance:false saat hit-stop: press baru tetap tercatat,
   *   tapi umur buffer tidak bertambah (input yang ditekan selama freeze tetap keluar setelahnya).
   */
  update(snapshot, { advance = true } = {}) {
    if (advance) this.frame += 1;
    this._prev = this._held;
    this._held = emptySnapshot();
    for (const b of BUTTONS) {
      const down = Boolean(snapshot?.[b]);
      this._held[b] = down;
      if (down && !this._prev[b]) this._lastPress[b] = this.frame;
    }
    return this;
  }

  held(btn) {
    return this._held[btn] === true;
  }

  /** Ditekan tepat di tick ini (edge). */
  pressed(btn) {
    return this._lastPress[btn] === this.frame;
  }

  /** Ditekan dalam bufferFrames tick terakhir (tick ini termasuk) dan belum dikonsumsi. */
  buffered(btn) {
    return this.frame - this._lastPress[btn] < this.bufferFrames;
  }

  /** Tandai press yang di-buffer sudah dipakai, supaya tidak keluar dua kali. */
  consume(btn) {
    this._lastPress[btn] = -Infinity;
  }

  /** Tombol serangan pertama yang sedang di-buffer, prioritas special > heavy > light. */
  bufferedAttack() {
    for (const b of ['special', 'heavy', 'light']) if (this.buffered(b)) return b;
    return null;
  }

  /** -1 kiri, +1 kanan, 0 netral (termasuk kalau kedua arah ditahan). */
  axisX() {
    return (this._held.right ? 1 : 0) - (this._held.left ? 1 : 0);
  }

  /** Menahan arah menjauhi lawan (facing +1 = menghadap kanan -> mundur = kiri). */
  isHoldingBack(facing) {
    const ax = this.axisX();
    return ax !== 0 && ax === -Math.sign(facing);
  }

  snapshot() {
    return { ...this._held };
  }
}

const GAME_CODES = new Set([
  ...Object.values(KEYMAPS.p1),
  ...Object.values(KEYMAPS.p2),
  ...Object.values(SYSTEM_KEYS).flat(),
]);

/**
 * Sumber keyboard. attach(target) ke window (atau EventTarget palsu di test).
 * Tap yang ditekan-dilepas di antara dua sampel tetap terbaca selama satu frame.
 */
export class KeyboardSource {
  constructor(keymaps = KEYMAPS, systemKeys = SYSTEM_KEYS) {
    this.keymaps = keymaps;
    this.systemKeys = systemKeys;
    this.down = new Set();
    this.tapped = new Set();
    this.sysPressed = new Set();
    this.target = null;
    this._onDown = (e) => this.handleKeyDown(e);
    this._onUp = (e) => this.handleKeyUp(e);
    this._onBlur = () => this.releaseAll();
  }

  attach(target) {
    this.detach();
    this.target = target;
    target.addEventListener('keydown', this._onDown);
    target.addEventListener('keyup', this._onUp);
    target.addEventListener('blur', this._onBlur);
    return this;
  }

  detach() {
    if (!this.target) return;
    this.target.removeEventListener('keydown', this._onDown);
    this.target.removeEventListener('keyup', this._onUp);
    this.target.removeEventListener('blur', this._onBlur);
    this.target = null;
  }

  handleKeyDown(e) {
    if (GAME_CODES.has(e.code) && typeof e.preventDefault === 'function') e.preventDefault();
    if (e.repeat) return;
    this.down.add(e.code);
    this.tapped.add(e.code);
    for (const [name, codes] of Object.entries(this.systemKeys)) {
      if (codes.includes(e.code)) this.sysPressed.add(name);
    }
  }

  handleKeyUp(e) {
    this.down.delete(e.code);
  }

  releaseAll() {
    this.down.clear();
    this.tapped.clear();
    this.sysPressed.clear();
  }

  /** InputSnapshot untuk 'p1' atau 'p2'. */
  snapshot(player) {
    const map = this.keymaps[player];
    if (!map) throw new Error(`pemain tidak dikenal: ${player}`);
    const s = emptySnapshot();
    for (const b of BUTTONS) s[b] = this.down.has(map[b]) || this.tapped.has(map[b]);
    return s;
  }

  /** Tombol sistem ditekan sejak endFrame() terakhir. */
  systemPressed(name) {
    return this.sysPressed.has(name);
  }

  /** Panggil sekali di akhir tiap frame render, setelah semua tick membaca input. */
  endFrame() {
    this.tapped.clear();
    this.sysPressed.clear();
  }
}
