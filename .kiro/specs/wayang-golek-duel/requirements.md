# Requirements: KELIR — Wayang Golek Duel (v1)

Sumber: `CONCEPT.md` (termasuk revisi v1 + V1 CUT LIST), `REQUIREMENTS.md`, `BRIEF.md`.
Format: EARS (`WHEN/WHILE/IF ... THE SYSTEM SHALL ...`). Semua frame = frame 60 Hz.

Di luar scope v1 (V1 CUT LIST): Stage 2 Alun-Alun Tengah Malam, perubahan ekspresi portrait chip,
sintesis Gong Ageng FM kompleks. Lihat R3.8, R3.10, R4.4.

---

## R1. Kontrol 2P lokal + Dalang AI

**User story:** Sebagai dua pemain di satu keyboard, kami ingin mengendalikan boneka masing-masing
secara responsif, dan sebagai pemain solo saya ingin melawan Dalang AI.

1. THE SYSTEM SHALL memetakan P1 (Arjuna): `A`/`D` gerak, `W` lompat, `S` jongkok, `F` Light, `G` Heavy, `H` Special.
2. THE SYSTEM SHALL memetakan P2 (Rahwana): `←`/`→` gerak, `↑` lompat, `↓` jongkok, `J` Light, `K` Heavy, `L` Special.
3. THE SYSTEM SHALL membaca tombol berdasarkan `KeyboardEvent.code` (tidak tergantung layout keyboard) dan mengabaikan auto-repeat.
4. WHILE fighter menahan arah menjauhi lawan dan tidak sedang menyerang, THE SYSTEM SHALL memperlakukan fighter sebagai Block.
5. WHEN kedua arah horizontal ditahan bersamaan, THE SYSTEM SHALL memperlakukan sumbu horizontal sebagai netral.
6. WHEN tombol serangan ditekan dalam 8 frame terakhir dan fighter baru bisa bertindak, THE SYSTEM SHALL mengeksekusi serangan itu (input buffer 8 frame), lalu mengonsumsi input tersebut.
7. WHEN window kehilangan fokus, THE SYSTEM SHALL melepas semua tombol yang tertahan.
8. THE SYSTEM SHALL mencegah scroll halaman oleh tombol panah/spasi selama game aktif.
9. WHEN mode `1P VS DALANG AI` dipilih, THE SYSTEM SHALL mengendalikan P2 lewat AI yang menghasilkan snapshot input berbentuk sama dengan keyboard, berdasarkan jarak ke lawan dan jeda reaksi.
10. WHEN `M` ditekan, THE SYSTEM SHALL men-toggle mute audio. WHEN `R` ditekan di akhir match, THE SYSTEM SHALL memulai rematch.
11. THE SYSTEM SHALL menampilkan title screen dengan pilihan `2P VERSUS` (default) dan `1P VS DALANG`.

## R2. Combat data-driven, block, combo scaling, Best-of-3

**User story:** Sebagai pemain, saya ingin pertarungan yang terasa seperti fighting game sungguhan
dengan karakter asimetris dan aturan ronde yang jelas.

