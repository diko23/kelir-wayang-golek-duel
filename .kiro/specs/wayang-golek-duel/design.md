# Design: KELIR — Wayang Golek Duel (v1)

Mengimplementasikan `requirements.md` (R1–R6). Steering yang mengikat: `product.md`, `tech.md`,
`structure.md`, `art-guardrails.md`.

## 1. Ringkasan arsitektur

```text
                 ┌──────────────────────── main.js (bootstrap, DOM, ?shot=) ─────────────────────┐
 keyboard ──► input.js ──► snapshot ┐                                                            │
 ai.js ─────────────────► snapshot ─┼─► engine.js (fixed 60 Hz, hit-stop, slow-mo, camera)        │
                                    │      └─► fighters.js (FSM) ◄─► combat.js (hit, push, ronde) │
                                    │              ▲ moves.js (data)                              │
                                    └──────────────┘                                              │
 GameState (read-only untuk presentasi) ─► stageRenderer / puppetRenderer / vfx / hud ─► canvas  │
                                       └─► events[] ─► audio.js, vfx.js                           │
                 palette.js + textures.js dipakai semua renderer ────────────────────────────────┘
```

- **Simulasi** (pure, diuji di Node): `moves.js`, `input.js` (inti), `fighters.js`, `combat.js`, `ai.js`, `engine.js`.
- **Presentasi** (browser): `textures.js`, `stageRenderer.js`, `puppetRenderer.js`, `vfx.js`, `hud.js`, `audio.js`.
- Simulasi menulis event (`hit`, `block`, `ko`, `roundStart`, ...) ke `state.events`; presentasi
  mengonsumsinya per frame. Presentasi tidak pernah mengubah state simulasi.

## 2. Geometri & koordinat

| Konstanta | Nilai | Catatan |
|---|---|---|
| `VIEW_W × VIEW_H` | 960 × 540 | resolusi internal tetap |
| HUD band | y 0–81 | ~15% atas |
| Layar kelir | x 40–920, y 92–440 | cahaya blencong dari (480, 70) |
| `GROUND_Y` | 440 | tepi atas gebog = titik kaki/origin fighter |
| Gebog | y 440–500 | foreground, cempurit "menancap" di sini |
| Batas panggung | x 70–890 | `STAGE_LEFT`, `STAGE_RIGHT` |
| Posisi awal | P1 x 300, P2 x 660 | saling berhadapan |

- Origin fighter = titik kaki tengah di `GROUND_Y`; y ke bawah; `facing` ∈ {+1, −1}.
- `Rect = { x, y, w, h }` relatif ke origin untuk `facing = +1`. Dunia: `toWorld(rect, fx, fy, facing)`
  → jika `facing = −1`, `x' = −(x + w)`.

## 3. Model data

### 3.1 `FighterDef` (`moves.js`)

```js
{
  id: 'arjuna' | 'rahwana',
  name: 'Raden Arjuna', shortName: 'ARJUNA', epithet: 'Satria Angin',
  maxHp, walkSpeed, backWalkSpeed, jumpVy, gravity,
  hurtbox: { stand: Rect, crouch: Rect, air: Rect },
  pushbox: { w, h },
  moves: { light: MoveDef, heavy: MoveDef, air: MoveDef, special: MoveDef },
}
```

| Atribut | Arjuna | Rahwana | Sumber |
|---|---|---|---|
| `maxHp` | 100 | 115 | CONCEPT §3 |
| `walkSpeed` (px/s) | 290 | 215 | CONCEPT §3 |
| `jumpVy` (px/s) | −640 | −560 | CONCEPT §3 |
| `backWalkSpeed` | 232 (0.8×) | 172 (0.8×) | **asumsi tuning** |
| `jumpForwardVx` / `jumpBackVx` | 260 / 210 | 200 / 160 | **asumsi tuning** (Wave 2) |
| `prejumpFrames` / `landingLagFrames` | 3 / 4 | 4 / 6 | **asumsi tuning** (Wave 2; landing lag hanya kalau mendarat saat air attack) |
| `gravity` (px/s²) | 1500 | 1700 | **asumsi tuning** (apex ≈ 137 / 92 px) |
| hurtbox stand | (−28, −190, 56, 190) | (−42, −205, 84, 205) | **asumsi tuning** |
| hurtbox crouch | (−30, −120, 60, 120) | (−44, −130, 88, 130) | **asumsi tuning** |
| pushbox w×h | 50 × 180 | 76 × 195 | **asumsi tuning** |

