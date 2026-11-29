// Data-driven combat KELIR. Semua angka tuning combat hanya di file ini.
// Satuan: posisi px, kecepatan px/s, percepatan px/s^2, durasi move dalam frame 60 Hz,
// hit-stop dalam ms. Rect = { x, y, w, h } relatif ke origin fighter (titik kaki tengah,
// y ke bawah) untuk facing = +1. Lihat .kiro/specs/wayang-golek-duel/design.md §2–3.
// Modul pure: tanpa DOM, aman diimpor di Node.

function deepFreeze(obj) {
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
  }
  return Object.freeze(obj);
}

const rect = (x, y, w, h) => ({ x, y, w, h });

export const FPS = 60;

/** Geometri panggung Pendopo Blencong (design §2). */
export const STAGE = deepFreeze({
  width: 960,
  height: 540,
  hudHeight: 81,
  groundY: 440,
  left: 70,
  right: 890,
  spawnX: [300, 660],
  kelir: rect(40, 92, 880, 348),
  gebog: { y: 440, h: 60 },
  blencong: { x: 480, y: 70 },
});

/** Aturan pertarungan (design §3.3). */
export const COMBAT_RULES = deepFreeze({
  comboScaling: [1, 0.85, 0.7, 0.5],
  chipRatio: 0.2,
  inputBufferFrames: 8,
  meterMax: 100,
  specialCost: 50,
  meter: {
    attackerOnHit: 1,
    attackerOnBlock: 0.5,
    defenderOnHit: 0.5,
    defenderOnBlock: 0.5,
  },
  cornerPushback: 0.6,
  cornerMargin: 20,
  roundsToWin: 2,
  roundTimeSec: 99,
  koHitstopMs: 320,
  damageGhostDelayMs: 300,
  hitFlashMs: 75,
  // --- asumsi tuning Wave 2 (design §3.3) ---
  // Cancel on contact (hit/block): tanpa ini frame data CONCEPT hanya +1/+2 on hit, jadi combo
  // (dan badge "3 HIT!") tidak mungkin. Kosongkan objek ini untuk mematikan cancel.
  cancelRoutes: { light: ['heavy', 'special'], heavy: ['special'] },
  groundFriction: 0.88,
  blockPushRatio: 0.6,
  blockHitstopRatio: 0.6,
  threatRange: 380,
  koLaunch: { x: 300, y: -380 },
  maxRounds: 5,
  meterCarryOver: true,
});

/**
 * Bangun MoveDef. Frame data persis CONCEPT.md §3; hitbox = asumsi tuning (design §3.2).
 * meter > 0 = didapat saat kena; meter < 0 = biaya (Special).
 */
function move(def) {
  const meter = def.meter;
  return {
    hitbox: null,
    airOnly: false,
    projectile: null,
    wave: null,
    ...def,
    meterGain: meter > 0 ? meter : 0,
    meterCost: meter < 0 ? -meter : 0,
  };
}

const ARJUNA_MOVES = {
  light: move({
    id: 'sabetTuding', name: 'Sabet Tuding', slot: 'light', inputLabel: 'F', strength: 'light',
    startup: 5, active: 4, recovery: 9, damage: 7, hitstun: 14, blockstun: 8,
    knockback: { x: 160, y: 0 }, hitstopMs: 50, meter: 8,
    hitbox: rect(20, -150, 100, 28),
  }),
  heavy: move({
    id: 'tusukKeris', name: 'Tusuk Keris', slot: 'heavy', inputLabel: 'G', strength: 'heavy',
    startup: 10, active: 5, recovery: 16, damage: 14, hitstun: 22, blockstun: 13,
    knockback: { x: 320, y: -140 }, hitstopMs: 90, meter: 14,
    hitbox: rect(25, -125, 125, 26),
  }),
  air: move({
    id: 'tendangSelendang', name: 'Tendang Selendang', slot: 'air', inputLabel: 'W + F/G', strength: 'light',
    startup: 6, active: 8, recovery: 10, damage: 10, hitstun: 18, blockstun: 10,
    knockback: { x: 220, y: 80 }, hitstopMs: 70, meter: 10, airOnly: true,
    hitbox: rect(0, -95, 90, 60),
  }),
  special: move({
    id: 'panahBayu', name: 'Panah Bayu', slot: 'special', inputLabel: 'H', strength: 'special',
    startup: 12, active: 35, recovery: 18, damage: 18, hitstun: 26, blockstun: 14,
    knockback: { x: 380, y: -180 }, hitstopMs: 110, meter: -50,
    // active 35 = umur proyektil; boneka sendiri hanya menahan pose lepas selama releaseFrames.
    projectile: { spawn: { x: 50, y: -140 }, speed: 720, lifetimeFrames: 35, releaseFrames: 4, rect: rect(-24, -10, 48, 20) },
  }),
};

