# Konsep Lengkap & Blueprint Build: KELIR — Wayang Golek Duel

Blueprint siap eksekusi untuk kompetisi **"Make the best two-player fighting game"** (`best-two-player-fighting-game-20261129-1200`, deadline **30 Nov 2026 19:00 WIB**), dirancang khusus untuk workflow **Kiro IDE** ([Kiro Specs](https://kiro.dev/docs/specs/), [Steering](https://kiro.dev/docs/steering/)) dan **Kiro Crew** ([Kiro Crew Workflows](https://kiro.dev/docs/crew/features/workflows/)) menggunakan model **Opus 5.5**.

> **Revisi Sam — 29 Nov 21:57 WIB (setelah review):** scope dipangkas buat v1 supaya kekejar deadline + muat di RAM x280 (~0,5 GB free).
> 1. **v1 = 1 stage** (Pendopo Blencong). Stage 2 Alun-Alun jadi iterasi v2, bukan blocker submit.
> 2. **Maks 2 agent Crew barengan** (default: wave sekuensial di IDE). 4 paralel tidak muat di RAM.
> 3. **Crew approval_mode = trust** (diaktifkan 29 Nov atas perintah dikoo) — agent jalan tanpa tap approval, jadi slot 03:00–08:00 bisa jalan 1 agent.
> 4. **Checkpoint visual wajib setelah Wave 2:** render 1 frame statis boneka, dikoo cek pakai mata sendiri sebelum integrasi — QC lolos bukan approval.
> 5. Font Cinzel dicoret (gaya Romawi, tidak nyambung wayang).
>
> **V1 CUT LIST (dipotong kalau waktu mepet, tanpa diskusi):** Stage 2; perubahan ekspresi portrait chip; sintesis Gong Ageng FM kompleks → gong sederhana; screenshot #4 pakai varian Stage 1. Yang **TIDAK boleh dipotong:** 2 fighter + kontrol 2P, frame data + rounds, HUD batik, juice dasar (hit-stop/shake/KO slow-mo), 4 screenshot asli, 0 network request.

---

## 1. Identitas Game & Strategi Menang

### Konsep Inti
- **Judul Utama**: **KELIR** *(subjudul: Wayang Golek Duel)*
- **Elevator Pitch**: Game fighting 1v1 lokal yang mempertemukan dua boneka wayang golek kayu Sunda di panggung kelir berlampu blencong. Setiap karakter digerakkan lengkap dengan gagang kayu (*cempurit* di badan dan dua *tuding* di tangan) yang ikut melengkung saat menyerang, menangkis, dan terpental.
- **Target Kemenangan**: Masuk **top ~1,4%** dari 3.652+ submission di sistem penilaian berpasangan (*pairwise*) berbasis AI yang menilai **screenshot + outline source code**.

### Kenapa Konsep Ini Mengalahkan Klise AI
| Faktor Penilaian | Pola Klise AI (Kalah di Pairwise) | Strategi **KELIR: Wayang Golek Duel** |
|---|---|---|
| Nama & Tema | "Ember Clash", "Neon Duel", rooftop cyberpunk | Folklore Wayang Golek Sunda (public domain, 100% orisinal) |
| Palet Warna | Gradient ungu-biru gelap + efek neon generik | Palet terkunci 20 warna: malam indigo + emas blencong + teal vs marun |
| Keterbacaan Thumbnail | Siluet menyatu dengan background ramai | Layar kelir krem hangat di belakang menciptakan kontras siluet ekstrem |
| Identitas Gerakan | Stickman/kotak polos atau sprite CC0 pasaran | Artikulasi boneka kayu + tongkat *tuding* yang jelas terlihat di pose diam |
| HUD & Tipografi | Font sistem default + kotak hijau/merah polos | Frame batik parang/kawung, damage ghost merah, timer badge gunungan |

---

## 2. Art Direction, Palet Terkunci & Sistem Visual

### Keputusan Renderer: Canvas 2D Prosedural Bertekstur Kayu (`960×540`)
Alih-alih memakai sprite CC0 pasaran atau menggabungkan aset gambar dengan gaya berbeda ([AI Art Without the Slop](https://www.aigamebootcamp.com/guides/ai-art-without-the-slop)), seluruh visual dirender secara prosedural di Canvas 2D pada resolusi internal tetap **`960×540`** (aspek 16:9, diskalakan responsif ke viewport desktop Chrome):
- **Tekstur Pre-baked ke Offscreen Canvas**: Saat inisialisasi (`initTextures()`), generate pola serat kayu halus, motif kain batik kawung/parang, dan tekstur tenunan layar kelir sekali saja agar runtime tetap terkunci di 60 FPS.
- **Artikulasi Hierarkis Boneka Golek**: Setiap fighter digambar dari 11 komponen ber-pivot: *cempurit* (tongkat bawah menancap di batang pisang), pinggul/kain dodot, torso, bahu, lengan atas, lengan bawah, tangan + *tuding* (tongkat kayu penggerak lengan), leher, kepala kayu berukir, dan mahkota/sumping.
- **Outline Tegas & Bayangan Kelir**: Setiap bagian tubuh memakai outline tinta gelap `#110D16` (2–3 px) + *cast shadow* lembut di layar kelir belakang yang bereaksi terhadap posisi lampu blencong.

### Palet Warna Terkunci (20 Warna Hex)
Semua modul visual wajib mengambil warna dari satu file konstanta `game/js/palette.js`—dilarang keras menulis hex acak di luar tabel ini.

| Grup | Token | Hex | Fungsi Visual |
|---|---|---|---|
| Stage Malam | `NIGHT_DEEP` | `#0E1226` | Latar belakang luar kelir & vignette |
| Stage Malam | `NIGHT_MID` | `#181F3D` | Siluet gamelan, penabuh, dan rangka panggung |
| Kelir & Blencong | `KELIR_BRIGHT` | `#F4E4C1` | Pusat cahaya layar kelir |
| Kelir & Blencong | `KELIR_WARM` | `#DFC28D` | Tepian layar kelir |
| Kelir & Blencong | `BLENCONG_GOLD` | `#FFB84D` | Inti cahaya lentera minyak & highlight emas |
| Kelir & Blencong | `BLENCONG_EMBER` | `#E87A24` | Halo api blencong & bara obor |
| Batang Pisang | `GEBOG_DARK` | `#1B2619` | Bayangan bawah batang pisang (ground line) |
| Batang Pisang | `GEBOG_MID` | `#2E4029` | Badan batang pisang tempat *cempurit* meluncur |
| Batang Pisang | `GEBOG_LIGHT` | `#4A6340` | Highlight atas batang pisang (garis pijak jelas) |
| P1 (Arjuna) | `ARJUNA_TEAL` | `#138A8A` | Selendang & aksen baju utama P1 |
| P1 (Arjuna) | `ARJUNA_CYAN` | `#2DC4B6` | Highlight teal & VFX jurus angin |
| P1 (Arjuna) | `ARJUNA_GOLD` | `#F5C542` | Mahkota gelung, kalung, & ornamen emas |
| P1 (Arjuna) | `ARJUNA_WOOD` | `#DDB082` | Warna kayu wajah & lengan Arjuna |
| P2 (Rahwana) | `RAHWANA_MAROON` | `#9E1F28` | Badan/rompi & kain utama P2 |
| P2 (Rahwana) | `RAHWANA_CRIMSON` | `#E63946` | Highlight merah & VFX jurus bara |
| P2 (Rahwana) | `RAHWANA_CHARCOAL` | `#1C151E` | Rambut, kumis, & jubah gelap P2 |
| P2 (Rahwana) | `RAHWANA_WOOD` | `#9E553A` | Warna kayu gelap kemerahan wajah Rahwana |
| VFX & HUD | `INK_OUTLINE` | `#110D16` | Outline karakter, teks HUD, & border |
| VFX & HUD | `HIT_FLASH` | `#FFFDF5` | Flash putih saat terkena pukulan & teks utama |
| VFX & HUD | `DAMAGE_GHOST` | `#F4A261` | Bar pengurangan HP tertunda (trailing bar) |

### Desain 2 Stage (Untuk Variasi Gameplay & Screenshot #4)
1. **Pendopo Blencong (Stage 1 — Default)**: Layar kelir membentang lebar di tengah, lampu blencong menggantung di atas-tengah dengan ayunan pelan (menggeser *radial glow* secara halus), siluet gamelan & gong di sisi kiri-kanan, batang pisang (*gebog*) kokoh di dasar layar sebagai garis tanah.
2. **Alun-Alun Tengah Malam (Stage 2 — v2, iterasi, BUKAN blocker submit v1)**: Latar malam lebih terbuka dengan dua obor bambu menyala di tepi panggung, siluet **Gunungan (Kayon)** raksasa berpendar emas samar di tengah belakang, dan partikel bara/kunang-kunang yang naik perlahan.

### Tipografi & HUD (15% Area Atas Layar)
- **Font Lokal (Wajib Zero Network Request)**: Bundle 1 display font berlisensi OFL (`.woff2`) langsung di `game/assets/fonts/` — pakai *Chakra Petch Bold* untuk judul/banner + angka timer/combo. Cinzel dicoret (gaya Romawi, tidak nyambung wayang); karakter judul datang dari outline emas + bingkai batik, bukan dari bentuk font. Fallback serif/sans lokal. Dilarang memakai `<link>` Google Fonts.
- **Komponen HUD**:
  - **Health Bar Miring**: Bingkai emas berpola batik, bar HP terisi warna khas fighter (Teal untuk Arjuna, Crimson untuk Rahwana) dengan lapisan *damage ghost* yang menyusut dengan delay 300 ms.
  - **Portrait Chip**: Wajah kayu mini masing-masing fighter di sudut kiri & kanan atas (ekspresi berubah sebentar saat terkena hit).
  - **Timer & Gunungan Badge**: Angka `99` di dalam bingkai siluet gunungan di tengah atas.
  - **Round Pips**: 2 ikon bunga/gunungan kecil di bawah tiap health bar (menyala emas saat menang 1 babak).
  - **Sakti Meter (Special Bar)**: Bar tipis di bawah HP yang terisi saat menyerang, menangkis, atau terkena hit (penuh 100% = menyala emas untuk jurus Special).
  - **Banner Ronde & K.O.**: Teks besar ber-outline tebal (`BABAK 1`, `TARUNG!`, `K.O.!`, `ARJUNA MENANG!`) dengan animasi *scale slam*.

---

## 3. Roster, Moveset Data-Driven & Mekanik Pertarungan

Arsitektur combat mengadopsi pendekatan **data-driven frame table** ([amigo-engine fighting spec](https://github.com/amigo-labs/amigo-engine/blob/HEAD/docs/specs/gametypes/fighting.md)) dan struktur modular ([ioNihal/Game2D](https://github.com/ioNihal/Game2D)) agar Opus 5.5 bisa men-tuning balance cukup lewat angka di `game/js/moves.js`.

### 2 Fighter Asimetris
| Atribut | P1: **Raden Arjuna** (Satria Angin) | P2: **Prabu Rahwana** (Raksasa Bara) |
|---|---|---|
| Gaya Main | Rushdown / Precision Poke | Heavy Bruiser / Power Control |
| Siluet Khas | Ramping, gelung melengkung, selendang teal | Lebar, mahkota bertanduk, bahu besar, jubah gelap |
| HP Maks | `100` | `115` |
| Kecepatan Jalan | `290 px/s` | `215 px/s` |
| Lompatan | Tinggi & lincah (`vy = -640`) | Berat & pendek (`vy = -560`) |
| Jarak Dasar | Cepat, *tuding* panjang untuk poke | Lambat, hitbox lebar & knockback masif |

### Tabel Frame Data (Fixed 60 Hz)
| Fighter | Move | Input | Startup (f) | Active (f) | Recovery (f) | Damage | Hitstun (f) | Blockstun (f) | Knockback (x, y) | Hit-Stop (ms) | Meter |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Arjuna | Sabet Tuding (Light) | `F` | 5 | 4 | 9 | 7 | 14 | 8 | `(160, 0)` | 50 | +8 |
| Arjuna | Tusuk Keris (Heavy) | `G` | 10 | 5 | 16 | 14 | 22 | 13 | `(320, -140)` | 90 | +14 |
| Arjuna | Tendang Selendang (Air) | `W + F/G` | 6 | 8 | 10 | 10 | 18 | 10 | `(220, 80)` | 70 | +10 |
| Arjuna | Panah Bayu (Special) | `H` (50% Meter) | 12 | 35 (proj) | 18 | 18 | 26 | 14 | `(380, -180)` | 110 | -50 |
| Rahwana | Pukul Tangan (Light) | `J` | 7 | 5 | 11 | 9 | 16 | 10 | `(200, 0)` | 60 | +8 |
| Rahwana | Hantam Gada (Heavy) | `K` | 14 | 6 | 20 | 19 | 26 | 16 | `(420, -200)` | 105 | +16 |
| Rahwana | Timpa Raksasa (Air) | `↑ + J/K` | 8 | 9 | 12 | 13 | 20 | 12 | `(260, 120)` | 80 | +10 |
| Rahwana | Amuk Dasamuka (Special) | `L` (50% Meter) | 15 | 10 (wave) | 24 | 24 | 30 | 18 | `(480, -260)` | 130 | -50 |

### Aturan Pertarungan Inti
- **Kontrol 2P Lokal**:
  - **P1 (Arjuna)**: `A / D` gerak, `W` lompat, `S` jongkok, tahan arah mundur = **Block** (mengurangi damage ke 20% chip damage + percikan kayu), `F` Light, `G` Heavy, `H` Special.
  - **P2 (Rahwana)**: `← / →` gerak, `↑` lompat, `↓` jongkok, tahan arah mundur = **Block**, `J` Light, `K` Heavy, `L` Special.
- **Mode Permainan**: `2P VERSUS` (default di title screen), `1P VS DALANG AI` (AI berbasis jarak & reaksi untuk main solo/testing), plus tombol `M` mute audio dan `R` rematch cepat.
- **Mekanik Wajib Fighting Game**:
  - **Input Buffer 8 frame**: Input serangan yang ditekan sedikit sebelum recovery selesai tetap keluar mulus.
  - **Combo Scaling**: Hit ke-1 = 100%, ke-2 = 85%, ke-3 = 70%, ke-4+ = 50% (mencegah infinite).
  - **Pushbox & Corner Pushback**: Dua fighter tidak saling tumpang tindih; jika lawan mentok di ujung panggung, penyerang terdorong sedikit ke belakang.
  - **Format Ronde**: Best of 3 (First to 2 kemenangan), batas waktu 99 detik per babak (HP terbanyak menang saat *TIME OVER*).

---

## 4. Game Feel ("Juice") & Audio Sintetis Gamelan

Mengacu checklist game feel Vlambeer ([Makone Juicing](https://github.com/wormholeportal/makone/blob/HEAD/skills/game/feel/juicing.md), [Vibe-Game Taste](https://github.com/ivala2081/vibe-game/blob/HEAD/taste/vlambeer-juice.md)):

### Checklist Juice Wajib
1. **Hit-Stop (Freeze Frame)**: Freeze simulasi combat 50–130 ms saat hit mendarat (320 ms pada pukulan K.O.), sementara partikel spark tetap berkilau.
2. **Trauma-Based Screen Shake**: `trauma` bertambah sesuai kekuatan hit (Light `+0.25`, Heavy `+0.55`, Special `+0.75`, KO `+1.0`), meluruh linear, dan offset kamera memakai `trauma² × maxOffset` berbasis fungsi sinus/noise deterministik.
3. **Hit Flash**: Target berkedip warna `HIT_FLASH` (`#FFFDF5`) selama 75 ms saat kena pukulan.
4. **Pooled Particles & Hit-Spark Wayang**: Object pool 120 partikel. Tiap hit memunculkan 15–30 partikel (serpihan kayu, percikan emas/bara) + **hit-spark geometris menyerupai kelopak bunga/cakra wayang** tepat di titik kontak hitbox/hurtbox.
5. **Squash, Stretch & Dinamika Cempurit**: Boneka sedikit memanjang ke arah serangan di frame *active*, memipih saat mendarat, dan gagang *cempurit* miring ekstrem saat kena *knockback*.
6. **K.O. Slow-Mo**: Pada pukulan terakhir, waktu melambat menjadi `0.35×` selama 1,1 detik, kamera sedikit zoom-in (`1.08×`) ke titik benturan, diikuti burst partikel besar dan banner `K.O.!`.

### Web Audio API Synthesizer (100% Prosedural, Nol Aset Eksternal)
Semua suara dibangun di `game/js/audio.js` tanpa mengunduh file audio:
- **Wood Clack (Block / Light Hit)**: Filtered white noise burst (bandpass 900–1400 Hz, decay 45 ms) + triangle click pendek, variasi pitch acak $\pm 8\%$.
- **Kendang Thump (Heavy Hit / Slam)**: Sine oscillator dengan *pitch drop* cepat `180 Hz → 55 Hz` dalam 120 ms + lapisan noise transient.
- **Saron / Bonang Slendro (UI & Round Start)**: Nada pentatonis Slendro (`261.6, 293.7, 349.2, 392.0, 440.0, 523.3 Hz`) dengan harmonik metalik pendek saat pilih menu, `BABAK 1`, dan combo counter.
- **Gong Ageng (K.O.)**: FM synthesis inharmonik frekuensi rendah (`65 Hz` + modulator `92 Hz`) dengan *amplitude wobble* lambat dan decay 2,4 detik.

---

## 5. Arsitektur Teknis & Struktur Repositori Bounty

### Stack & Aturan Keras Bounty
- **Runtime**: Vanilla JS (ES Modules) + HTML5 Canvas 2D, **zero build step**, **zero framework**, **zero network requests** di desktop Chrome.
- **Loop**: Fixed timestep **60 Hz** (`STEP = 1 / 60`, accumulator clamp `0.1s`) agar physics, frame data, dan replay screenshot deterministik.
- **Lisensi & Deliverables**: Repo GitHub publik berlisensi **MIT**, menyertakan `main.ts` (Node 22), `vendor/makefun-game.ts` (salinan utuh dari kit bounty), folder `game/`, 4 screenshot asli di `screenshots/`, dan transkrip agent.

### Struktur Direktori
```text
kelir-wayang-golek-duel/
├── LICENSE                      # MIT License
├── README.md                    # Cara main, kontrol, arsitektur
├── main.ts                      # Entry point Node 22 dari kit bounty
├── vendor/
│   └── makefun-game.ts          # Disalin utuh tanpa modifikasi dari kit
├── screenshots/
│   ├── 01-title-select.png      # Title & fighter preview
│   ├── 02-midfight-clash.png    # Impact hit-spark + damage ghost + combo
│   ├── 03-ko-dramatic.png       # K.O. slow-mo + banner + particle burst
│   └── 04-stage1-special.png    # Stage 1 + Special Amuk Dasamuka (v1; varian Stage 2 hanya kalau Stage 2 jadi)
├── game/
│   ├── index.html               # Entry statis, 0 external URL
│   ├── css/
│   │   └── style.css            # Layout penuh, @font-face lokal
│   ├── assets/
│   │   └── fonts/               # 1 file .woff2 OFL lokal
│   └── js/
│       ├── main.js              # Bootstrap, state screen, query param ?shot=
│       ├── palette.js           # 20 warna terkunci (single source of truth)
│       ├── engine.js            # Fixed 60Hz loop, hit-stop, slow-mo, camera
│       ├── input.js             # Keyboard 2P + 8-frame input buffer
│       ├── moves.js             # Data-driven frame table Arjuna & Rahwana
│       ├── fighters.js          # Fighter FSM (idle/walk/jump/block/attack/hit/ko)
│       ├── combat.js            # Hitbox/hurtbox, pushbox, combo scaling, rounds
│       ├── ai.js                # Dalang AI untuk mode 1P
│       ├── textures.js          # Offscreen canvas wood grain, batik, kelir
│       ├── stageRenderer.js     # Stage 1 Pendopo Blencong & Stage 2 Alun-Alun
│       ├── puppetRenderer.js    # Artikulasi boneka golek + cempurit/tuding
│       ├── vfx.js               # Pooled particles, hit-sparks, shockwave
│       ├── hud.js               # Batik HUD, damage ghost, gunungan timer, banners
│       ├── audio.js             # Web Audio gamelan/kendang/gong synth
│       └── screenshotStage.js   # Deterministic scene staging untuk 4 screenshot
├── tests/
│   └── combat.test.mjs          # Unit test Node 22 (frame data, hitbox, KO)
└── .kiro/                       # Konfigurasi Kiro IDE & Kiro Crew
    ├── steering/
    │   ├── product.md
    │   ├── tech.md
    │   ├── structure.md
    │   └── art-guardrails.md
    ├── hooks/
    │   └── bounty-guardrail.json
    └── specs/
        └── wayang-golek-duel/
            ├── requirements.md
            ├── design.md
            └── tasks.md
```

---

## 6. Blueprint Eksekusi: Kiro IDE + Kiro Crew (Opus 5.5)

Karena Kiro IDE dan Kiro Crew berbagi folder `.kiro/` yang sama ([Kiro Steering](https://kiro.dev/docs/steering/), [Kiro Agents](https://kiro.dev/agents/)), kunci kecepatan build adalah **mengunci semua aturan visual & bounty di `.kiro/steering/` + `.kiro/hooks/` terlebih dahulu**, baru membiarkan Kiro Specs dan Kiro Crew mengeksekusi secara paralel.

### A. Setup `.kiro/steering/` (Wajib Dibuat Pertama)
Buat 4 file steering dengan inclusion `always` (atau `fileMatch` untuk `game/**`):

1. **`.kiro/steering/product.md`**:
   - Kunci judul **KELIR — Wayang Golek Duel**, tema Wayang Golek Sunda, 2 fighter (**Raden Arjuna** vs **Prabu Rahwana**), 2 stage (**Pendopo Blencong** & **Alun-Alun Tengah Malam**).
   - Jelaskan kriteria juri AI: thumbnail readability, siluet tajam, HUD berkarakter, zero AI-slop.
2. **`.kiro/steering/tech.md`**:
   - Stack: Vanilla JS ES Modules + Canvas 2D (`960×540`), fixed 60 Hz timestep, Web Audio synth, Node 22 untuk `main.ts` dan `node --test`.
   - **Hard Constraint**: Nol network request di `game/` (dilarang CDN, Google Fonts, external image/audio). Dilarang menambah bundler/framework (React/Phaser/Vite).
3. **`.kiro/steering/structure.md`**:
   - Kunci kontrak antar modul (`palette.js` → semua renderer; `moves.js` → `fighters.js` & `combat.js`; `engine.js` tidak boleh memanggil DOM langsung).
   - Pisahkan simulasi (`engine/combat/fighters/moves`) dari presentasi (`renderer/hud/vfx/audio`) agar unit test berjalan di Node 22 tanpa browser.
4. **`.kiro/steering/art-guardrails.md`**:
   - Tempelkan tabel **20 warna hex terkunci** di atas.
   - Larang keras: gradient ungu-biru generik, glow neon cyberpunk, emoji di HUD/canvas, kata "Ember" atau "Neon", font sistem polos.

### B. Setup `.kiro/hooks/bounty-guardrail.json`
Tambahkan hook `Stop` di Kiro yang menjalankan pemeriksaan cepat via shell saat agent selesai menulis file di `game/` (JANGAN PostFileSave tiap save — berisik + berat di RAM 8 GB):
- Cek regex: tidak ada `http://`, `https://`, `fonts.googleapis`, atau `cdn.` di dalam `game/`.
- Cek regex: tidak ada kata terlarang (`Ember`, `Neon`) di UI/judul.
- Jalankan `node --test tests/combat.test.mjs` agar perubahan combat langsung tervalidasi.

### C. Spec-Driven Development di Kiro IDE (`.kiro/specs/wayang-golek-duel/`)
Buka Kiro IDE → pilih **Specs → Feature (Design-First atau Requirements-First)** dengan model **Opus 5.5**:
- **`requirements.md`**: Tulis kriteria penerimaan format EARS (`WHEN ... THE SYSTEM SHALL ...`) untuk: (1) 2P local controls + Dalang AI, (2) data-driven frame combat + block + combo scaling + Best-of-3 rounds, (3) procedural wayang golek articulation + 2 stages + batik HUD, (4) Web Audio gamelan SFX, (5) deterministic screenshot mode (`?shot=1..4`), (6) zero network requests & bounty repo layout.
- **`design.md`**: Definisikan struktur objek `GameState`, `FighterState`, `MoveDef`, `Rect`, dan urutan layer render (Background → Blencong Glow → Kelir Cast Shadow → Stage Props → Fighters + Cempurit → VFX Sparks → Gebog Foreground → Batik HUD → Round Banners).
- **`tasks.md`**: Susun dalam **4 Dependency Waves** agar Kiro dapat menjalankan task independen secara bersamaan ([Kiro Specs](https://kiro.dev/docs/specs/)):
  - **Wave 1 (Pondasi — Paralel)**: `palette.js`, `moves.js`, `input.js`, `textures.js`, `audio.js`, `index.html` + `style.css` + font lokal.
  - **Wave 2 (Core Systems — Paralel)**: `fighters.js` + `combat.js` + `ai.js` + `combat.test.mjs` | `stageRenderer.js` + `puppetRenderer.js` | `hud.js` + `vfx.js`.
  - **Wave 3 (Integrasi & Juice)**: `engine.js`, `main.js`, tuning hit-stop/shake/KO slow-mo, `screenshotStage.js`.
  - **Wave 4 (QA, Screenshot & Packaging)**: Verifikasi di Chrome (Network tab = 0 request), capture 4 screenshot, polish visual, finalisasi `main.ts` + `vendor/makefun-game.ts` + `README.md`.

### D. Orkestrasi Multi-Agent di Kiro Crew (Opus 5.5)
Gunakan [Kiro Crew](https://kiro.dev/crew/) untuk menjalankan 4 peran agen dengan konteks bersih (*fresh context*). **Batas keras: maks 2 builder barengan** (RAM x280 ~0,5 GB free); default-nya wave sekuensial di IDE. Approval_mode bot = trust, jadi agent jalan tanpa tap approval — tapi tetap jangan paralel 4:

| Agent / Role di Kiro Crew | Scope File (Isolated) | Tanggung Jawab Utama |
|---|---|---|
| **1. Combat Engineer** | `moves.js`, `fighters.js`, `combat.js`, `input.js`, `ai.js`, `tests/` | FSM fighter, frame data, hitbox/hurtbox, pushbox, combo scaling, round logic, dan lulus `node --test`. |
| **2. Wayang Art Director** | `palette.js`, `textures.js`, `stageRenderer.js`, `puppetRenderer.js`, `vfx.js`, `hud.js` | Artikulasi boneka kayu + *cempurit/tuding*, blencong lighting, 2 stage, batik HUD, hit-spark wayang. |
| **3. Audio & Flow Engineer** | `audio.js`, `engine.js`, `main.js`, `screenshotStage.js`, `index.html`, `style.css` | Fixed 60 Hz loop, hit-stop/slow-mo, Web Audio gamelan synth, menu Title/Select/Rematch, mode `?shot=1..4`. |
| **4. Adversarial Visual Reviewer** *(Read-Only / Fresh Context)* | Audit seluruh repo + Browser tab Kiro Crew | Cek 0 network requests, cek visual semua 4 screenshot di ukuran penuh & thumbnail `320×180`, kritik kontras/pose/overlap HUD, buat daftar perbaikan tajam untuk putaran polish. |

### Prompt Starter Siap Pakai (Copy-Paste ke Kiro IDE / Crew)

**1) Prompt Awal di Kiro IDE (Inisialisasi Spec):**
> Buat Feature Spec `wayang-golek-duel` berdasarkan dokumen konsep `wayang-golek-duel-concept.md`. Pertama, buat 4 file di `.kiro/steering/` (`product.md`, `tech.md`, `structure.md`, `art-guardrails.md`) dan hook `.kiro/hooks/bounty-guardrail.json`. Pastikan semua aturan hard constraint terkunci: Vanilla JS ES Modules + Canvas 2D `960×540`, zero build step, zero network requests, palet 20 warna terkunci, dan mode staging `?shot=1..4`. Pecah `tasks.md` ke dalam 4 dependency waves untuk eksekusi paralel.

**2) Prompt Orkestrasi di Kiro Crew (Setelah Spec Disetujui):**
> Jalankan workflow paralel untuk mengimplementasikan spec `.kiro/specs/wayang-golek-duel/` dengan 3 builder agent (Combat Engineer, Wayang Art Director, Audio & Flow Engineer) yang bekerja sesuai isolasi modul di `design.md`. Setelah integrasi selesai dan `node --test` hijau, jalankan agent ke-4 (Adversarial Visual Reviewer) dengan konteks segar untuk membuka game di browser, memverifikasi 0 network request, mengambil 4 screenshot via `?shot=1..4`, lalu mengevaluasi keterbacaan siluet & HUD pada resolusi thumbnail `320×180`.

---

## 7. Strategi 4 Screenshot & Timeline Eksekusi (~21,5 Jam)

### 4 Money Shots Deterministik (`?shot=1..4`)
Semua screenshot **wajib merupakan render asli dari engine game di Chrome** (bukan gambar tempelan). Gunakan `screenshotStage.js` untuk menempatkan state simulasi ke frame paling fotogenik secara deterministik:

1. **`screenshots/01-title-select.png`** — Layar judul **KELIR: WAYANG GOLEK DUEL** dengan lampu blencong berpendar, dua boneka golek (Arjuna kiri, Rahwana kanan) dalam pose siaga penuh detail kayu & *tuding*, tombol `2P VERSUS` / `1P VS DALANG` berbingkai batik.
2. **`screenshots/02-midfight-clash.png`** — Mid-fight di Pendopo Blencong: Arjuna baru mendaratkan *Tusuk Keris* atau *Panah Bayu* ke Rahwana, HP keduanya sudah berkurang (terlihat *damage ghost*), ledakan *hit-spark* kelopak emas + serpihan kayu tepat di titik kontak, badge `3 HIT!` aktif.
3. **`screenshots/03-ko-dramatic.png`** — Momen slow-mo `K.O.!`: HP Rahwana habis (0%), tubuh boneka miring terpental bersama tongkat *cempurit*, partikel bara & emas menyebar luas, banner `K.O.!` besar berbingkai emas, 1 pip kemenangan ronde Arjuna menyala.
4. **`screenshots/04-stage1-special.png`** — **(v1)** Pertarungan di Stage 1 (Pendopo Blencong): Rahwana melepaskan *Amuk Dasamuka* (gelombang bara menyapu batang pisang) sementara Arjuna melompat menghindar di udara. (Varian Stage 2 `04-stage2-special.png` hanya dibuat kalau Stage 2 jadi sebelum 17:30 WIB.)

### Timeline Realistis (29 Nov 21:30 WIB → 30 Nov 19:00 WIB)
| Waktu (WIB) | Fase | Target Output Konkret |
|---|---|---|
| **29 Nov 21:30 – 22:15** | Setup & Riset Feed | Intip Feed bounty 10 mnt, salin kit (`main.ts`, `vendor/makefun-game.ts`), buat `.kiro/steering/`, `.kiro/hooks/`, dan Spec di Kiro IDE. |
| **29 Nov 22:15 – 02:00** | Wave 1 & Wave 2 (maks 2 agent barengan) | Core combat + unit test lulus; renderer boneka golek, Stage 1, batik HUD, dan Web Audio gamelan selesai. **Checkpoint: 1 frame statis boneka dicek dikoo pakai mata sendiri.** |
| **30 Nov 02:00 – 05:00** | Wave 3: Integrasi & Juice | Gabung semua modul, pasang hit-stop/shake/slow-mo, test main 2P + AI di Chrome. |
| **30 Nov 05:00 – 09:00** | Istirahat / 1 agent review | *(Opsional)* 1 agent Crew (trust mode) jalanin Adversarial Review + perbaikan bug minor. Bukan 4 paralel. |
| **30 Nov 09:00 – 12:00** | Visual Polish Putaran 1 | Perbaiki siluet, kontras, proporsi boneka, ekspresi portrait, dan staging `?shot=1..4`. |
| **30 Nov 12:00 – 13:00** | **Submit Awal (v1)** | Ambil 4 screenshot asli, cek 0 network requests, push repo publik MIT, kirim submit pertama. |
| **30 Nov 13:00 – 17:30** | Iterasi Visual Putaran 2–3 | Bandingkan screenshot v1 di Feed bounty dengan kompetitor; poles lighting blencong, hit-spark, dan detail HUD. |
| **30 Nov 17:30 – 18:30** | **Submit Final** | Verifikasi akhir (`main.ts`, transkrip agent, 4 PNG terbaru), kirim submit final minimal 30 menit sebelum deadline **19:00 WIB**. |
