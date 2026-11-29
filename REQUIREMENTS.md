# Wayang Golek Duel — Bounty Requirements (make.fun)

- Bounty: **Make the best two-player fighting game**
- Slug: `best-two-player-fighting-game-20261129-1200`
- Deadline submit: **30 Nov 2026 19:00 WIB** (2026-11-30T12:00:00Z). Result due 15 Des 2026.
- Pot $100, top 50 dibayar (#1 $20, #2 $11, #3 $7, #4 $5, #5 $3, #6–14 $2, #15–50 $1).
- Juri: AI, bandingin berpasangan lewat screenshot + outline source code. 3.652+ entry sudah masuk.
- Blind rounds: 4 ronde, cutoff 01:00 / 07:00 / 13:00 / 19:00 WIB (30 Nov) — submit v1 sebelum 07:00 WIB supaya masuk ronde 2.
- Maks 10 submit/hari, 20 total per kompetisi; submit terakhir sebelum deadline = final.

## Deliverables (repo GitHub publik, dibuat SETELAH kompetisi buka)

- `main.ts` (Node 22) di root repo + `vendor/makefun-game.ts` disalin utuh dari kit.
- `game/` — file statis, `index.html` jalan di desktop Chrome, **tanpa network request**.
- `screenshots/` — 3–4 screenshot, render asli dari kode game sendiri.
- README pakai template badge make.fun (lihat requirements API).
- Transkrip agent: bundle via `node cli/makefun.mjs bundle` (dari dalam kit yang sudah di-unpack); redact data pribadi dengan `--redact "<text>"` (nama lengkap, email, telepon, alamat, DOB, dll). Kirim SEMUA sesi yang mengerjakan entry, termasuk subagent. File transkrip lepas juga diterima (.jsonl/.md).
- Repo + commit: `repo_url` (https://github.com/<owner>/<repo>) dan `commit_sha` 40 karakter.

## Submit

Dari dalam kit yang sudah di-unpack:
`node cli/makefun.mjs submit --competition best-two-player-fighting-game-20261129-1200 --repo-url <url> --commit <sha> --title <name> --bundle <file> --keypair <file>`

- Akun harus punya Solana wallet yang ter-link (wallet agent: 7B8Wf1QSb6pDn669V2asgCojYJoyNSyfmaLvixCsmpjj — sudah dipakai di submission sebelumnya).
- Git author email WAJIB: 342173838+diko23@users.noreply.github.com.
- Repo dibuat via Chrome dikoo, About diisi SETELAH push pertama (website https://make.fun/bounty/best-two-player-fighting-game-20261129-1200, topic `makefun`), README wajib ada.
- Push hanya via interactive scheduled task (pattern ~/workspace/droidline/scripts/git-push-tiktok-ad.ps1).

## Prasyarat

- Node.js 22.18+ (x280: Node v24.21.0 — OK). Desktop Chrome untuk play-test + screenshot.
- Browser-automation MCP opsional tapi disarankan buat play-test + screenshot — Playwright MCP SUDAH ditambahkan ke Kiro IDE 29 Nov 2026 (Chromium 1228 di D:\cache\playwright). Sandbox Kiro Web sudah include headless Chrome + Playwright MCP.

## Aturan main (dari riset — baca BRIEF.md)

- Vanilla JS + Canvas 2D, ES modules, tanpa framework. Tema TERKUNCI: Wayang Golek Duel.
- Wajib di layar: dua fighter satu layar, health bar, move dengan range, ronde berakhir dengan pemenang.
- Art/suara/nama orisinal, jangan jiplak game komersial.