const RAHWANA_MOVES = {
  light: move({
    id: 'pukulTangan', name: 'Pukul Tangan', slot: 'light', inputLabel: 'J', strength: 'light',
    startup: 7, active: 5, recovery: 11, damage: 9, hitstun: 16, blockstun: 10,
    knockback: { x: 200, y: 0 }, hitstopMs: 60, meter: 8,
    hitbox: rect(30, -160, 80, 36),
  }),
  heavy: move({
    id: 'hantamGada', name: 'Hantam Gada', slot: 'heavy', inputLabel: 'K', strength: 'heavy',
    startup: 14, active: 6, recovery: 20, damage: 19, hitstun: 26, blockstun: 16,
    knockback: { x: 420, y: -200 }, hitstopMs: 105, meter: 16,
    hitbox: rect(25, -185, 105, 95),
  }),
  air: move({
    id: 'timpaRaksasa', name: 'Timpa Raksasa', slot: 'air', inputLabel: '↑ + J/K', strength: 'heavy',
    startup: 8, active: 9, recovery: 12, damage: 13, hitstun: 20, blockstun: 12,
    knockback: { x: 260, y: 120 }, hitstopMs: 80, meter: 10, airOnly: true,
    hitbox: rect(-30, -70, 120, 75),
  }),
  special: move({
    id: 'amukDasamuka', name: 'Amuk Dasamuka', slot: 'special', inputLabel: 'L', strength: 'special',
    startup: 15, active: 10, recovery: 24, damage: 24, hitstun: 30, blockstun: 18,
    knockback: { x: 480, y: -260 }, hitstopMs: 130, meter: -50,
    // Gelombang darat: pita selebar `width` menyapu dari fromX ke toX selama fase active.
    wave: { fromX: 45, toX: 320, y: -70, h: 70, width: 90 },
  }),
};

/** Definisi fighter (design §3.1). HP, jalan, lompat dari CONCEPT §3; sisanya asumsi tuning. */
export const FIGHTERS = deepFreeze({
  arjuna: {
    id: 'arjuna', name: 'Raden Arjuna', shortName: 'ARJUNA', epithet: 'Satria Angin', side: 0,
    maxHp: 100, walkSpeed: 290, backWalkSpeed: 232, jumpVy: -640, gravity: 1500,
    jumpForwardVx: 260, jumpBackVx: 210, prejumpFrames: 3, landingLagFrames: 4,
    hurtbox: { stand: rect(-28, -190, 56, 190), crouch: rect(-30, -120, 60, 120), air: rect(-28, -190, 56, 190) },
    pushbox: { w: 50, h: 180 },
    moves: ARJUNA_MOVES,
  },
  rahwana: {
    id: 'rahwana', name: 'Prabu Rahwana', shortName: 'RAHWANA', epithet: 'Raksasa Bara', side: 1,
    maxHp: 115, walkSpeed: 215, backWalkSpeed: 172, jumpVy: -560, gravity: 1700,
    jumpForwardVx: 200, jumpBackVx: 160, prejumpFrames: 4, landingLagFrames: 6,
    hurtbox: { stand: rect(-42, -205, 84, 205), crouch: rect(-44, -130, 88, 130), air: rect(-42, -205, 84, 205) },
    pushbox: { w: 76, h: 195 },
    moves: RAHWANA_MOVES,
  },
});

export const FIGHTER_IDS = Object.freeze(Object.keys(FIGHTERS));
export const MOVE_SLOTS = Object.freeze(['light', 'heavy', 'air', 'special']);

export function getFighter(id) {
  const f = FIGHTERS[id];
  if (!f) throw new Error(`fighter tidak dikenal: ${id}`);
  return f;
}

export function getMove(fighterId, slot) {
  const m = getFighter(fighterId).moves[slot];
  if (!m) throw new Error(`slot move tidak dikenal: ${slot}`);
  return m;
}

/**
 * Pilih move untuk tombol serangan yang ditekan.
 * Light/Heavy saat di udara -> air move. Special hanya di darat dan butuh meter >= specialCost.
 * @returns {object|null} MoveDef, atau null kalau tidak bisa keluar.
 */
export function resolveAttack(fighterId, button, { airborne = false, meter = 0 } = {}) {
  const moves = getFighter(fighterId).moves;
  if (button === 'light' || button === 'heavy') return airborne ? moves.air : moves[button];
  if (button === 'special') {
    if (airborne) return null;
    return meter >= moves.special.meterCost ? moves.special : null;
  }
  return null;
}

/** Jumlah frame aktif yang dipegang boneka (proyektil: pose lepas saja). */
export function ownerActiveFrames(m) {
  return m.projectile ? m.projectile.releaseFrames : m.active;
}

/** Total durasi animasi move bagi boneka penyerang. */
export function totalFrames(m) {
  return m.startup + ownerActiveFrames(m) + m.recovery;
}

/**
 * Fase move pada frame ke-`frame` (0-based sejak move dimulai).
 * @returns {'startup'|'active'|'recovery'|'done'}
 */
export function phaseAt(m, frame) {
  if (frame < m.startup) return 'startup';
  if (frame < m.startup + ownerActiveFrames(m)) return 'active';
  if (frame < totalFrames(m)) return 'recovery';
  return 'done';
}

/**
 * Hitbox lokal move pada frame tertentu, atau null kalau tidak aktif / move proyektil.
 * Untuk wave, pita bergerak dari fromX ke toX sepanjang fase active.
 */
export function activeHitbox(m, frame) {
  if (phaseAt(m, frame) !== 'active' || m.projectile) return null;
  if (m.wave) {
    const { fromX, toX, y, h, width } = m.wave;
    const progress = m.active > 1 ? (frame - m.startup) / (m.active - 1) : 1;
    return { x: fromX + (toX - fromX - width) * progress, y, w: width, h };
  }
  return m.hitbox;
}

/** Rect lokal -> dunia. facing = -1 mencerminkan rect terhadap origin. */
export function toWorldRect(r, x, y, facing) {
  return {
    x: facing >= 0 ? x + r.x : x - (r.x + r.w),
    y: y + r.y,
    w: r.w,
    h: r.h,
  };
}

/** AABB overlap (tepi yang hanya bersentuhan tidak dihitung). */
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Skala damage untuk hit ke-n dalam satu combo (n mulai 1). */
export function comboScale(n) {
  const s = COMBAT_RULES.comboScaling;
  return s[Math.min(Math.max(n, 1), s.length) - 1];
}
