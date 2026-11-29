// Bootstrap KELIR — versi Wave 1 (sementara).
// Hanya me-render kartu pratinjau statis (wave1Preview.js) untuk checkpoint visual.
// Diganti total oleh main.js Wave 3 (state screen, loop, ?shot=); wave1Preview.js ikut dihapus.

import { initTextures } from './textures.js';
import { createAudio } from './audio.js';
import { KeyboardSource } from './input.js';
import { renderWave1Preview, FONT_FAMILY } from './wave1Preview.js';

const FONT_TIMEOUT_MS = 1500;

/** Tunggu font display lokal (kalau ada), maksimal FONT_TIMEOUT_MS. */
async function loadDisplayFont() {
  if (!document.fonts?.load) return false;
  try {
    const faces = await Promise.race([
      document.fonts.load(`700 48px ${FONT_FAMILY}`),
      new Promise((resolve) => setTimeout(() => resolve([]), FONT_TIMEOUT_MS)),
    ]);
    return faces.length > 0;
  } catch {
    return false;
  }
}

async function boot() {
  const canvas = document.getElementById('kelir');
  const ctx = canvas.getContext('2d');
  const fontLoaded = await loadDisplayFont();
  initTextures();
  renderWave1Preview(ctx);
  canvas.dataset.ready = '1';
  canvas.dataset.font = fontLoaded ? 'chakra-petch' : 'fallback';

  // Papan uji audio kecil: F/J clack, G/K kendang, H/L gong, tombol lain saron. M = mute.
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
}

boot();
