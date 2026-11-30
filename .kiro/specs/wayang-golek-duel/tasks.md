# Tasks: KELIR — Wayang Golek Duel (v1)

Mengimplementasikan `design.md`. Dipecah ke **4 dependency waves**: task di dalam satu wave tidak
saling bergantung; wave berikutnya baru mulai setelah wave sebelumnya selesai, `node --test` hijau,
guardrail lolos, dan checkpoint manusia (kalau ada) di-approve dikoo.

Aturan eksekusi:
- Maks **2 agent barengan** (revisi CONCEPT, RAM x280). Default: sekuensial.
- Tiap task selesai = file dibuat + test terkait hijau + `node .kiro/hooks/bounty-guardrail.mjs` lolos.
- QC/test lolos **bukan** approval. Checkpoint visual menunggu dikoo.
- Laporan per wave: file yang diubah + hasil `node --test`.
- V1 CUT LIST tidak dikerjakan: Stage 2, ekspresi portrait berubah, gong FM kompleks.

---

## Wave 1 — Pondasi (paralel)

- [x] 1.1 `game/js/palette.js`
  - `PALETTE` beku berisi 20 token persis `art-guardrails.md` (token ke-6 = `BLENCONG_BARA`).
  - `PALETTE_TOKENS`, `hexToRgb`, `withAlpha(token, a)` (validasi token & alpha 0..1), `cssVarName(token)`, `FIGHTER_COLORS` (arjuna/rahwana: primary, highlight, accent, wood, hud bar).
  - Tanpa akses DOM saat import.
  - _Requirements: R3.2, R3.15_

- [x] 1.2 `game/js/moves.js`
  - `STAGE` (geometri design §2), `FIGHTERS` (design §3.1), 8 `MoveDef` (design §3.2), `COMBAT_RULES` (design §3.3).
  - Helper pure: `getFighter`, `getMove`, `resolveAttack(fid, button, { airborne, meter })`, `totalFrames`, `phaseAt`, `toWorldRect`, `rectsOverlap`.
  - Semua objek di-`Object.freeze` dalam (deep freeze).
  - _Requirements: R2.1, R2.2, R2.6, R2.7, R2.10, R2.11_

- [x] 1.3 `game/js/input.js`
  - `KEYMAPS` P1/P2 (`KeyboardEvent.code`), `SYSTEM_KEYS`, `BUTTONS`, `emptySnapshot()`.
  - `PlayerInput`: edge, buffer 8 frame, `consume`, `axisX`, `isHoldingBack(facing)`.
  - `KeyboardSource`: `attach(target)`/`detach()`, abaikan repeat, `preventDefault` tombol game, lepas semua saat `blur`, `snapshot(player)`, `systemPressed(name)`, `endFrame()`.
  - DOM hanya lewat `target` yang disuntik (bisa EventTarget palsu di test).
  - _Requirements: R1.1–R1.8_

- [x] 1.4 `game/js/textures.js`
  - `mulberry32(seed)`, `TEXTURE_NAMES`, `initTextures({ createCanvas, seed })` membuat 6 tekstur design §7, `getTexture`, `getPattern(ctx, name)` dengan cache per context.
  - Hanya warna dari `palette.js` (+ `withAlpha`). Tanpa akses DOM saat import.
  - _Requirements: R3.1, R3.2, R3.3_

- [x] 1.5 `game/js/audio.js`
  - `SLENDRO_HZ`, `jitter(rng, pct)`, `createAudio()` → `unlock`, `isMuted`, `setMuted`, `toggleMute`, `play(name, opts)`.
  - Voice: `woodClack`, `kendangThump`, `saron`, `gong` (sederhana, tanpa FM), `uiSelect`, `roundStart`.
  - `AudioContext` baru dibuat di `unlock()`; `play()` no-op sebelum unlock atau saat muted.
  - _Requirements: R4.1–R4.6_

- [x] 1.6 `game/index.html` + `game/css/style.css` + `game/assets/fonts/`
  - `index.html`: satu `<canvas id="kelir" width="960" height="540">`, `<link>` ke `css/style.css`, `<script type="module" src="js/main.js">`, judul `KELIR — Wayang Golek Duel`, `lang="id"`, tanpa URL eksternal.
  - `style.css`: blok `:root` cermin 20 token, `@font-face` lokal (design §9), canvas diskalakan fit 16:9 di tengah, latar `var(--night-deep)`, tanpa scroll.
  - `game/assets/fonts/README.md`: catatan bahwa `ChakraPetch-Bold.woff2` (OFL) ditambahkan belakangan. **Tidak** membuat file font palsu.
  - _Requirements: R6.1–R6.3_

- [x] 1.7 `tests/combat.test.mjs` (blok Wave 1)
  - Test palette, moves, input, textures/audio sesuai design §11.
  - _Requirements: R2.1, R2.2, R1.6, R3.2_

- [x] 1.8 **Checkpoint visual Wave 1** (di-approve dikoo) (keputusan dikoo, opsi a)
  - `game/js/wave1Preview.js` (sementara) + `game/js/main.js` versi bootstrap minimal: render 1 frame statis kartu pratinjau title screen: layout, palet, tekstur, HUD band, judul, tombol menu batik, kedua boneka sebagai **siluet placeholder** (bukan artikulasi 11 komponen).
  - Sajikan `game/` lewat static server lokal, render di Chrome (Playwright), simpan screenshot ukuran penuh + thumbnail 320×180 ke `.kiro/artifacts/` workspace (bukan `screenshots/`). Catat request jaringan (target: 0 request keluar).
  - **Tunggu approval dikoo** sebelum Wave 2.
  - _Requirements: R3.1, R3.2, R6.1_

## Wave 2 — Core systems (3 jalur paralel, maks 2 barengan)

