// Audio KELIR: 100% sintesis Web Audio, tanpa file audio.
// AudioContext baru dibuat di unlock() (dipanggil dari gesture user pertama).
// Sebelum unlock atau saat muted, play() tidak melakukan apa-apa.
// v1: gong sederhana (sinus + partial + wobble amplitudo). Gong FM kompleks di-cut (V1 CUT LIST).

/** Nada slendro saron/bonang (Hz), CONCEPT §4. */
export const SLENDRO_HZ = Object.freeze([261.6, 293.7, 349.2, 392.0, 440.0, 523.3]);

export const SOUND_NAMES = Object.freeze(['woodClack', 'kendangThump', 'saron', 'gong', 'uiSelect', 'roundStart']);

const MASTER_GAIN = 0.8;
const SILENT = 0.0001; // target exponentialRamp tidak boleh 0

/** Faktor pitch acak 1 ± pct (default ±8%). */
export function jitter(rng = Math.random, pct = 0.08) {
  return 1 + (rng() * 2 - 1) * pct;
}

/** Envelope attack-decay eksponensial pada GainNode. */
function envelope(gainNode, t, peak, attack, decay) {
  const g = gainNode.gain;
  g.setValueAtTime(SILENT, t);
  g.exponentialRampToValueAtTime(peak, t + attack);
  g.exponentialRampToValueAtTime(SILENT, t + attack + decay);
}

function makeNoiseBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/**
 * @param {{ AudioContextCtor?: any, rng?: () => number }} [opts]
 */
export function createAudio({ AudioContextCtor, rng = Math.random } = {}) {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;

  function noiseSource(t, dur) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.start(t, rng() * 0.5, dur + 0.05);
    return src;
  }

  function osc(type, freq, t, dur) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  function chain(...nodes) {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    nodes[nodes.length - 1].connect(master);
  }

  const VOICES = {
    /** Block / Light hit: noise bandpass 900–1400 Hz decay 45 ms + klik triangle. */
    woodClack(t, { gain = 0.7 } = {}) {
      const p = jitter(rng);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 * p, t);
      bp.Q.setValueAtTime(2.3, t);
      const ng = ctx.createGain();
      envelope(ng, t, gain, 0.002, 0.045);
      chain(noiseSource(t, 0.06), bp, ng);

      const cg = ctx.createGain();
      envelope(cg, t, gain * 0.45, 0.001, 0.022);
      chain(osc('triangle', 1750 * p, t, 0.03), cg);
    },

    /** Heavy hit / slam: sinus 180 -> 55 Hz dalam 120 ms + transient noise. */
    kendangThump(t, { gain = 0.9 } = {}) {
      const p = jitter(rng);
      const o = osc('sine', 180 * p, t, 0.4);
      o.frequency.exponentialRampToValueAtTime(55 * p, t + 0.12);
      const og = ctx.createGain();
      envelope(og, t, gain, 0.004, 0.34);
      chain(o, og);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      const ng = ctx.createGain();
      envelope(ng, t, gain * 0.4, 0.001, 0.03);
      chain(noiseSource(t, 0.05), lp, ng);
    },

    /** Saron/bonang slendro: fundamental + dua partial metalik + ketukan palu. */
    saron(t, { note = 0, octave = 1, gain = 0.4 } = {}) {
      const f = SLENDRO_HZ[((note % 6) + 6) % 6] * octave * jitter(rng, 0.004);
      const partials = [
        [1, 1, 0.9],
        [2.76, 0.32, 0.32],
        [5.4, 0.12, 0.12],
      ];
      for (const [ratio, amp, decay] of partials) {
        const g = ctx.createGain();
        envelope(g, t, gain * amp, 0.003, decay);
        chain(osc('sine', f * ratio, t, decay + 0.05), g);
      }
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3000, t);
      const ng = ctx.createGain();
      envelope(ng, t, gain * 0.25, 0.001, 0.012);
      chain(noiseSource(t, 0.03), hp, ng);
    },

    /** Gong sederhana (K.O.): sinus 65 Hz + partial 2.76x, wobble amplitudo 3 Hz, decay 2.4 s. */
    gong(t, { gain = 0.9 } = {}) {
      const dur = 2.4;
      const body = ctx.createGain();
      envelope(body, t, gain, 0.012, dur);
      const wobble = ctx.createGain();
      wobble.gain.setValueAtTime(1, t);
      const lfo = osc('sine', 3, t, dur);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.18, t);
      lfo.connect(lfoDepth);
      lfoDepth.connect(wobble.gain);
      chain(osc('sine', 65, t, dur), body, wobble);

      const partial = ctx.createGain();
      envelope(partial, t, gain * 0.25, 0.01, dur * 0.6);
      chain(osc('sine', 65 * 2.76, t, dur), partial);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      const ng = ctx.createGain();
      envelope(ng, t, gain * 0.3, 0.002, 0.08);
      chain(noiseSource(t, 0.1), lp, ng);
    },

    uiSelect(t, opts = {}) {
      VOICES.saron(t, { note: 3, octave: 1, gain: 0.32, ...opts });
    },

    /** Pembuka babak: tiga nada saron naik (slendro 1-3-5). */
    roundStart(t, opts = {}) {
      [0, 2, 4].forEach((note, i) => VOICES.saron(t + i * 0.13, { note, gain: 0.38, ...opts }));
    },
  };

  return {
    /** Buat/resume AudioContext. Panggil dari handler gesture user. */
    unlock() {
      if (!ctx) {
        const Ctor = AudioContextCtor ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Ctor) return false;
        ctx = new Ctor();
        const comp = ctx.createDynamicsCompressor();
        master = ctx.createGain();
        master.gain.setValueAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime);
        master.connect(comp);
        comp.connect(ctx.destination);
        noise = makeNoiseBuffer(ctx);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    },
    get unlocked() {
      return ctx !== null;
    },
    isMuted() {
      return muted;
    },
    setMuted(value) {
      muted = Boolean(value);
      if (master) master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime, 0.02);
      return muted;
    },
    toggleMute() {
      return this.setMuted(!muted);
    },
    /**
     * Mainkan suara. `opts.delay` (detik) menunda mulai.
     * @returns {boolean} true kalau suara dijadwalkan.
     */
    play(name, opts = {}) {
      if (!ctx || muted) return false;
      const voice = VOICES[name];
      if (!voice) throw new Error(`suara tidak dikenal: ${name}`);
      voice(ctx.currentTime + 0.005 + (opts.delay ?? 0), opts);
      return true;
    },
  };
}