### 3.2 `MoveDef` (`moves.js`)

```js
{
  id: 'sabetTuding', name: 'Sabet Tuding', slot: 'light' | 'heavy' | 'air' | 'special',
  inputLabel: 'F',                 // untuk README/HUD saja
  strength: 'light' | 'heavy' | 'special',   // menentukan trauma shake & SFX
  startup, active, recovery,       // frame 60 Hz
  damage, hitstun, blockstun,
  knockback: { x, y },             // px/s, y negatif = ke atas
  hitstopMs, meterGain, meterCost,
  airOnly: boolean,
  hitbox: Rect | null,             // null untuk move proyektil / wave
  projectile: { spawn: {x,y}, speed, lifetimeFrames, releaseFrames, rect: Rect } | null,
  wave: { fromX, toX, y, h, width } | null,  // pita selebar `width` menyapu fromX -> toX selama active
}
```

- Proyektil: `active` (35) = umur proyektil; boneka hanya menahan pose lepas `releaseFrames` (4, **asumsi tuning**),
  jadi `totalFrames(panahBayu) = 12 + 4 + 18`.
- `strength`: Light & Tendang Selendang = `light`; Heavy & Timpa Raksasa (slam) = `heavy`; Special = `special` (**asumsi tuning**).
- `comboScale(n)` tinggal di `moves.js` (data), dipakai `combat.js`.

Frame data persis CONCEPT §3 (diuji di `tests/combat.test.mjs`):

| Move | slot | S/A/R | Dmg | HS/BS | KB | Stop ms | Meter |
|---|---|---|---|---|---|---|---|
| Sabet Tuding | light | 5/4/9 | 7 | 14/8 | (160, 0) | 50 | +8 |
| Tusuk Keris | heavy | 10/5/16 | 14 | 22/13 | (320, −140) | 90 | +14 |
| Tendang Selendang | air | 6/8/10 | 10 | 18/10 | (220, 80) | 70 | +10 |
| Panah Bayu | special | 12/35/18 | 18 | 26/14 | (380, −180) | 110 | −50 |
| Pukul Tangan | light | 7/5/11 | 9 | 16/10 | (200, 0) | 60 | +8 |
| Hantam Gada | heavy | 14/6/20 | 19 | 26/16 | (420, −200) | 105 | +16 |
| Timpa Raksasa | air | 8/9/12 | 13 | 20/12 | (260, 120) | 80 | +10 |
| Amuk Dasamuka | special | 15/10/24 | 24 | 30/18 | (480, −260) | 130 | −50 |

Hitbox (**asumsi tuning**, menghadap kanan):

| Move | Bentuk | Rect / parameter | Jangkauan depan |
|---|---|---|---|
| Sabet Tuding | hitbox | (20, −150, 100, 28) | 120 px |
| Tusuk Keris | hitbox | (25, −125, 125, 26) | 150 px |
| Tendang Selendang | hitbox | (0, −95, 90, 60) | 90 px |
| Panah Bayu | proyektil | spawn (50, −140), 720 px/s, 35 f, rect (−24, −10, 48, 20) | ≈ 470 px |
| Pukul Tangan | hitbox | (30, −160, 80, 36) | 110 px |
| Hantam Gada | hitbox | (25, −185, 105, 95) | 130 px |
| Timpa Raksasa | hitbox | (−30, −70, 120, 75) | 90 px |
| Amuk Dasamuka | wave | dari x 45 ke 320, y −70, h 70 | 320 px |

### 3.3 `COMBAT_RULES` (`moves.js`)

