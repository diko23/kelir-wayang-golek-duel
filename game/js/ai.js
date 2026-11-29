// Dalang AI KELIR untuk mode 1P. Menghasilkan InputSnapshot yang sama bentuknya dengan keyboard,
// jadi fighter tidak tahu sumber inputnya. Berbasis jarak + jeda reaksi + PRNG ber-seed
// (deterministik: seed + urutan state yang sama => urutan snapshot yang sama). Modul pure.

import { FIGHTERS, phaseAt } from './moves.js';
import { emptySnapshot } from './input.js';
import { mulberry32 } from './textures.js';

const front = (r) => r.x + r.w;

/** Jangkauan efektif tiap serangan dari origin penyerang sampai origin lawan. */
function reachTable(selfId, oppId) {
  const self = FIGHTERS[selfId];
  const oppHalf = FIGHTERS[oppId].hurtbox.stand.w / 2;
  const { light, heavy, special } = self.moves;
  const specialReach = special.projectile
    ? special.projectile.spawn.x + (special.projectile.speed * special.projectile.lifetimeFrames) / 60
    : special.wave.toX + oppHalf;
  return {
    light: front(light.hitbox) + oppHalf,
    heavy: front(heavy.hitbox) + oppHalf,
    special: specialReach,
    specialMin: special.projectile ? 200 : 140,
  };
}

/**
 * @param {{ seed?: number, level?: number }} [opts] level 0..1 (reaksi & agresi)
 */
export function createDalang({ seed = 2911, level = 0.6 } = {}) {
  const rng = mulberry32(seed);
  const delay = Math.round(16 - level * 8);
  const seen = [];
  let plan = { kind: 'idle', frames: 0 };
  let blockFrames = 0;
  let cooldown = 0;
  let prev = emptySnapshot();
  let reach = null;

  function observe(opp, match, side) {
    const ph = opp.state === 'attack' ? phaseAt(opp.move, opp.moveFrame) : null;
    const incoming = match.projectiles.some((p) => p.alive && p.owner !== side);
    seen.push({ x: opp.x, airborne: !opp.onGround, attacking: ph === 'startup' || ph === 'active', vy: opp.vy, incoming });
    if (seen.length > delay + 1) seen.shift();
    return seen[0];
  }

  /** Tombol serangan hanya true satu tick (edge), lalu wajib dilepas. */
  function tap(out, btn) {
    if (!prev[btn]) out[btn] = true;
  }

  return {
    level,
    reset() {
      seen.length = 0;
      plan = { kind: 'idle', frames: 0 };
      blockFrames = 0;
      cooldown = 0;
      prev = emptySnapshot();
    },

    /** Satu keputusan per tick untuk fighter `side` (0 atau 1). */
    think(match, side) {
      const self = match.fighters[side];
      const opp = match.fighters[1 - side];
      reach ??= reachTable(self.id, opp.id);
      const out = emptySnapshot();
      const toOpp = Math.sign(opp.x - self.x) || self.facing;
      const fwd = toOpp > 0 ? 'right' : 'left';
      const back = toOpp > 0 ? 'left' : 'right';
      const d = Math.abs(opp.x - self.x);
      const view = observe(opp, match, side);
      if (cooldown > 0) cooldown -= 1;

      if (match.phase !== 'fight') {
        prev = out;
        return out;
      }

      // Hit-confirm: lanjutkan cancel kalau serangan kena.
      if (self.state === 'attack') {
        if (self.hasHit && rng() < 0.35 + level * 0.5) {
          if (self.move.slot === 'light') tap(out, self.meter >= 50 && rng() < 0.3 ? 'special' : 'heavy');
          else if (self.move.slot === 'heavy' && self.meter >= 50) tap(out, 'special');
        }
        prev = out;
        return out;
      }

      // Bertahan dari ancaman yang sudah "terlihat" (jeda reaksi).
      if (blockFrames > 0) {
        blockFrames -= 1;
        out[back] = true;
        prev = out;
        return out;
      }
      const threat = (view.attacking && d < reach.heavy + 70) || (view.incoming && d < 420);
      if (threat && self.onGround && rng() < 0.3 + level * 0.5) {
        blockFrames = 14 + Math.floor(rng() * 10);
        out[back] = true;
        prev = out;
        return out;
      }

      if (!self.onGround) {
        // Lompat masuk: serangan udara saat turun dekat lawan.
        if (self.vy > 0 && d < reach.heavy && rng() < 0.5) tap(out, rng() < 0.5 ? 'light' : 'heavy');
        prev = out;
        return out;
      }

      // Anti-udara.
      if (view.airborne && d < reach.heavy + 40 && cooldown === 0 && rng() < level * 0.5) {
        tap(out, 'heavy');
        cooldown = 20;
      } else if (self.meter >= 50 && d >= reach.specialMin && d < reach.special && cooldown === 0 && rng() < 0.05) {
        tap(out, 'special');
        cooldown = 40;
      } else if (d < reach.light - 6 && cooldown === 0 && rng() < 0.25 + level * 0.3) {
        tap(out, rng() < 0.65 ? 'light' : 'heavy');
        cooldown = 10 + Math.floor(rng() * 22);
      } else {
        if (plan.frames <= 0) {
          const r = rng();
          if (d > reach.light) plan = r < 0.75 ? { kind: 'forward', frames: 8 + rng() * 24 } : r < 0.9 ? { kind: 'idle', frames: 6 + rng() * 16 } : { kind: 'jump', frames: 1 };
          else plan = r < 0.45 ? { kind: 'idle', frames: 4 + rng() * 10 } : r < 0.8 ? { kind: 'back', frames: 6 + rng() * 14 } : { kind: 'crouch', frames: 8 + rng() * 12 };
        }
        plan.frames -= 1;
        if (plan.kind === 'forward') out[fwd] = true;
        else if (plan.kind === 'back') out[back] = true;
        else if (plan.kind === 'crouch') out.down = true;
        else if (plan.kind === 'jump') {
          out.up = true;
          out[fwd] = true;
        }
      }
      prev = out;
      return out;
    },
  };
}
