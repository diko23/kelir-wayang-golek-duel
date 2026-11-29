# Research: Fighting Game Bounty — Vibe-Coding Tanpa Keliatan AI

Bounty: "Make the best two-player fighting game", slug `best-two-player-fighting-game-20261129-1200`, pot $100, deadline **30 Nov 2026 19:00 WIB**. Riset 29 Nov 2026 ~21:00 WIB (subagent repo/web + Gemini Deep Research menyusul).

## TEMA TERKUNCI (dikoo, 29 Nov 21:04 WIB): WAYANG GOLEK DUEL

- Dua puppet golek kayu Sunda di panggung wayang: layar kelir + lampu blencong (cahaya lentera hangat) sebagai stage.
- Fighter: gaya Arjuna (cepat, teal/emas) vs gaya Rahwana (berat, merah tua/hitam) — tokoh wayang = folklore public domain, bukan IP komersial. Nama boleh pakai nama wayang atau variasi orisinal.
- Palet terkunci: malam indigo gelap + emas lentera hangat + merah tua vs teal — kontras tinggi, warna terbatas, siluet kebaca di thumbnail.
- Elemen stage: kelir (layar putih), batang pisang di dasar layar, siluet gamelan di latar, ornamen batik di HUD. Hindari gradient ungu-biru generik.

## 0. Realita bounty (dari API)

- **3.652 submission** dan terus naik. Prize: #1 $20, #2 $11, #3 $7, #4 $5, #5 $3, #6–14 $2, #15–50 $1. Harus masuk **top ~1,4%** buat dibayar.
- **Juri = AI, bandingin berpasangan lewat screenshot + outline source.** Screenshot adalah segalanya. Screenshot tiap entry yang udah dinilai muncul di Feed halaman bounty — bisa diintip buat lihat apa yang lagi dihargai juri.
- Deliverables: repo GitHub publik (dibuat setelah kompetisi buka), lisensi OSI, `main.ts` (Node 22) di root, `vendor/makefun-game.ts` disalin utuh dari kit, `game/` file statis + `index.html` yang jalan di desktop Chrome **tanpa network request**, 3–4 screenshot di `screenshots/` (render asli dari kode game sendiri), + transkrip agent.
- Wajib di layar: dua fighter satu layar, health bar, moves dengan range, ronde berakhir dengan pemenang. Art/suara/nama orisinal, jangan jiplak game komersial. Maks 10 submit/hari, 20 total; submit terakhir sebelum deadline = final.

**Temuan terbesar: "Ember Clash" muncul puluhan kali** — "Ember Clash — Duel of the Fox & the Mountain", "Ember & Frost", "Neon Clash", "Emberfall Duel"... Output default AI semuanya konvergen ke game ember/neon rooftop yang sama. Apa pun yang keliatan kayak gitu kalah di perbandingan berpasangan karena nggak bisa dibedain. Nama, palet, dan tema yang khas = pembeda dengan leverage tertinggi.

## 1. Repo / template terbaik

1. **ioNihal/Game2D — Stickman Fighter** (MIT, vanilla JS, no build) — https://github.com/ioNihal/Game2D
   Skeleton paling dekat buat bounty ini: ES modules, loop fixed-60Hz, Fighter FSM + hitbox, CombatSystem (hitbox/hurtbox), MatchSystem (ronde/first-to-2), HUD, Web Audio SFX/BGM, debug hitbox overlay, AI opponent. Kelemahan: art stickman polos — itu yang diganti. Referensi struktur terbaik; agent baca lalu re-skin.
2. **Chris Courses — JavaScript Fighting Game Tutorial** (gratis, 7,8 jt views, ~4 jam) — https://chriscourses.com/courses/fighting-game/videos/project-setup
   Build kanonis vanilla-canvas fighting game: player/enemy, movement, attack, health-bar HUD, timer, background + shop sprite, animasi per-state (idle/run/jump/attack/hit/death), attack box yang aktif di frame tertentu. Pakai sprite sheet **Luiz Melo Martial Hero CC0**. Blueprint, bukan kode buat ditempel.
3. **samurai-js/sf3js-old — Street Fighter III di JS** — https://deepwiki.com/samurai-js/sf3js-old/4-character-system
   Referensi arsitektur SAJA: komponen `Player` (body + hitbox + hurtbox + effects + shadow), state machine eksplisit (stance/walk/dash/jump/crouch/block/hit/attack/jump-attack), hitbox aktif cuma di frame animasi tertentu. **Jangan ship art-nya — sprite itu milik Capcom.**
4. **amigo-engine fighting spec** (Rust, tapi design doc terbaik) — https://github.com/amigo-labs/amigo-engine/blob/HEAD/docs/specs/gametypes/fighting.md
   Tiru *data model*-nya: tiap move = daftar data per-frame dengan fase **startup / active / recovery** eksplisit, hitbox + hurtbox rect per frame, hitstun/blockstun, input buffer, damage-scaled combo. Move sebagai tabel data (bukan if-else) = yang bikin fighter buatan agent bisa di-tune di jam-jam terakhir.
