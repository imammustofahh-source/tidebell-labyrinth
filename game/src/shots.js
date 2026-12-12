// Screenshot scenes behind ?shot=chart|tide|deep|ledger. Each scene builds a
// real run through the game's own systems — a generated maze, explored fog,
// a risen tide, rung bells, collected gems, hunting sentries, a finished
// ledger — then freezes it for the camera, so every frame is a true state
// of the game and the same seed always gives the same picture.

import { startRun, revealAround, finishRun, SCREEN } from './state.js';
import { findPath } from './pathfinding.js';
import { recomputeFlood } from './tide.js';

function exploreAlongRoute(game, fraction, radius = 3) {
  const run = game.run;
  const maze = run.maze;
  const path = findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, {
    ignoreGates: true,
  });
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i += 4) {
    revealAround(game, path[i].x, path[i].y, radius);
  }
  const spot = path[Math.min(upto, path.length - 1)] || maze.start;
  revealAround(game, spot.x, spot.y, radius + 1);
  return { spot, path };
}

function placePlayer(game, cell) {
  const maze = game.run.maze;
  const occupied = (c) => maze.bells.some((b) => b.x === c.x && b.y === c.y)
    || maze.gates.some((g) => g.x === c.x && g.y === c.y);
  if (occupied(cell)) {
    const options = [
      { x: cell.x + 2, y: cell.y }, { x: cell.x - 2, y: cell.y },
      { x: cell.x, y: cell.y + 2 }, { x: cell.x, y: cell.y - 2 },
      { x: cell.x + 3, y: cell.y + 1 },
    ].filter((c) => c.x > 0 && c.y > 0 && c.x < maze.cols - 1 && c.y < maze.rows - 1 && !occupied(c));
    if (options.length > 0) cell = options[0];
  }
  const run = game.run;
  run.player.x = cell.x + 0.5;
  run.player.y = cell.y + 0.5;
  run.player.cellX = cell.x;
  run.player.cellY = cell.y;
  run.camera.x = run.player.x;
  run.camera.y = run.player.y;
  run.lastCellKey = `${cell.x},${cell.y}`;
}

function collectGems(game, count) {
  const run = game.run;
  let taken = 0;
  for (const gem of run.maze.gems) {
    if (taken >= count) break;
    if (run.explored[gem.y * run.maze.cols + gem.x]) {
      gem.taken = true;
      taken += 1;
    }
  }
  run.gemsCollected = taken;
  return taken;
}

function ringBells(game, count) {
  const run = game.run;
  run.maze.bells.slice(0, count).forEach((bell) => {
    bell.rung = true;
    revealAround(game, bell.x, bell.y, 3);
  });
  run.bellsRung = count;
  run.exitUnlocked = count >= run.maze.bellsRequired;
}

function setTide(game, level) {
  const run = game.run;
  run.tide.level = level;
  run.tide.peakLevel = level + 0.8;
  recomputeFlood(run.maze, run.tide);
}

function seedProgress(game, completedCount) {
  game.progress.completed = [];
  game.progress.records = {};
  const ranks = ['Lantern Runner', 'Tidewarden', 'Bellkeeper of the Ninth Tide'];
  for (let i = 0; i < completedCount; i += 1) {
    game.progress.completed.push(i);
    game.progress.records[i] = {
      time: 82 + ((i * 37) % 150),
      steps: 190 + ((i * 53) % 320),
      bells: 2 + (i % 4),
      gems: 14 + ((i * 7) % 30),
      score: 1300 + ((i * 211) % 1800),
      rankName: ranks[i % ranks.length],
    };
  }
}

function quiet(game) {
  game.banner = null;
  game.bannerTimer = 0;
  game.toast = null;
  game.toastTimer = 0;
  game.shake = 0;
}

