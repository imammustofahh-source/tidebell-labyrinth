// The tide: the signature pressure of the game. Water level rises on a
// timer, claims low-elevation cells first, and spreads through corridors
// from the harbour edge. Ringing a drowned bell shoves the level back down
// and holds it there while the note lasts. Flooded cells slow the player,
// feed the lamprey sentries, and — if the water is deep and the player
// lingers — cost hearts.

import { TIDE, clamp } from './config.js';
import { cellIndex, neighbours } from './pathfinding.js';

export function createTide(district, mazeIndex) {
  return {
    level: TIDE.startLevel,
    rate: TIDE.risePerSecond * district.tideRate * (1 + mazeIndex * 0.12),
    holdTimer: 0,
    surgeTimer: 0,
    surgeRate: 0,
    peakLevel: TIDE.startLevel,
    floodedCount: 0,
    warnedAt: -1,
    bellsRung: 0,
    totalPushback: 0,
  };
}

export function updateTide(tide, maze, dt, events) {
  if (tide.holdTimer > 0) {
    tide.holdTimer = Math.max(0, tide.holdTimer - dt);
  } else {
    let rise = tide.rate * dt;
    if (tide.surgeTimer > 0) {
      tide.surgeTimer = Math.max(0, tide.surgeTimer - dt);
      rise += tide.surgeRate * dt;
    }
    tide.level = Math.min(TIDE.maxLevel, tide.level + rise);
  }
  tide.peakLevel = Math.max(tide.peakLevel, tide.level);
  recomputeFlood(maze, tide);
  const warningBand = Math.floor(tide.level);
  if (tide.level > TIDE.warningLevel && warningBand > tide.warnedAt) {
    tide.warnedAt = warningBand;
    events.push({ kind: 'tide-warning', level: tide.level });
  }
  return tide;
}

export function recomputeFlood(maze, tide) {
  // A cell floods when the water level stands above its elevation and the
  // water can reach it: flood spreads from the maze edge through cells
  // below the level, so high ridges form dry islands exactly as charted.
  const { cols, rows } = maze;
  const flooded = maze.flooded;
  flooded.fill(0);
  const queue = [];
  for (let x = 0; x < cols; x += 1) {
    trySeed(maze, tide, x, 0, queue);
    trySeed(maze, tide, x, rows - 1, queue);
  }
  for (let y = 0; y < rows; y += 1) {
    trySeed(maze, tide, 0, y, queue);
    trySeed(maze, tide, cols - 1, y, queue);
  }
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    const cx = current % cols;
    const cy = Math.floor(current / cols);
    for (const next of neighbours(maze, cx, cy)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (flooded[idx]) continue;
      if (maze.elevation[idx] < tide.level) {
        flooded[idx] = 1;
        queue.push(idx);
      }
    }
  }
  let count = 0;
  for (let i = 0; i < flooded.length; i += 1) {
    if (flooded[i]) {
      count += 1;
      maze.floodDepth[i] = clamp(tide.level - maze.elevation[i], 0, 4);
    } else {
      maze.floodDepth[i] = 0;
    }
  }
  tide.floodedCount = count;
  tide.floodedPercent = Math.round((count / flooded.length) * 100);
  return count;
}

function trySeed(maze, tide, x, y, queue) {
  const idx = cellIndex(maze, x, y);
  if (maze.flooded[idx]) return;
  if (maze.elevation[idx] < tide.level + 0.6) {
    maze.flooded[idx] = 1;
    queue.push(idx);
  }
}

export function ringBellTide(tide, maze) {
  const before = tide.level;
  tide.level = Math.max(TIDE.startLevel, tide.level - TIDE.bellPushback);
  tide.holdTimer = TIDE.bellHoldSeconds;
  tide.bellsRung += 1;
  tide.totalPushback += before - tide.level;
  recomputeFlood(maze, tide);
  return before - tide.level;
}

export function surgeTide(tide, amount, seconds) {
  tide.surgeRate = amount / Math.max(0.1, seconds);
  tide.surgeTimer = seconds;
}

export function isFlooded(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
  return maze.flooded[cellIndex(maze, x, y)] === 1;
}

export function floodDepthAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return 0;
  return maze.floodDepth[cellIndex(maze, x, y)];
}

export function tideStateLabel(tide) {
  if (tide.holdTimer > 0) return 'HELD BY THE BELL';
  if (tide.surgeTimer > 0) return 'SURGING';
  if (tide.level < 1.5) return 'LOW WATER';
  if (tide.level < 3.5) return 'RISING';
  if (tide.level < 5.5) return 'HIGH WATER';
  if (tide.level < 7.5) return 'FLOOD';
  return 'THE DEEP ARRIVES';
}

export function tideForecast(tide, secondsAhead) {
  const hold = Math.min(tide.holdTimer, secondsAhead);
  const rising = Math.max(0, secondsAhead - hold);
  return Math.min(TIDE.maxLevel, tide.level + tide.rate * rising);
}

export function secondsUntilLevel(tide, targetLevel) {
  if (tide.level >= targetLevel) return 0;
  return tide.holdTimer + (targetLevel - tide.level) / tide.rate;
}