| Kunci | Nilai | Sumber |
|---|---|---|
| `comboScaling` | [1, 0.85, 0.7, 0.5] | CONCEPT §3 |
| `chipRatio` | 0.2 | CONCEPT §3 |
| `inputBufferFrames` | 8 | CONCEPT §3 |
| `meterMax` / `specialCost` | 100 / 50 | CONCEPT §2–3 |
| `roundsToWin` / `roundTimeSec` | 2 / 99 | CONCEPT §3 |
| `koHitstopMs` | 320 | CONCEPT §4 |
| `damageGhostDelayMs` | 300 | CONCEPT §2 |
| meter: penyerang kena / block | 100% / 50% dari `meterGain` | **asumsi tuning** |
| meter: korban kena / block | 50% / 50% dari `meterGain` penyerang | **asumsi tuning** |
| `cornerPushback` / `cornerMargin` | lawan ≤ 20 px dari dinding saat kena/block → 60% knockback.x dialihkan ke penyerang (`pushVx`) | **asumsi tuning** |
| `cancelRoutes` | cancel on contact (hit/block): light → heavy/special, heavy → special | **asumsi tuning** (Wave 2), lihat §10 |
| `groundFriction` | knockback & dorongan di darat × 0.88 per frame | **asumsi tuning** (Wave 2) |
| `blockPushRatio` / `blockHitstopRatio` | dorongan block 60% knockback.x; hit-stop block 60% | **asumsi tuning** (Wave 2) |
| `threatRange` | 380 px: menahan mundur saat lawan startup/active atau proyektil mendekat = block stance | **asumsi tuning** (Wave 2) |
| `koLaunch` | pukulan K.O. melempar minimal (300, −380) px/s | **asumsi tuning** (Wave 2) |
| `meterCarryOver` | meter dibawa ke babak berikutnya | **asumsi tuning** (Wave 2) |
| `maxRounds` | 5; double K.O. = babak seri; setelah babak ke-5 tanpa juara = match seri | **asumsi tuning** (Wave 2) |
| time over | persentase HP lebih tinggi menang; sama = seri | R2.13 |

### 3.4 `InputSnapshot` (`input.js`)

`{ left, right, up, down, light, heavy, special }` (boolean, "sedang ditahan").
`PlayerInput.update(snapshot, frame)` menghitung edge (`pressed`) dan menyimpan frame terakhir
tiap tombol ditekan. API:

- `held(btn)`, `pressed(btn)` (edge frame ini), `buffered(btn)` (ditekan ≤ 8 frame lalu, belum dikonsumsi),
  `consume(btn)`, `bufferedAttack()` (prioritas special > heavy > light).
- `axisX()` ∈ {−1, 0, 1} (kedua arah = 0), `isHoldingBack(facing)`.
- `KeyboardSource` memetakan `KeyboardEvent.code` → snapshot per pemain, `attach(target)` / `detach()`,
  abaikan `repeat`, `preventDefault` untuk tombol game, lepas semua tombol saat `blur`.
  Tombol sistem (`M`, `R`, `Enter`, `Space`, `Escape`, `ArrowUp/Down` di menu) dilaporkan lewat `systemPressed()`.

### 3.5 `FighterState` (`fighters.js`, Wave 2)

```js
{
  id, def, x, y, vx, vy, facing, onGround,
  hp, ghostHp, ghostDelayMs, meter,
  state: 'idle'|'walk'|'crouch'|'block'|'jump'|'land'|'attack'|'hitstun'|'blockstun'|'ko'|'win',
  pushVx, guard, crouching, prejump, airAttackUsed, spawned, stateFrame, walkPhase, koDir,
  move: MoveDef | null, moveFrame, hasHit,
  stunFrames, comboCount, comboDamage,
  flashMs, squash: { sx, sy }, cempuritTilt,
}
```

### 3.6 `GameState` (`engine.js`, Wave 3)

```js
{
  screen: 'title' | 'intro' | 'fight' | 'roundEnd' | 'matchEnd',
  mode: '2p' | '1p', menuIndex,
  round, wins: [0, 0], timerFrames,
  fighters: [FighterState, FighterState], projectiles: [], waves: [],
  hitstopMs, slowmo: { scale, remainingMs },
  camera: { trauma, zoom, focusX, focusY, shakeX, shakeY },
  banner: { text, ageMs } | null,
  events: [], frame, seed,
}
```

## 4. Modul & API publik