Prasyarat: Wave 1 selesai + checkpoint 1.8 di-approve. Pelajari pola (bukan kode/aset) dari
ioNihal/Game2D, Jimmyu2foru18/2D-Fighting-Game, CodeWritingCow/javascript-fighting-game,
vukyn/8bit-fight, Hackthings/javascript-fighting-game untuk FSM, hitbox, loop 2P.

**Jalur A: Combat**

- [x] 2.1 `game/js/fighters.js`: `createFighter`, `stepFighter` (FSM idle/walk/jump/crouch/block/attack/hitstun/blockstun/ko/win), gravitasi, facing otomatis, konsumsi buffer, squash/stretch & `cempuritTilt` sebagai data. _R1.4, R1.6, R2.3, R3.14_
- [x] 2.2 `game/js/combat.js`: hit sekali per move, chip 20%, combo scaling, meter, proyektil Panah Bayu, gelombang Amuk Dasamuka, pushbox + corner pushback, hit-stop & event, KO, time over, Best-of-3. _R2.3–R2.14_
- [x] 2.3 `game/js/ai.js`: Dalang AI berbasis jarak + jeda reaksi + PRNG ber-seed, output `InputSnapshot`. _R1.9_
- [x] 2.4 `tests/combat.test.mjs` (blok Wave 2): FSM, hit/block/chip, combo scaling, meter special, pushbox, KO, time over (termasuk seri), Best-of-3, AI deterministik. _R2_

**Jalur B: Stage & boneka**

- [x] 2.5 `game/js/stageRenderer.js`: Stage 1 Pendopo Blencong (layer 1, 2, 4, 7), ayunan blencong, `blencongPos(t)`. Tanpa Stage 2. _R3.7_
- [x] 2.6 `game/js/puppetRenderer.js`: boneka 11 komponen ber-pivot, outline 2–3 px, tekstur kayu, pose per state, tuding & cempurit melengkung, cast shadow di kelir, hit flash. _R3.4–R3.6, R3.14_

**Jalur C: HUD & VFX**

- [x] 2.7 `game/js/hud.js`: health bar miring batik + damage ghost 300 ms, portrait chip statis, timer gunungan, round pips, sakti meter, combo badge, banner scale slam, title screen. _R3.9–R3.11, R1.11_
- [x] 2.8 `game/js/vfx.js`: pool 120 partikel, serpihan kayu, percikan emas/bara, hit-spark kelopak/cakra, proyektil & gelombang. _R3.12_

- [x] 2.9 **Checkpoint visual Wave 2** (di-approve dikoo) (wajib, revisi CONCEPT #4): render 1 frame statis kedua boneka asli di Stage 1 + HUD; screenshot penuh + thumbnail 320×180. **Tunggu approval dikoo** sebelum Wave 3.

## Wave 3 — Integrasi & juice

- [x] 3.1 `game/js/engine.js`: `createGame`, `step`, `createLoop` (STEP 1/60, clamp 0.1 s, waktu disuntik), hit-stop, slow-mo KO 0.35× 1.1 s, kamera trauma shake + zoom 1.08×, `JUICE`. Tanpa DOM. _R3.12, R3.13_
- [x] 3.2 `game/js/main.js` versi final: title (`2P VERSUS` / `1P VS DALANG`), intro ronde, fight, roundEnd, matchEnd, `M` mute, `R` rematch, unlock audio di gesture pertama, font load dengan timeout, event → audio/vfx. **Hapus `game/js/wave1Preview.js`.** _R1.10, R1.11, R4.6_
- [x] 3.3 Tuning juice: hit-stop, shake, flash, partikel, KO slow-mo di Chrome; angka hanya di `moves.js` / `JUICE`. _R3.12, R3.13_
- [x] 3.4 `game/js/screenshotStage.js` + `?shot=1..4`: state deterministik untuk 4 money shot. _R5.1, R5.2_
- [x] 3.5 `tests/combat.test.mjs` (blok Wave 3): loop fixed-step & clamp, hit-stop membekukan simulasi, slow-mo, determinisme `stageShot(n)`. _R5.2_
- [x] 3.6 Play-test 2P + 1P vs AI di Chrome (Playwright): satu match penuh sampai pemenang, `M`, `R`, time over.

## Wave 4 — QA, screenshot & packaging

- [x] 4.1 Verifikasi Network: 0 request ke host selain server lokal, untuk title, fight, dan `?shot=1..4`. _R6.1_
- [x] 4.2 Capture 4 screenshot (JPEG q90, maks 256 KiB per file sesuai gate kit) ke `screenshots/` (`01-title-select.png`, `02-midfight-clash.png`, `03-ko-dramatic.png`, `04-stage1-special.png`) dari render asli. _R5.3_
- [x] 4.3 Adversarial visual review (konteks segar): kontras, pose, overlap HUD, keterbacaan di 320×180; perbaiki temuan tajam. _R3.5_
- [x] 4.4 Pasang font asli `ChakraPetch-Bold.woff2` (OFL) bila sudah disediakan; cek tidak ada 404 lokal.
- [x] 4.5 `README.md`: cara main, kontrol, arsitektur, badge make.fun, lisensi MIT. _R6.6_
- [x] 4.6 (main.ts + vendor disalin byte-exact dari kit; `MAKEFUN_OUTPUT_DIR=out node main.ts` exit 0, dossier OK) Verifikasi `main.ts` + `vendor/makefun-game.ts` dari kit sudah ditambahkan dikoo (agent **tidak** membuat/mengubah file ini); jalankan sesuai instruksi kit. _R6.4_
- [x] 4.7 Guardrail final + `node --test` hijau; push hanya sesuai prosedur dikoo (REQUIREMENTS.md).
