---
inclusion: always
---

# Struktur Repo & Kontrak Modul

Struktur repo mengikuti **persis** `CONCEPT.md` bagian 5. Jangan menambah folder top-level baru.

```text
kelir-wayang-golek-duel/
├── LICENSE, README.md
├── main.ts                      # dari kit make.fun (JANGAN dibuat agent)
├── vendor/makefun-game.ts       # dari kit make.fun (JANGAN dibuat agent)
├── screenshots/                 # 01-title-select, 02-midfight-clash, 03-ko-dramatic, 04-stage1-special (.png)
├── game/
│   ├── index.html
│   ├── css/style.css
│   ├── assets/fonts/            # 1 file .woff2 OFL lokal (ditambahkan belakangan)
│   └── js/
│       ├── main.js  palette.js  engine.js  input.js  moves.js  fighters.js  combat.js  ai.js
│       ├── textures.js  stageRenderer.js  puppetRenderer.js  vfx.js  hud.js  audio.js
│       └── screenshotStage.js
├── tests/combat.test.mjs        # satu-satunya file test (Node 22, node:test)
└── .kiro/ steering/ hooks/ specs/wayang-golek-duel/
```

Pengecualian sementara: `game/js/wave1Preview.js` (kartu pratinjau checkpoint Wave 1).
File ini **wajib dihapus** saat `main.js` versi Wave 3 dibuat.

## Lapisan

- **Simulasi (pure, jalan di Node tanpa browser):** `moves.js`, `fighters.js`, `combat.js`, `ai.js`,
  `engine.js`, logika inti `input.js`. Dilarang menyentuh `document`, `window`, canvas, atau Web Audio.
- **Presentasi (browser):** `palette.js` (pure, dipakai semua), `textures.js`, `stageRenderer.js`,
  `puppetRenderer.js`, `vfx.js`, `hud.js`, `audio.js`.
- **Bootstrap:** `main.js` (satu-satunya yang boleh mengikat DOM: canvas, keyboard listener, font load),
  `screenshotStage.js`.

## Kontrak antar modul

- `palette.js` → sumber tunggal warna untuk semua renderer, HUD, VFX, tekstur.
  `style.css` hanya boleh memakai CSS variable di blok `:root` yang nilainya cermin persis `palette.js`
  (dicek oleh test + hook).
- `moves.js` → dipakai `fighters.js` & `combat.js` (dan `ai.js` untuk range). Semua angka tuning
  combat (frame data, hitbox, HP, kecepatan, aturan ronde) hanya di sini. Tidak ada if-else per move.
- `input.js` → menghasilkan snapshot input per frame. Keyboard dan Dalang AI menghasilkan bentuk
  snapshot yang sama (`{left,right,up,down,light,heavy,special}`), sehingga fighter tidak tahu sumbernya.
- `engine.js` **tidak boleh** memanggil DOM langsung. Waktu dan render callback disuntik dari `main.js`.
- Modul presentasi membaca state simulasi, **tidak** mengubahnya.
- Semua modul import tanpa efek samping: tidak ada akses DOM/AudioContext saat import
  (supaya `node --test` bisa mengimpor modul apa pun).

## Konvensi kode

- ES module, `export` bernama, tanpa default export.
- Koordinat: origin fighter di titik kaki tengah (y = garis tanah), sumbu y ke bawah.
  Hitbox didefinisikan menghadap kanan (`facing = +1`); dibalik di runtime untuk `facing = -1`.
- Satuan: posisi px, kecepatan px/s, durasi move dalam frame 60 Hz, hit-stop dalam ms.
- Komentar & teks UI boleh Bahasa Indonesia; identifier Bahasa Inggris.
