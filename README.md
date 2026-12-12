[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/imammustofahh-source/tidebell-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/imammustofahh-source/tidebell-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# TIDEBELL LABYRINTH — ring the drowned bells to hold back the tide, or the flood seals the exit — 48 mazes · 12 districts · 9 sentries · 4 endings

A complete maze game for the browser: plain static files, no network, no
libraries. Open `game/index.html` (or run `node serve.ts` and visit
http://localhost:8080) and dive in.

## The game

The old harbour city drowned district by district, and the tide still rises
through its corridors on a timer. You are the bell-keeper. In each maze you
must **ring the drowned bells** — every bell shoves the water level back
down and holds it while the note lasts — until the **exit gate** unseals,
then run for the marked gate before the flood returns. Flooded corridors
slow you, deep water drowns you, and nine kinds of sentry patrol the dark.

- **48 seeded mazes across 12 districts**, each district with its own
  palette, maze-carving algorithm (recursive backtracker, Prim, Kruskal,
  Wilson), tide pressure and sentry roster. Progress, best times and best
  scores save to `localStorage`.
- **Fog-of-war chart** that fills in as you explore; the exit is always
  charted and flagged, worth finding but sealed until its bells are rung.
- **Every run is timed and step-counted**, with par time/steps, a score
  breakdown, and **4 escape ranks** from Driftwood Survivor to Bellkeeper
  of the Ninth Tide.
- **150–310 interactables per maze**: bells, gems of five kinds, colour
  keys and gates, torches that widen your lantern, six shrines (speed,
  light, gills, ward, mending, resonance), five trap kinds, chests with
  loot, lore scrolls, and paired portals.
- **9 sentry kinds with distinct brains**: wandering gulls that raise the
  alarm, corridor crabs, flood-swimming lampreys, light-stalking moths,
  charging embers, predictive scribes, bell-guarding wardens, ambushing
  herons, and the bellwraith of the deep.
- **24,258 combinatorial lore lines** — scrolls, bell inscriptions, tide
  warnings and keeper commentary assembled from fragment banks.
- **Synthesised WebAudio** throughout: bronze bell partials, chimes,
  splashes, and a slow harbour music loop. No audio files.
- Keyboard (WASD/arrows, Shift sprint) and mouse (hold to walk toward the
  cursor, click chart nodes and buttons). Pause, help and settings screens
  included.

## Screenshots

`shots.json` lists the four scenes: the district chart of all 48 mazes, a
mid-run flood in the Glasshouse Terraces, a deep Lighthouse Foundations run
with hunting sentries and a full satchel, and the escape ledger with the
full chart revealed. Reproduce any of them with `?shot=chart|tide|deep|ledger`.

## Layout

- `main.ts` + `vendor/` — the make.fun kit harness, unchanged; copies
  `game/` and `screenshots/` to the output and writes `dossier.json`.
- `game/index.html` — the page; loads `game/src/main.js` as an ES module.
- `game/src/` — the game, one system per file: `config`, `rng`, `districts`,
  `entities`, `mazegen` (four carving algorithms + placement), `tide`
  (flood simulation), `pathfinding` (A*, flow fields, line of sight),
  `state` (rules, sentry brains, scoring), `render` (playfield, fog chart,
  HUD, spec footer), `screens` (chart, ledger, pause/help/settings),
  `lore`, `audio`, `particles`, `input`, `shots`.
- `screenshots/` — the four JPEGs, each under 256 KiB.

Verify the hand-in locally with
`mkdir -p /tmp/out && MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts`.
