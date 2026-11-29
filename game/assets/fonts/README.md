# Font lokal

`game/css/style.css` memuat `ChakraPetch-Bold.woff2` dari folder ini lewat `@font-face`.

- File font asli (Chakra Petch Bold, lisensi SIL Open Font License 1.1) **belum** ada di repo dan
  akan ditambahkan dikoo belakangan, bersama file lisensinya (`OFL.txt`).
- Selama file belum ada, browser memakai fallback font sistem dan mencatat 404 lokal untuk path ini.
- Jangan pernah memuat font dari CDN atau Google Fonts (aturan zero network request).
