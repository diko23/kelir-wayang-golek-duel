# kelir-wayang-golek-duel

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/diko23/kelir-wayang-golek-duel/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/diko23/kelir-wayang-golek-duel/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**KELIR — Wayang Golek Duel** is a local two-player fighting game where two carved wooden *wayang golek* puppets from West Java duel
on a *kelir* (shadow-play screen) lit by a hanging *blencong* oil lamp. Every puppet is moved the way a
real *dalang* moves it: a body rod (*cempurit*) planted in a banana trunk (*gebog*) and two arm rods
(*tuding*) that bend when the puppet strikes, blocks, or is knocked away.

Entry for the make.fun bounty
[Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

![Title screen](screenshots/01-title-select.png)

| Mid-fight: 3-hit combo | K.O. slow-motion |
|---|---|
| ![Arjuna lands a 3-hit combo](screenshots/02-midfight-clash.png) | ![K.O. slow-motion](screenshots/03-ko-dramatic.png) |
| **Amuk Dasamuka wave vs. a jump** | |
| ![Rahwana special while Arjuna jumps](screenshots/04-stage1-special.png) | |

All four screenshots are real renders of the game (`game/index.html?shot=1..4`), staged by running the
actual simulation with scripted inputs.

## Play

The game is a folder of static files with no build step and no dependencies. ES modules need an
HTTP origin, so serve `game/` with any static server and open it in desktop Chrome:

```bash
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

The judging harness files (`main.ts`, `vendor/makefun-game.ts`) come from the official make.fun kit.
The game makes **zero network requests**: the font, textures, and sounds are all local or generated in code.

### Controls

| | P1 Raden Arjuna | P2 Prabu Rahwana |
|---|---|---|
| Move | `A` / `D` | `←` / `→` |
| Jump | `W` | `↑` |
| Crouch | `S` | `↓` |
| Block | hold away from the opponent | hold away from the opponent |
| Light | `F` | `J` |
| Heavy | `G` | `K` |
| Special (50% meter) | `H` | `L` |

Menu: `W`/`S` or `↑`/`↓` to choose, `F`/`J`/`Enter` to start. `M` mutes the sound at any time.
At the end of a match, `R` starts a rematch and `Esc` returns to the menu.

**Modes:** `2P VERSUS` on one keyboard, or `1P VS DALANG` against the Dalang AI (in 1P you can use either key set).

### Rules

- Best of 3 rounds, 99 seconds per round. When time runs out, the higher remaining HP percentage wins; equal HP is a draw.
- Blocking takes 20% chip damage. Light attacks can be cancelled into Heavy or Special on contact,
  Heavy into Special. Combo damage scales 100% / 85% / 70% / 50%.
- The *sakti* meter fills when you attack, block, or get hit. A Special costs half of it.
- Crouching lowers the puppet into the banana trunk, so high punches pass overhead.

### Fighters

| | Raden Arjuna, *Satria Angin* | Prabu Rahwana, *Raksasa Bara* |
|---|---|---|
| Style | fast rushdown, long *tuding* pokes | heavy bruiser, wide hitboxes, big knockback |
| HP / walk speed | 100 / 290 px/s | 115 / 215 px/s |
| Light | Sabet Tuding (5f startup) | Pukul Tangan (7f) |
| Heavy | Tusuk Keris (10f) | Hantam Gada (14f) |
| Air | Tendang Selendang | Timpa Raksasa |
| Special | Panah Bayu: wind arrow projectile | Amuk Dasamuka: ground fire wave (jump over it) |

## Under the hood

Vanilla JavaScript ES modules and Canvas 2D at a fixed 960×540, no framework, no build step.

- **Data-driven combat** (`game/js/moves.js`): every move is a row of frame data (startup, active,
  recovery, damage, hitstun, blockstun, knockback, hit-stop, meter, hitbox). Tuning means editing numbers.
- **Fixed 60 Hz simulation** (`fighters.js`, `combat.js`): fighter state machine, 8-frame input buffer,
  hitbox/hurtbox, pushbox and corner pushback, combo scaling, Best-of-3 rounds. The simulation has no DOM
  access and is fully deterministic.
- **Juice** (`engine.js`): hit-stop, trauma-based screen shake, hit flash, pooled particles with petal and
  *cakra* hit-sparks at the contact point, 0.35× K.O. slow motion with a 1.08× zoom.
- **Procedural art** (`puppetRenderer.js`, `stageRenderer.js`, `hud.js`, `textures.js`): each puppet is built
  from 11 pivoted parts (cempurit, dodot, torso, shoulders, upper arms, forearms, hands, tuding, neck,
  carved head, crown) with forward-kinematics arms, wood-grain textures, and a cast shadow on the kelir.
  The HUD uses batik *kawung* and *parang* patterns and a *gunungan* timer badge.
  Everything draws from one locked 20-colour palette (`palette.js`).
- **Synthesised gamelan audio** (`audio.js`): Web Audio wood clacks, *kendang* thumps, *saron* notes in
  the slendro scale, and a gong for the K.O. No audio files.
- **Dalang AI** (`ai.js`): distance- and reaction-based opponent with a seeded RNG.
- **Screenshot mode** (`screenshotStage.js`): `?shot=1..4` renders a deterministic frame.

```text
game/
├── index.html, css/style.css, assets/fonts/   # Chakra Petch Bold (OFL), loaded locally
└── js/  main, engine, input, moves, fighters, combat, ai, palette, textures,
         stageRenderer, puppetRenderer, vfx, hud, audio, screenshotStage
tests/combat.test.mjs                          # node --test (Node 22)
```

### Tests

```bash
node --test tests/combat.test.mjs
```

The tests cover frame data, the state machine, hit/block/chip, combos, specials, pushboxes, K.O. and
time-out, Best-of-3, a full AI-vs-AI match, the engine flow and slow-motion timing, screenshot
determinism, and a check that every renderer uses only palette colours.

## Credits & license

- Code: [MIT](LICENSE).
- Font: [Chakra Petch](game/assets/fonts/OFL.txt) by The Chakra Petch Project Authors, SIL Open Font License 1.1.
- Arjuna and Rahwana are figures from the public-domain wayang tradition. All art and sound are
  generated in code for this game.

---

Try make.fun with referral code `dp969zqh`: https://make.fun?ref=dp969zqh
