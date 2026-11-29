---
inclusion: always
---

# Tech Stack & Hard Constraints

## Stack

- **Vanilla JavaScript, ES Modules**, HTML5 **Canvas 2D** dengan resolusi internal tetap **960×540**
  (diskalakan via CSS ke viewport desktop Chrome, aspek 16:9 dijaga).
- Fixed timestep **60 Hz**: `STEP = 1 / 60`, accumulator di-clamp `0.1 s`. Semua frame data dalam frame 60 Hz.
- Audio: **Web Audio API**, 100% sintesis prosedural (oscillator + noise buffer). Tanpa file audio.
- Tekstur: digambar prosedural ke offscreen canvas sekali saat init (`initTextures()`).
- Random di simulasi & tekstur pakai PRNG ber-seed (deterministik untuk `?shot=`), bukan `Math.random`.
  Pengecualian: variasi pitch SFX boleh non-deterministik.
- Node **22** untuk `main.ts` (dari kit make.fun) dan unit test `node --test tests/combat.test.mjs`.

## Hard constraint (tidak bisa ditawar)

1. **Zero build step.** `game/index.html` dibuka langsung oleh static server, tanpa bundler/transpiler.
2. **Zero framework / library.** Dilarang React, Phaser, Kaplay, Vite, webpack, dll.
   Semua `import` di `game/js/` wajib relatif (`./` atau `../`), tidak ada bare specifier.
3. **Zero network request ke luar** dari `game/`: dilarang `http://`, `https://`, CDN, Google Fonts,
   gambar/audio/font eksternal, `fetch`/`XMLHttpRequest`/`WebSocket`/`EventSource` ke URL apa pun.
   Satu-satunya resource yang dimuat: file lokal di `game/` (HTML, CSS, JS, font lokal).
4. **Palet 20 warna terkunci** di `game/js/palette.js`. Lihat `art-guardrails.md`.
5. **Font**: `@font-face` menunjuk file lokal `game/assets/fonts/ChakraPetch-Bold.woff2` dengan fallback
   font sistem. Jangan membuat file `.woff2` palsu; file font OFL asli ditambahkan belakangan.
6. **Jangan membuat** `main.ts` atau `vendor/makefun-game.ts`. Keduanya disalin dari kit make.fun
   oleh dikoo sebelum submit.
7. Lisensi repo MIT (sudah ada `LICENSE`).

## Catatan runtime

- ES Modules tidak jalan dari `file://` di Chrome. Untuk dev/screenshot, sajikan `game/` lewat
  static server lokal (mis. `python3 -m http.server` di folder `game/`). Harness `main.ts` dari kit
  yang dipakai saat penjurian.
- `AudioContext` dibuat/di-resume hanya setelah gesture user (autoplay policy Chrome).
- Font canvas: tunggu `document.fonts.load(...)` (dengan timeout) sebelum render teks pertama.

## Verifikasi

- `node --test tests/combat.test.mjs` harus hijau sebelum wave dianggap selesai.
- `node .kiro/hooks/bounty-guardrail.mjs` harus lolos (dijalankan otomatis oleh hook `Stop`).
- Cek Network di Chrome/Playwright: 0 request ke host selain server lokal.