1. THE SYSTEM SHALL mendefinisikan semua move dalam tabel data `moves.js` (startup, active, recovery, damage, hitstun, blockstun, knockback, hit-stop, meter, hitbox) sesuai tabel frame data CONCEPT.md §3, tanpa logika if-else per move.
2. THE SYSTEM SHALL memberi Arjuna HP 100, jalan 290 px/s, lompat vy −640; dan Rahwana HP 115, jalan 215 px/s, lompat vy −560.
3. WHILE move berada di fase active, THE SYSTEM SHALL mengecek tumpang tindih hitbox move dengan hurtbox lawan; satu move hanya bisa mengenai sekali.
4. WHEN hit mendarat pada lawan yang tidak block, THE SYSTEM SHALL mengurangi HP sebesar damage × combo scale, memberi hitstun, knockback, dan hit-stop sesuai tabel.
5. WHEN hit mendarat pada lawan yang block, THE SYSTEM SHALL mengurangi HP sebesar 20% damage (chip), memberi blockstun, dan memunculkan percikan kayu.
6. WHILE lawan berada dalam hitstun berturut-turut, THE SYSTEM SHALL menskala damage: hit ke-1 100%, ke-2 85%, ke-3 70%, ke-4 dst 50%; hitungan combo direset saat hitstun berakhir.
7. WHEN Special ditekan dan meter ≥ 50, THE SYSTEM SHALL mengeluarkan Special dan mengurangi meter 50; IF meter < 50, THE SYSTEM SHALL tidak mengeluarkan Special.
8. THE SYSTEM SHALL menambah sakti meter (maks 100) saat fighter menyerang, menangkis, atau terkena hit.
9. THE SYSTEM SHALL mencegah kedua fighter saling tumpang tindih (pushbox); WHEN lawan terpojok di tepi panggung, THE SYSTEM SHALL mendorong penyerang mundur.
10. Panah Bayu (Arjuna) SHALL berupa proyektil yang aktif hingga 35 frame; Amuk Dasamuka (Rahwana) SHALL berupa gelombang darat yang aktif 10 frame.
11. THE SYSTEM SHALL memakai format Best-of-3 (first to 2) dengan timer 99 detik per babak.
12. WHEN HP satu fighter mencapai 0, THE SYSTEM SHALL mengakhiri babak dengan K.O. untuk lawannya.
13. WHEN timer mencapai 0, THE SYSTEM SHALL memberi kemenangan babak ke fighter dengan persentase HP tersisa lebih tinggi (TIME OVER); IF sama, babak seri dan tidak ada yang mendapat pip.
14. WHEN satu fighter mencapai 2 kemenangan babak, THE SYSTEM SHALL menampilkan pemenang match (`ARJUNA MENANG!` / `RAHWANA MENANG!`).

## R3. Visual: boneka golek prosedural, stage, HUD batik, juice

**User story:** Sebagai juri yang melihat screenshot, saya ingin langsung mengenali dua boneka wayang
golek yang khas di panggung kelir, dengan HUD yang berkarakter.

1. THE SYSTEM SHALL merender semua visual secara prosedural di Canvas 2D 960×540 tanpa gambar eksternal.
2. THE SYSTEM SHALL mengambil semua warna dari `palette.js` (20 token terkunci), termasuk CSS lewat cermin `:root` yang tervalidasi.
3. WHEN game dimuat, THE SYSTEM SHALL membuat tekstur serat kayu, batik kawung, batik parang, tenun kelir, dan kulit gebog sekali di offscreen canvas secara deterministik (seed tetap).
4. THE SYSTEM SHALL merender tiap boneka dari 11 komponen ber-pivot: cempurit, pinggul/dodot, torso, bahu, lengan atas, lengan bawah, tangan + tuding, leher, kepala berukir, mahkota/sumping, dengan outline `INK_OUTLINE` 2–3 px.
5. THE SYSTEM SHALL membuat siluet kedua boneka berbeda dan kebaca di thumbnail 320×180 (Arjuna ramping + gelung + selendang teal; Rahwana lebar + mahkota bertanduk + bahu besar + jubah gelap).
6. THE SYSTEM SHALL merender bayangan boneka di layar kelir yang bergeser mengikuti posisi blencong.
7. THE SYSTEM SHALL merender Stage 1 Pendopo Blencong: layar kelir lebar, blencong menggantung atas-tengah dengan ayunan pelan, siluet gamelan & gong kiri-kanan, gebog sebagai garis tanah.
8. Stage 2 Alun-Alun Tengah Malam: **di luar scope v1**.
9. THE SYSTEM SHALL menampilkan HUD di ~15% atas layar: health bar miring berbingkai batik dengan damage ghost (delay 300 ms), portrait chip, timer di badge gunungan, 2 round pip per fighter, sakti meter.
10. Portrait chip SHALL statis di v1 (perubahan ekspresi saat hit **di luar scope v1**).
11. WHEN babak dimulai/berakhir, THE SYSTEM SHALL menampilkan banner `BABAK n`, `TARUNG!`, `K.O.!`, `WAKTU HABIS!`, `<NAMA> MENANG!` dengan animasi scale slam.
12. WHEN hit mendarat, THE SYSTEM SHALL memberi hit-stop sesuai tabel (320 ms untuk pukulan K.O.), trauma screen shake (Light +0.25, Heavy +0.55, Special +0.75, KO +1.0, offset ∝ trauma²), hit flash `HIT_FLASH` 75 ms, 15–30 partikel dari pool 120, dan hit-spark kelopak/cakra di titik kontak.
13. WHEN pukulan K.O. mendarat, THE SYSTEM SHALL melambatkan waktu ke 0.35× selama 1.1 detik dengan zoom kamera 1.08× ke titik benturan dan burst partikel besar.
14. THE SYSTEM SHALL memberi squash/stretch pada boneka (memanjang saat active, memipih saat mendarat) dan memiringkan cempurit saat knockback.
15. THE SYSTEM SHALL tidak memuat emoji, gradient ungu-biru generik, atau dua kata terlarang (lihat `art-guardrails.md`).