export function applyShot(game, shot) {
  if (shot === 'chart') {
    seedProgress(game, 17);
    startRun(game, 4, 1);
    const { spot } = exploreAlongRoute(game, 0.4);
    placePlayer(game, spot);
    ringBells(game, 2);
    collectGems(game, 16);
    setTide(game, 3.4);
    game.run.timer = 104;
    game.run.steps = 238;
    game.chartCursor = { district: 4, maze: 1 };
    game.screen = SCREEN.CHART;
    game.time = 12.5;
    quiet(game);
    return true;
  }
  if (shot === 'tide') {
    seedProgress(game, 9);
    startRun(game, 2, 1);
    const { spot } = exploreAlongRoute(game, 0.58);
    placePlayer(game, spot);
    ringBells(game, 2);
    collectGems(game, 19);
    setTide(game, 5.6);
    const run = game.run;
    run.timer = 97;
    run.steps = 214;
    run.score = 1245;
    run.player.hearts = 3;
    run.buffs.lantern = 18;
    run.inventory = [
      { label: 'Brass Key', color: '#d9a441', kind: 'key' },
      { label: 'a smuggler\'s chart', color: '#d9a441', kind: 'loot' },
    ];
    run.log = [
      'Fernlight bell rung. The flood steps back like a scolded dog.',
      'Water is shouldering through the low corridors.',
      'Sea glass, polished by a patient ocean.',
    ];
    game.toast = 'The tide is past the second mark on the chapel door — one more bell will seal the gate open.';
    game.toastTimer = 99;
    game.banner = null;
    game.bannerTimer = 0;
    game.time = 31.25;
    return true;
  }
  if (shot === 'deep') {
    seedProgress(game, 41);
    startRun(game, 10, 2);
    const { spot } = exploreAlongRoute(game, 0.74);
    placePlayer(game, spot);
    ringBells(game, 4);
    collectGems(game, 34);
    setTide(game, 5.9);
    const run = game.run;
    run.timer = 188;
    run.steps = 407;
    run.score = 2340;
    run.player.hearts = 4;
    run.buffs = { swift: 14, gills: 19, ward: 9 };
    run.inventory = [
      { label: 'Pearl Key', color: '#f2ead8', kind: 'key' },
      { label: 'a string of drowned pearls', color: '#d9a441', kind: 'loot' },
      { label: 'Gills', color: '#4dc9a8', kind: 'shrine' },
      { label: 'eel-skin boots', color: '#d9a441', kind: 'loot' },
    ];
    run.log = [
      'The Turning Dark: four bells answered, one still drowned.',
      'A shape crosses the junction ahead, unhurried.',
      'Gills, briefly. Flooded corridors no longer slow you.',
    ];
    // Bring three sentries into frame, hunting.
    const offsets = [[-4, -2], [3, -3], [4, 2]];
    run.maze.sentries.slice(0, 3).forEach((sentry, i) => {
      const cx = Math.max(1, Math.min(run.maze.cols - 2, spot.x + offsets[i][0]));
      const cy = Math.max(1, Math.min(run.maze.rows - 2, spot.y + offsets[i][1]));
      sentry.x = cx;
      sentry.y = cy;
      sentry.px = cx + 0.5;
      sentry.py = cy + 0.5;
      sentry.state = 'hunt';
      revealAround(game, cx, cy, 2);
    });
    game.toast = 'Shrine of Gills — flooded corridors no longer slow you. The last bell is close.';
    game.toastTimer = 99;
    game.banner = null;
    game.bannerTimer = 0;
    game.time = 47.75;
    return true;
  }
  if (shot === 'ledger') {
    seedProgress(game, 47);
    startRun(game, 11, 3);
    const run = game.run;
    exploreAlongRoute(game, 1, 4);
    for (let i = 0; i < run.explored.length; i += 1) {
      if (!run.explored[i]) {
        run.explored[i] = 1;
        run.exploredCount += 1;
      }
    }
    placePlayer(game, run.maze.exit);
    ringBells(game, run.maze.bellsRequired);
    collectGems(game, 999);
    run.gemsCollected = Math.min(run.maze.gems.length, 41);
    setTide(game, 2.1);
    run.timer = 214.4;
    run.steps = 486;
    run.score = 1680;
    run.player.hearts = 4;
    run.damageTaken = 1;
    run.catches = 1;
    run.scrollsRead = 7;
    run.chestsOpened = 4;
    run.shrinesUsed = 3;
    run.portalsUsed = 2;
    run.torchesLit = 11;
    finishRun(game, true);
    game.time = 63.5;
    quiet(game);
    return true;
  }
  return false;
}