| Modul | Wave | Export utama |
|---|---|---|
| `palette.js` | 1 | `PALETTE`, `PALETTE_TOKENS`, `hexToRgb(hex)`, `withAlpha(token, a)`, `cssVarName(token)`, `FIGHTER_COLORS` |
| `moves.js` | 1 | `FIGHTERS`, `COMBAT_RULES`, `STAGE`, `getFighter(id)`, `getMove(fid, slot)`, `resolveAttack(fid, button, {airborne, meter})`, `totalFrames(move)`, `phaseAt(move, frame)`, `toWorldRect(rect, x, y, facing)`, `rectsOverlap(a, b)` |
| `input.js` | 1 | `KEYMAPS`, `SYSTEM_KEYS`, `BUTTONS`, `emptySnapshot()`, `PlayerInput`, `KeyboardSource` |
| `textures.js` | 1 | `TEXTURE_NAMES`, `initTextures({ createCanvas, seed })`, `getTexture(name)`, `getPattern(ctx, name)`, `mulberry32(seed)` |
| `audio.js` | 1 | `SLENDRO_HZ`, `createAudio()` → `{ unlock, isMuted, setMuted, toggleMute, play(name, opts) }`, `jitter(rng, pct)` |
| `fighters.js` | 2 | `createFighter(id, {x, facing})`, `resetFighter`, `stepFighter(f, input, opp, {threatened, events, control})`, `hurtboxOf`, `pushboxOf`, `attackBoxOf`, `isGuarding`, `enterHitstun/Blockstun/Ko/Win` |
| `combat.js` | 2 | `createMatch()`, `startRound(m)`, `stepCombat(m, [snapP1, snapP2])` (satu tick penuh; memiliki `PlayerInput` kedua pemain dan membekukan hit-stop), `resolveHits`, `resolvePush`, `checkRoundEnd`, `timerSeconds`, `isThreatened` |
| `ai.js` | 2 | `createDalang({seed, level})` → `{ think(match, side) → InputSnapshot, reset() }` |
| `stageRenderer.js` | 2 | `drawBackground(ctx)` (layer 1), `drawKelir(ctx, t)` (2), `drawProps(ctx, t)` (4), `drawGebog(ctx)` (7), `drawLamp`, `blencongPos(t)` |
| `puppetRenderer.js` | 2 | `PUPPET_PARTS` (11), `poseFor(f, t)`, `drawPuppet(ctx, f, {t, scale})`, `drawPuppetShadows(ctx, fighters, {t, lampX})` (layer 3), `drawPuppetHead`, `frontHandWorld`, `Pen`, `setLayerFactory` |
| `vfx.js` | 2 | `createVfx({seed})` → `{ spawnHit, spawnBlock, spawnKo, spawnDust, update, draw }`, `drawAttackSmear`, `drawProjectile`, `drawWave`, `drawMeterAura` |
| `hud.js` | 2 | `drawHud(ctx, match, {t, combo})`, `drawBanner(ctx, {text, sub, ageMs})`, `drawTitleScreen(ctx, {menuIndex, t})`, `drawNameplates`, `FONT_STACK` |
| `engine.js` | 3 | `createGame({seed})`, `startMatch(game, mode)`, `update(game, dt, {snapshots, system})` (alur layar title → intro → fight → roundEnd → matchEnd, slow-mo, kamera, banner, badge combo, Dalang di mode 1P; event untuk audio/VFX di `game.out`), `advance`, `createLoop({ now, raf, update, render })`, `JUICE`, `FLOW` |
| `main.js` | 3 | bootstrap DOM: canvas, font load + timeout, textures, audio unlock di gesture pertama, keyboard, loop, event → audio/VFX, render dengan kamera; `?shot=1..4`, `?debug=1` (`window.KELIR_DEBUG`) |
| `screenshotStage.js` | 3 | `stageShot(n)` → `{ game, vfx }` beku deterministik (engine + simulasi asli + input skrip), `SHOT_NAMES` |