## R4. Audio gamelan Web Audio

**User story:** Sebagai pemain, saya ingin setiap pukulan terdengar seperti kayu dan kendang, bukan bunyi mesin yang berulang.

1. THE SYSTEM SHALL mensintesis semua suara dengan Web Audio API tanpa file audio.
2. WHEN block atau Light hit terjadi, THE SYSTEM SHALL memainkan wood clack: noise bandpass 900–1400 Hz, decay 45 ms, + klik triangle pendek, pitch acak ±8%.
3. WHEN Heavy hit atau slam terjadi, THE SYSTEM SHALL memainkan kendang thump: sinus 180 → 55 Hz dalam 120 ms + transient noise.
4. WHEN K.O. terjadi, THE SYSTEM SHALL memainkan gong sederhana (sinus ~65 Hz + partial, decay ~2.4 s). FM inharmonik kompleks **di luar scope v1**.
5. WHEN menu dipilih, babak dimulai, atau combo bertambah, THE SYSTEM SHALL memainkan nada saron/bonang slendro (261.6, 293.7, 349.2, 392.0, 440.0, 523.3 Hz).
6. THE SYSTEM SHALL membuat/me-resume `AudioContext` hanya setelah gesture user, dan WHILE muted THE SYSTEM SHALL tidak mengeluarkan suara.

## R5. Mode screenshot deterministik `?shot=1..4`

**User story:** Sebagai pembuat entry, saya ingin 4 screenshot money-shot yang selalu identik dan merupakan render asli game.

1. WHEN URL memuat `?shot=N` (N = 1..4), THE SYSTEM SHALL menyusun state simulasi secara deterministik (seed tetap, input skrip) lalu membekukan frame:
   1. `01-title-select`: title KELIR + kedua boneka pose siaga + tombol menu berbingkai batik.
   2. `02-midfight-clash`: Arjuna mendaratkan Tusuk Keris/Panah Bayu ke Rahwana, HP berkurang dengan damage ghost, hit-spark + serpihan kayu, badge `3 HIT!`.
   3. `03-ko-dramatic`: slow-mo K.O., HP Rahwana 0, boneka terpental miring bersama cempurit, banner `K.O.!`, 1 pip Arjuna menyala.
   4. `04-stage1-special`: Rahwana melepas Amuk Dasamuka di Stage 1, Arjuna melompat menghindar.
2. THE SYSTEM SHALL menghasilkan frame identik pada setiap pemuatan `?shot=N` yang sama.
3. Screenshot SHALL diambil dari render game di Chrome dan disimpan di `screenshots/` dengan nama di atas.

## R6. Zero network request & layout repo bounty

1. THE SYSTEM SHALL tidak melakukan request ke host mana pun selain file lokal di `game/` (tanpa CDN, Google Fonts, gambar/audio/font eksternal, `fetch`/XHR/WebSocket).
2. THE SYSTEM SHALL berjalan sebagai file statis tanpa build step dan tanpa framework; semua import di `game/js/` relatif.
3. THE SYSTEM SHALL memuat font display lewat `@font-face` ke file lokal `game/assets/fonts/ChakraPetch-Bold.woff2` dengan fallback font sistem (file font asli ditambahkan belakangan).
4. THE SYSTEM SHALL mengikuti struktur repo CONCEPT.md §5. `main.ts` dan `vendor/makefun-game.ts` disediakan dikoo dari kit, bukan dibuat agent.
5. WHEN agent menyelesaikan turn, hook `bounty-guardrail` SHALL memeriksa R6.1, R6.2, palet, emoji, kata terlarang, dan menjalankan `node --test tests/combat.test.mjs`.
6. THE SYSTEM SHALL menyertakan README dengan cara main, kontrol, arsitektur, dan badge make.fun; lisensi MIT.
