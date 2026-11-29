---
inclusion: always
---

# Art Guardrails

## Palet terkunci (20 warna, `game/js/palette.js`)

Dilarang menulis hex/rgb/hsl/nama warna CSS di luar tabel ini. Transparansi hanya lewat helper
`withAlpha(token, alpha)` dari `palette.js`. Gradient hanya antar token palet.
Literal hex hanya boleh di `palette.js` dan blok `:root` di `style.css` (cermin palet, dicek hook + test).
Literal `rgb(`/`rgba(`/`hsl(` hanya boleh di `palette.js`.

| Grup | Token | Hex | Fungsi |
|---|---|---|---|
| Stage Malam | `NIGHT_DEEP` | `#0E1226` | Latar luar kelir & vignette |
| Stage Malam | `NIGHT_MID` | `#181F3D` | Siluet gamelan, penabuh, rangka panggung |
| Kelir & Blencong | `KELIR_BRIGHT` | `#F4E4C1` | Pusat cahaya layar kelir |
| Kelir & Blencong | `KELIR_WARM` | `#DFC28D` | Tepian layar kelir |
| Kelir & Blencong | `BLENCONG_GOLD` | `#FFB84D` | Inti cahaya lentera & highlight emas |
| Kelir & Blencong | `BLENCONG_BARA` | `#E87A24` | Halo api blencong & bara obor |
| Batang Pisang | `GEBOG_DARK` | `#1B2619` | Bayangan bawah gebog (ground line) |
| Batang Pisang | `GEBOG_MID` | `#2E4029` | Badan gebog tempat cempurit meluncur |
| Batang Pisang | `GEBOG_LIGHT` | `#4A6340` | Highlight atas gebog (garis pijak) |
| P1 Arjuna | `ARJUNA_TEAL` | `#138A8A` | Selendang & aksen baju utama |
| P1 Arjuna | `ARJUNA_CYAN` | `#2DC4B6` | Highlight teal & VFX jurus angin |
| P1 Arjuna | `ARJUNA_GOLD` | `#F5C542` | Mahkota gelung, kalung, ornamen emas |
| P1 Arjuna | `ARJUNA_WOOD` | `#DDB082` | Kayu wajah & lengan Arjuna |
| P2 Rahwana | `RAHWANA_MAROON` | `#9E1F28` | Badan/rompi & kain utama |
| P2 Rahwana | `RAHWANA_CRIMSON` | `#E63946` | Highlight merah & VFX jurus bara |
| P2 Rahwana | `RAHWANA_CHARCOAL` | `#1C151E` | Rambut, kumis, jubah gelap |
| P2 Rahwana | `RAHWANA_WOOD` | `#9E553A` | Kayu gelap kemerahan wajah Rahwana |
| VFX & HUD | `INK_OUTLINE` | `#110D16` | Outline karakter, teks HUD, border |
| VFX & HUD | `HIT_FLASH` | `#FFFDF5` | Flash putih saat kena & teks utama |
| VFX & HUD | `DAMAGE_GHOST` | `#F4A261` | Bar HP tertunda (trailing bar) |

Catatan: token `BLENCONG_BARA` = token ke-6 di tabel CONCEPT.md (hex `#E87A24` tidak berubah);
namanya diganti karena nama aslinya memuat kata terlarang.

## Larangan keras

- Gradient ungu-biru generik, glow lampu reklame/cyberpunk, efek "synthwave".
- Emoji di HUD, canvas, teks UI, atau source `game/`.
- **Dua kata terlarang** (klise AI dari `BRIEF.md` §0) di nama, judul, UI, identifier, komentar, dan
  dokumen baru mana pun. Daftar persisnya ada di `FORBIDDEN_WORDS` pada
  `.kiro/hooks/bounty-guardrail.mjs`; hook menolak kemunculannya. Pakai kata Indonesia: *bara*, *nyala*, *pendar*.
- Font sistem polos sebagai identitas visual (fallback boleh, tapi judul/banner dirancang untuk
  Chakra Petch Bold + outline emas + bingkai batik).
- Sprite/gambar CC0 pasaran apa adanya. Semua visual prosedural di Canvas 2D.
- Hero art glossy, gaya aset campur aduk, anti-alias "mixel".

## Arah visual

- Outline tinta `INK_OUTLINE` 2–3 px di semua bagian boneka.
- Layar kelir terang hangat di tengah = panggung kontras; boneka harus kebaca sebagai siluet di depannya.
- Cahaya blencong dari atas-tengah: radial glow `BLENCONG_GOLD` → `KELIR_BRIGHT` → `KELIR_WARM` → `NIGHT_DEEP`.
- Bayangan boneka jatuh di layar kelir (cast shadow lembut, `withAlpha('INK_OUTLINE', ~0.25)`).
- Ornamen HUD: batik kawung & parang, timer di dalam siluet gunungan.
- Cek setiap screenshot juga di ukuran thumbnail 320×180.