`FLOW` (ms waktu nyata, **asumsi tuning**): intro `BABAK n` 900, banner `TARUNG!` 700, jeda setelah K.O. 2900,
setelah waktu habis/seri 2200, badge combo bertahan 1300. Slow-mo K.O. dimulai setelah hit-stop K.O. 320 ms selesai.
`R` hanya me-rematch di layar akhir match (bukan saat bertarung: R bersebelahan dengan F/G); `Esc` kembali ke menu.
Mode 1P: pemain boleh memakai kedua set tombol; P2 = Dalang AI.

## 5. Urutan layer render

1. **Background**: `NIGHT_DEEP` + vignette, rangka pendopo `NIGHT_MID`.
2. **Blencong glow**: radial `BLENCONG_GOLD` → `KELIR_BRIGHT` → `KELIR_WARM` di atas layar kelir bertekstur tenun.
3. **Kelir cast shadow**: bayangan boneka di layar, offset menjauh dari posisi blencong.
4. **Stage props**: siluet gamelan & gong kiri-kanan, blencong (lampu + api).
5. **Fighters + cempurit**: boneka 11 komponen, outline `INK_OUTLINE`, hit flash.
6. **VFX sparks**: partikel, hit-spark kelopak/cakra, proyektil, gelombang.
7. **Gebog foreground**: batang pisang bertekstur menutupi pangkal cempurit.
8. **Batik HUD**: health bar, ghost, portrait, timer gunungan, pips, sakti meter, combo badge.
9. **Round banners**: `BABAK n`, `TARUNG!`, `K.O.!`, `WAKTU HABIS!`, `<NAMA> MENANG!`.

Kamera (shake + zoom KO) diterapkan ke layer 1–7; HUD dan banner tidak ikut bergoyang.

## 6. Loop & juice (Wave 3)

- `createLoop`: accumulator, `STEP = 1/60`, clamp 0.1 s; `now`/`raf` disuntik (engine tanpa DOM).
- Hit-stop: dibekukan di `combat.stepCombat` (Wave 2) selama `hitstopMs > 0`: fighter, proyektil, timer
  berhenti; press tombol tetap tercatat tanpa menua (`PlayerInput.update(s, {advance:false})`), jadi cancel
  bisa di-buffer saat freeze. Engine tetap meng-update VFX & banner.
- Slow-mo KO: `scale = 0.35` selama 1100 ms, kamera zoom 1.08× ke titik benturan.
- `JUICE`: trauma Light 0.25 / Heavy 0.55 / Special 0.75 / KO 1.0, decay linear 1.6/s,
  `maxOffset` 14 px, offset = trauma² × maxOffset × noise sinus deterministik; hit flash 75 ms.

## 7. Tekstur (Wave 1)

Semua dibuat sekali, deterministik dengan `mulberry32(seed)`; hanya stroke/fill token palet + `withAlpha`.

| Nama | Ukuran | Isi |
|---|---|---|
| `woodArjuna` | 128² | `ARJUNA_WOOD` + serat bergelombang `RAHWANA_WOOD`/`HIT_FLASH` alpha rendah |
| `woodRahwana` | 128² | `RAHWANA_WOOD` + serat `INK_OUTLINE`/`BLENCONG_BARA` alpha rendah |
| `kelirCloth` | 256² | overlay **transparan**: benang tenun `KELIR_WARM` alpha rendah, ditumpuk di atas gradient cahaya blencong |
| `batikKawung` | 32² | 4 elips kawung `BLENCONG_GOLD` di atas `NIGHT_MID`, titik pusat `INK_OUTLINE` |
| `batikParang` | 32² | rantai bilah S emas di sepanjang diagonal + mlinjon `BLENCONG_BARA` di atas `NIGHT_DEEP` |
| `gebogBark` | 128 × 64 | serat vertikal `GEBOG_MID` + `GEBOG_LIGHT`/`GEBOG_DARK` |

`getPattern(ctx, name)` meng-cache `CanvasPattern` per context.

## 8. Audio (Wave 1)