5. **Fist First Fighting Engine** — https://github.com/jonathanneels/Fist-First-Fighting-Engine
   Engine gaya MUGEN web-native + visual editor, export JSON. **Jangan pakai sebagai base:** lisensinya minta atribusi + fee buat pemakaian komersial — nggak cocok buat repo bounty lisensi OSI.

## 2. Cara biar nggak keliatan AI

Tanda "terlalu AI" yang paling keliatan buat juri: (a) nama Ember/Neon, (b) background gradient ungu-biru + bentuk vektor datar + font default, (c) emoji, (d) hero art glossy di tengah, (e) tiap aset beda gaya karena di-generate terpisah.

Yang beneran ngobatin (sumber: AI Game Bootcamp "AI Art Without the Slop" https://www.aigamebootcamp.com/guides/ai-art-without-the-slop; ToozyMio pixel pipeline https://www.toozymio.com/blog/ai-pixel-art-and-sprite-pipeline-for-indie-devs; Pixel Game Craft https://pixelgamecraft.com/blog/pixel-art-tutorial/):

- **Kunci satu palet, 16–32 warna, quantize semua ke palet itu.** Pilih palet bernama dari Lospec (mis. Endesga 32, PICO-8, Sweetie 16), snap semua sprite/background/UI ke warna terdekat. Palet terbatas = ~80% kesan "didesain". Dua fighter pakai keluarga palet yang tabrakan (mis. vermilion hangat vs teal dingin) biar siluet langsung kebaca.
- **Pixel art satu grid, atau jangan pixel art sama sekali.** Render ke canvas internal low-res (mis. 480×270 atau 960×540), scale dengan `image-rendering: pixelated` + `ctx.imageSmoothingEnabled = false`, integer scaling saja. "Mixels" (ukuran pixel campur) + anti-alias licin = tanda AI instan. 2–4 frame per loop cukup; timing lebih penting dari jumlah frame.
- **Satu style reference yang dikunci buat semua aset.** Paling aman/cepat buat agent: **gambar sprite prosedural di kode** (shape + palet di canvas, atau format pixel-sprite kecil). Sprite prosedural 100% orisinal, nol risiko lisensi, konsisten sempurna, agent bisa iterasi dengan edit angka, bukan re-prompt image model.
- **Jalan pintas sprite sheet asli:** Luiz Melo **Martial Hero 3** (CC0, gratis, idle/run/3 attack/jump/fall/hit/death) — https://luizmelo.itch.io/martial-hero-3 — dan recolor **Ninja** oleh Nastanliev (lineage CC0 sama) — https://nastanliev.itch.io/ninja. Peringatan: Chris Courses pakai sheet ini, jadi ribuan entry vibe-coded juga pakai. Kalau dipakai, **recolor ke palet yang dikunci + retheme/namain ulang** — jangan ship mentah.
- **Tipografi = kemenangan gratis.** Bundle satu display font sebagai file lokal (network request dilarang!) — mis. Press Start 2P buat pixel, atau condensed tebal buat look arcade. Font sistem default = teriak "agent default".
- **Desain HUD:** health bar chunky miring yang berkurang dengan damage ghost putih→merah, portrait chip fighter, pip kemenangan ronde, timer dalam badge, banner besar "ROUND 1 / FIGHT / K.O." dengan outline. HUD menuhin ~15% tiap screenshot — itu bagian dari art direction.
- **Nama + tema dari tempat spesifik, bukan kata vibe.** Juri udah lihat "Ember Clash" 50 kali. Duel pencak silat di pasar malam, wayang golek, dua tukang becak duel — apa pun yang spesifik dan Indonesia itu orisinal (wajib) sekaligus beda secara visual. Nama pendek dan gampang diucap.

## 3. Game feel — angka pastinya

Sumber: Vlambeer *The Art of Screenshake* (Nijman 2013), Makone juicing skill https://github.com/wormholeportal/makone/blob/HEAD/skills/game/feel/juicing.md, vibe-game taste file https://github.com/ivala2081/vibe-game/blob/HEAD/taste/vlambeer-juice.md. Dua repo terakhir adalah taste doc yang bisa dibaca agent builder dulu.

| Teknik | Angka | Kenapa penting |
|---|---|---|
| Hit-stop | freeze 50–100 ms pas kena hit, skala sama kekuatan; KO 200–400 ms | Penjual bobot terbesar; ~10 baris kode |
| Screen shake | trauma-based (offset ∝ trauma²), 50–100 ms, amp 0,1–0,3, Perlin noise bukan random | Pukulan terasa menghantam |
| Hit flash | korban flash putih 60–100 ms | Hit-confirm universal, keliatan di still |
| Partikel | 10–30 per hit, pooled, spawn di titik kontak (bukan pivot) | Lokalisasi impact; kebaca di screenshot |
| KO slow-mo | 0,5× speed ~1 detik + mega particle burst + shake besar | Money screenshot: freeze frame KO |
| Squash & stretch | stretch searah serangan, squash pas mendarat/kena | Bobot di animasi 2-frame |
| SFX berlapis | transient + body, pitch random ±5–10%, 3–5 variasi | Nggak ada repetisi mesin; Web Audio, sintesis atau CC0 |
| Stage | background parallax, foreground gelap, garis tanah jelas, fighter kontras vs backdrop | Tes siluet: fighter harus kebaca di ukuran thumbnail |
| Pose terbaca | siluet beda per fighter, frame antisipasi sebelum serangan | Juri bandingin thumbnail — pose harus cerita |

**Strategi screenshot (produk sebenarnya):** ambil 4 — (1) layar title/character-select, (2) frame impact mid-fight dengan hit spark + partikel + health bar yang udah berkurang, (3) frame KO slow-mo dengan banner "K.O." besar, (4) stage kedua atau matchup beda. Staging frame impact dengan sengaja (demo mode atau replay input tetap yang mendaratkan hit di frame yang diketahui) — jangan serahin money shot ke kebetulan.

## 4. Stack buat deadline ~20 jam

**Vanilla JS + Canvas 2D, ES modules, zero build step. Tanpa framework.**

- Kenapa: bounty melarang network request, jadi **library apa pun harus di-vendor lokal** di bawah `game/` — tag `<script>` CDN melanggar aturan. Vanilla = nol vendoring, nol API buat dipelajari, agent debug persis apa yang dia tulis. Gamenya satu layar, dua fighter, satu loop — kasus yang semua panduan engine 2026 sebut wilayah "plain JS" (https://ayzastudio.com/blog/html5-game-engines-2027/; https://sorceress.games/blog/wrap-how-to-make-an-html5-game-browser-loop-2026). ioNihal/Game2D membuktikan arsitekturnya muat di modul bersih tanpa framework.
- **Phaser 4** (MIT, rilis Apr 2026, renderer WebGL): kuat, tapi ~1 MB di-vendor, API besar yang bakal disalahgunakan agent di bawah tekanan waktu, kekuatannya (scene, tilemap, fisika Matter) nggak ada yang perlu di sini. Skip.
- **Kaplay 3001** (MIT, penerus Kaboom, 59 kB brotli) — https://kaplayjs.com / https://github.com/kaplayjs/kaplay: satu-satunya framework yang layak dipertimbangkan. Kalau agent udah kenal gaya kode Kaboom, hemat boilerplate. Tapi familiaritas agent dengan vanilla canvas lebih tinggi, dan komponen magic Kaplay lebih susah di-debug jam 2 pagi. Pakai cuma kalau builder agent eksplisit lebih milih; kalau nggak, vanilla.
- Struktur: `game/index.html` + `game/js/` (loop, input, fighter FSM, combat/tabel move data-driven, renderer, partikel, audio, HUD) + `game/assets/` (sprite PNG atau def sprite prosedural, file font, SFX). Fixed 60 Hz timestep dengan accumulator. Move data-driven: satu tabel `MOVES` per fighter (frame startup/active/recovery, hitbox rect, damage, hitstun, knockback) — keputusan tunggal yang bikin tuning akhir memungkinkan.
- Suara: sintesis dengan Web Audio (envelope oscillator/noise) — nol download aset, nol pertanyaan lisensi — atau ship 3–5 file SFX CC0 kecil.

## 5. Apa yang dilakukan pemenang game bounty sebelumnya

Jujur: **visual pemenang nggak bisa diverifikasi dari API.** Leaderboard blind — round cuma nunjukin rank sendiri. Studi kasus in-house terdekat: **Gobble in the Dark** (https://github.com/diko23/gobble-in-the-dark, turkey escape game, submit 28 Nov): satu konsep kuat (turkey stealth), **palet malam terkunci** (biru gelap + oranye lentera hangat = kontras tinggi, warna terbatas), hook jelas. Hasilnya diumumkan 29 Nov 13:15 tapi rank nggak terbit di API.

**Pengganti "pelajari pemenang": Feed halaman bounty itu sendiri.** Tiap screenshot entry yang dinilai muncul di Feed bounty fighting game — live, sekarang. Builder (atau dikoo) sebaiknya skim Feed itu 10 menit sebelum nulis satu baris: nunjukin persis apa yang lagi dihargai juri dan, lebih berguna, banjir klon Ember/Neon yang harus sengaja TIDAK ditiru.

## 6. Urutan build buat agent Antigravity (saat dikoo bilang gas)

1. Kunci tema + nama + palet (30 mnt, keputusan manusia — satu hal yang nggak boleh di-default agent).
2. Baca struktur ioNihal/Game2D + outline Chris Courses; tulis FSM + tabel move data-driven dulu.
3. Sprite prosedural atau CC0 yang di-recolor, satu stage, HUD.
4. Juice pass (hit-stop, shake, flash, partikel, KO slow-mo) — checklist Vlambeer, satu lapis demi satu lapis.
5. Demo/auto-play mode yang men-stage momen screenshot; ambil 4 screenshot di Chrome.
6. Submit awal, lalu iterasi: submit terakhir sebelum deadline = final, maks 20 total.
