---
inclusion: always
---

# Product: KELIR — Wayang Golek Duel

Sumber: `CONCEPT.md` (termasuk revisi scope v1 di bagian atas), `REQUIREMENTS.md`, `BRIEF.md`.
Kalau ada yang ambigu di dokumen itu, **tanya dikoo dulu** sebelum berasumsi.

## Identitas (terkunci)

- Judul: **KELIR**, subjudul **Wayang Golek Duel**.
- Tema: dua boneka wayang golek kayu Sunda bertarung di panggung kelir berlampu blencong.
  Tiap boneka punya gagang kayu: *cempurit* (tongkat badan, menancap di batang pisang/gebog)
  dan dua *tuding* (tongkat tangan) yang ikut melengkung saat menyerang, menangkis, terpental.
- Fighter (asimetris, folklore public domain):
  - **P1 Raden Arjuna** (Satria Angin): cepat, ramping, teal/emas, HP 100, jalan 290 px/s, lompat vy -640.
  - **P2 Prabu Rahwana** (Raksasa Bara): berat, lebar, marun/arang, HP 115, jalan 215 px/s, lompat vy -560.
- Stage v1: **Pendopo Blencong** saja.
  Stage 2 (Alun-Alun Tengah Malam) = v2, **bukan** bagian v1. Jangan dibangun sebelum dikoo minta.

## Fitur wajib v1

- Dua fighter dalam satu layar, health bar, move dengan range, ronde berakhir dengan pemenang.
- Mode `2P VERSUS` (default) dan `1P VS DALANG AI`. Tombol `M` mute, `R` rematch.
- Best-of-3 (first to 2), timer 99 detik per babak, HP terbanyak menang saat waktu habis.
- Frame data data-driven, block (chip 20%), combo scaling, input buffer 8 frame, pushbox + corner pushback.
- HUD batik: health bar miring + damage ghost, portrait chip, timer badge gunungan, round pips, sakti meter, banner ronde/K.O.
- Juice dasar: hit-stop, trauma screen shake, hit flash, partikel pooled + hit-spark, KO slow-mo.
- Audio Web Audio sintetis: wood clack, kendang thump, saron slendro, gong sederhana.
- Mode screenshot deterministik `?shot=1..4`; 4 screenshot asli di `screenshots/`.

## V1 CUT LIST (dipotong, jangan dibangun di v1)

- Stage 2 Alun-Alun Tengah Malam.
- Perubahan ekspresi portrait chip saat kena hit (portrait statis saja).
- Sintesis Gong Ageng FM kompleks (pakai gong sederhana: sinus + partial + decay).
- Screenshot #4 pakai varian Stage 1 (`04-stage1-special.png`).

Yang **tidak boleh** dipotong: 2 fighter + kontrol 2P, frame data + rounds, HUD batik,
juice dasar (hit-stop/shake/KO slow-mo), 4 screenshot asli, 0 network request.

## Kriteria juri (AI, pairwise, screenshot + outline source)

- Thumbnail readability: siluet kedua boneka kebaca di ukuran 320×180.
- Kontras: layar kelir krem hangat di belakang, boneka gelap/berwarna di depan.
- HUD berkarakter (batik, gunungan), bukan kotak hijau/merah polos.
- Nol tanda "AI slop": lihat `art-guardrails.md`.
- Outline source rapi: modul jelas, data-driven, ada unit test.

## Checkpoint manusia

- QC/test lolos **bukan** approval. Setelah tiap checkpoint visual, tampilkan screenshot dan
  tunggu dikoo cek pakai mata sendiri sebelum lanjut wave berikutnya.
- Laporkan progres per wave: file yang diubah + hasil `node --test`.