- `AudioContext` lazy di `unlock()` (dipanggil dari gesture pertama). Graph: voice → `master` gain → `DynamicsCompressor` → destination.
- Noise buffer putih 1 s dibuat sekali.
- `play(name)`: `woodClack`, `kendangThump`, `saron` (`{ note: 0..5 }`), `gong`, `uiSelect` (saron note 3), `roundStart` (saron 0→2→4).
- Pitch random ±8% (`jitter`). Muted = `master.gain = 0` dan `play()` no-op.
- Gong v1: sinus 65 Hz + partial 2.76× (−12 dB) + wobble amplitudo lambat 3 Hz, decay eksponensial 2.4 s. Tanpa FM.

## 9. Font

`@font-face { font-family: 'Chakra Petch'; src: url('../assets/fonts/ChakraPetch-Bold.woff2') format('woff2'); font-weight: 700; font-display: swap; }`.
Stack: `'Chakra Petch', 'Bahnschrift', 'DIN Condensed', 'Arial Narrow', 'Roboto Condensed', sans-serif`
(ditulis sekali sebagai `FONT_STACK` di modul render). Selama file font belum ada, browser mencatat
404 lokal untuk path itu (bukan request ke luar) dan memakai fallback.

## 10. Keputusan desain

| Keputusan | Alasan |
|---|---|
| Token ke-6 dinamai `BLENCONG_BARA` (hex `#E87A24` tetap) | Nama asli memuat kata terlarang; hex terkunci tidak berubah. |
| CSS memakai cermin `:root` hex, bukan variable yang di-set JS | CSS tidak bisa import JS; cermin dicek test + hook, tidak ada flash warna sebelum JS jalan. |
| Satu file test `tests/combat.test.mjs` untuk semua modul pure | Struktur repo §5 hanya punya satu file test. Diisi per wave dengan blok `describe`. |
| **Tidak** memakai ZzFX di v1 | CONCEPT §4 mensyaratkan SFX gamelan sintesis di `audio.js`; ZzFX menambah file vendor di luar struktur §5 dan karakter bunyinya chiptune retro, bukan kayu/kendang. Bisa ditinjau ulang kalau dikoo minta. |
| Cancel on contact (`cancelRoutes`) | Dengan frame data CONCEPT, Light hanya +1/+2 on hit, jadi tanpa cancel tidak ada combo sah dan combo scaling + badge `3 HIT!` tidak pernah muncul. Route Arjuna 3 hit: lompat Tendang Selendang → Sabet Tuding → cancel Tusuk Keris. Data saja; kosongkan objeknya untuk mematikan. **Perlu konfirmasi dikoo.** |
| Proximity guard | Menahan mundur selalu = guard; kalau lawan sedang startup/active dalam 380 px (atau proyektil mendekat) fighter berhenti dalam pose block, kalau tidak ia jalan mundur. Membuat block terlihat jelas di screenshot. |
| Jongkok = boneka diturunkan ke gebog | Cara dalang menurunkan wayang; hurtbox crouch dari CONCEPT membuat Pukul Tangan/Sabet Tuding lewat di atas kepala, Panah Bayu bisa dihindari Rahwana dengan jongkok. |
| `wave1Preview.js` sementara | Checkpoint visual setelah Wave 1 (keputusan dikoo, opsi a). Dihapus di Wave 3. |
| Repo referensi tambahan (Jimmyu2foru18/2D-Fighting-Game, CodeWritingCow, vukyn/8bit-fight, Hackthings) | Dipelajari polanya saja (FSM, hitbox, loop 2P) saat Wave 2; tidak ada kode/aset yang disalin. |

## 11. Strategi test

`node --test tests/combat.test.mjs`, satu file, dikelompokkan per modul:

- **palette**: 20 token, hex persis tabel, unik, `withAlpha` benar, cermin `:root` di `style.css` sama persis.
- **moves**: frame data persis tabel §3.2, stat fighter, special butuh meter ≥ 50, air move hanya saat airborne, `toWorldRect` flip, `phaseAt`.
- **input**: edge press, buffer 8 frame (frame ke-9 kedaluwarsa), `consume`, kedua arah = netral, hold-back per facing, keymap tidak bentrok, `blur` melepas tombol.
- **textures/audio**: import tanpa DOM, PRNG deterministik, frekuensi slendro, jitter dalam ±8%.
- Wave 2+: FSM, hit/block/chip, combo scaling, pushbox, KO, time over, Best-of-3, determinisme `?shot=`.
