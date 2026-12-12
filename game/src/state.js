// Game state and rules: the campaign progress, a single maze run (timed and
// step-counted, as the brief demands), player movement with wall collision,
// every interaction (bells, gems, keys, gates, torches, shrines, traps,
// chests, scrolls, portals), sentry brains, buffs, hearts, score and the
// four escape ranks. Rendering reads this state; it never writes to it.

import {
  PLAYER, SCORING, SAVE_KEY, SETTINGS_KEY, DEFAULT_SETTINGS,
  clamp, rankForScore,
} from './config.js';
import { Rng } from './rng.js';
import { districtAt, mazeName, mazeGlobalIndex } from './districts.js';
import { generateMaze } from './mazegen.js';
import { createTide, updateTide, ringBellTide, surgeTide, isFlooded, floodDepthAt } from './tide.js';
import { findPath, hasLineOfSight, cellIndex, neighbours } from './pathfinding.js';
import { sentryType, CHEST_LOOT, SHRINE_KINDS, TRAP_KINDS } from './entities.js';
import { scrollText, bellLine, tideWarning, commentary, escapeLine } from './lore.js';
import { ParticleSystem } from './particles.js';

export const SCREEN = {
  CHART: 'chart',
  PLAY: 'play',
  PAUSE: 'pause',
  HELP: 'help',
  SETTINGS: 'settings',
  LEDGER: 'ledger',
  DEFEAT: 'defeat',
};

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { /* storage unavailable: defaults are fine */ }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch { /* ignore */ }
}

export function loadProgress() {
  const fresh = { completed: [], records: {}, totalEscapes: 0, totalBells: 0 };
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...fresh, ...parsed };
    }
  } catch { /* ignore */ }
  return fresh;
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch { /* ignore */ }
}

export function createGame() {
  const settings = loadSettings();
  return {
    screen: SCREEN.CHART,
    previousScreen: SCREEN.CHART,
    settings,
    progress: loadProgress(),
    chartCursor: { district: 0, maze: 0 },
    run: null,
    ledger: null,
    toast: null,
    toastTimer: 0,
    banner: null,
    bannerTimer: 0,
    hintIndex: 0,
    time: 0,
    shake: 0,
    particles: new ParticleSystem(),
    rng: new Rng(Date.now() % 2147483647),
    events: [],
  };
}

export function startRun(game, districtIndex, mazeIndex) {
  const maze = generateMaze(districtIndex, mazeIndex);
  const district = districtAt(districtIndex);
  const tide = createTide(district, mazeIndex);
  const run = {
    districtIndex,
    mazeIndex,
    district,
    maze,
    tide,
    player: {
      x: maze.start.x + 0.5,
      y: maze.start.y + 0.5,
      cellX: maze.start.x,
      cellY: maze.start.y,
      facing: 1,
      moving: false,
      walkPhase: 0,
      hearts: PLAYER.startHearts,
      invulnerable: 0,
      drownTimer: 0,
      distanceWalked: 0,
      lastStepAt: 0,
    },
    camera: { x: maze.start.x, y: maze.start.y },
    explored: new Uint8Array(maze.cols * maze.rows),
    exploredCount: 0,
    timer: 0,
    steps: 0,
    score: 0,
    bellsRung: 0,
    gemsCollected: 0,
    keysHeld: [],
    inventory: [],
    buffs: {},
    damageTaken: 0,
    catches: 0,
    scrollsRead: 0,
    chestsOpened: 0,
    shrinesUsed: 0,
    portalsUsed: 0,
    torchesLit: 0,
    exitUnlocked: false,
    finished: false,
    log: [],
    lastCellKey: '',
    portalCooldown: 0,
    trapCooldown: 0,
  };
  game.run = run;
  game.screen = SCREEN.PLAY;
  game.particles.clear();
  revealAround(game, run.player.cellX, run.player.cellY, revealRadius(run));
  pushLog(game, commentary('start', game.rng));
  showBanner(game, `${district.name} — ${mazeName(districtIndex, mazeIndex)}`,
    `Ring ${maze.bellsRequired} bells to unlock the exit gate`);
  game.events.push({ kind: 'run-start' });
  return run;
}

export function revealRadius(run) {
  let radius = PLAYER.revealRadius;
  if (run.buffs.lantern > 0) radius += 2;
  radius += Math.min(2, Math.floor(run.torchesLit / 6));
  return radius;
}

export function revealAround(game, cx, cy, radius) {
  const run = game.run;
  const maze = run.maze;
  for (let y = cy - radius; y <= cy + radius; y += 1) {
    for (let x = cx - radius; x <= cx + radius; x += 1) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) > radius + 0.4) continue;
      const idx = cellIndex(maze, x, y);
      if (!run.explored[idx]) {
        run.explored[idx] = 1;
        run.exploredCount += 1;
      }
    }
  }
}

export function exploredPercent(run) {
  return Math.round((run.exploredCount / (run.maze.cols * run.maze.rows)) * 100);
}

export function pushLog(game, text) {
  if (!game.run) return;
  game.run.log.unshift(text);
  if (game.run.log.length > 6) game.run.log.length = 6;
}

export function showToast(game, text, seconds = 4.2) {
  game.toast = text;
  game.toastTimer = seconds;
}

export function showBanner(game, title, subtitle, seconds = 3.4) {
  game.banner = { title, subtitle };
  game.bannerTimer = seconds;
}

function addScore(game, points, x, y, label) {
  const run = game.run;
  run.score += points;
  if (label) game.particles.floater(x, y - 0.4, label, '#ffd97a');
}

function addBuff(run, buff, duration) {
  run.buffs[buff] = Math.max(run.buffs[buff] || 0, duration);
}

function wallSegmentsAround(maze, x, y) {
  const segments = [];
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let j = cy - 1; j <= cy + 1; j += 1) {
    for (let i = cx - 1; i <= cx + 1; i += 1) {
      if (i < 0 || j < 0 || i >= maze.cols || j >= maze.rows) continue;
      const walls = maze.walls[cellIndex(maze, i, j)];
      if (walls & 1) segments.push([i, j, i + 1, j]);
      if (walls & 4) segments.push([i, j + 1, i + 1, j + 1]);
      if (walls & 8) segments.push([i, j, i, j + 1]);
      if (walls & 2) segments.push([i + 1, j, i + 1, j + 1]);
    }
  }
  for (const gate of maze.gates) {
    if (gate.open) continue;
    if (Math.abs(gate.x - cx) <= 1 && Math.abs(gate.y - cy) <= 1) {
      segments.push([gate.x, gate.y, gate.x + 1, gate.y]);
      segments.push([gate.x, gate.y + 1, gate.x + 1, gate.y + 1]);
      segments.push([gate.x, gate.y, gate.x, gate.y + 1]);
      segments.push([gate.x + 1, gate.y, gate.x + 1, gate.y + 1]);
    }
  }
  return segments;
}

function collides(maze, x, y, radius) {
  for (const [x1, y1, x2, y2] of wallSegmentsAround(maze, x, y)) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq === 0 ? 0 : ((x - x1) * dx + (y - y1) * dy) / lengthSq;
    t = clamp(t, 0, 1);
    const closestX = x1 + t * dx;
    const closestY = y1 + t * dy;
    if (Math.hypot(x - closestX, y - closestY) < radius) return true;
  }
  return false;
}

export function playerSpeed(run) {
  let speed = PLAYER.baseSpeed / 34;
  const flooded = isFlooded(run.maze, run.player.cellX, run.player.cellY);
  if (flooded && !(run.buffs.gills > 0)) speed *= PLAYER.wadeSpeedFactor;
  if (run.buffs.swift > 0) speed *= 1.35;
  if (run.buffs.slow > 0) speed *= 0.45;
  return speed;
}

function movePlayer(game, input, dt) {
  const run = game.run;
  const player = run.player;
  let dx = input.moveX;
  let dy = input.moveY;
  const length = Math.hypot(dx, dy);
  player.moving = length > 0.05;
  if (!player.moving) return;
  dx /= length;
  dy /= length;
  if (Math.abs(dx) > Math.abs(dy)) player.facing = dx > 0 ? 1 : 3;
  else player.facing = dy > 0 ? 2 : 0;
  let speed = playerSpeed(run);
  if (input.sprint) speed *= PLAYER.sprintFactor;
  if (run.buffs.slide > 0) {
    dx = player.slideDx ?? dx;
    dy = player.slideDy ?? dy;
    speed *= 1.25;
  } else {
    player.slideDx = dx;
    player.slideDy = dy;
  }
  const radius = 0.3;
  const stepX = dx * speed * dt;
  const stepY = dy * speed * dt;
  const beforeX = player.x;
  const beforeY = player.y;
  if (!collides(run.maze, player.x + stepX, player.y, radius)) player.x += stepX;
  if (!collides(run.maze, player.x, player.y + stepY, radius)) player.y += stepY;
  const moved = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.distanceWalked += moved;
  player.walkPhase += moved * 6;
  const newSteps = Math.floor(player.distanceWalked);
  if (newSteps > run.steps) {
    run.steps = newSteps;
    game.events.push({
      kind: 'step',
      inWater: isFlooded(run.maze, player.cellX, player.cellY),
    });
    if (isFlooded(run.maze, player.cellX, player.cellY) && Math.random() < 0.4) {
      game.particles.spray(player.x, player.y + 0.25, 3);
    }
  }
  player.cellX = clamp(Math.floor(player.x), 0, run.maze.cols - 1);
  player.cellY = clamp(Math.floor(player.y), 0, run.maze.rows - 1);
}

function interact(game) {
  const run = game.run;
  const maze = run.maze;
  const player = run.player;
  const cx = player.cellX;
  const cy = player.cellY;
  const cellKey = `${cx},${cy}`;
  const enteredNewCell = cellKey !== run.lastCellKey;
  if (enteredNewCell) {
    run.lastCellKey = cellKey;
    revealAround(game, cx, cy, revealRadius(run));
  }

  for (const gem of maze.gems) {
    if (!gem.taken && gem.x === cx && gem.y === cy) {
      gem.taken = true;
      run.gemsCollected += 1;
      addScore(game, gem.value, cx + 0.5, cy + 0.5, `+${gem.value}`);
      game.particles.burst(cx + 0.5, cy + 0.5, 10, gem.color, 1.8, 0.6, 2.4);
      game.events.push({ kind: 'gem' });
      if (run.gemsCollected % 12 === 0) pushLog(game, commentary('gem', game.rng));
    }
  }

  for (const bell of maze.bells) {
    if (!bell.rung && Math.abs(bell.x - cx) + Math.abs(bell.y - cy) <= 1
      && Math.hypot(bell.x + 0.5 - player.x, bell.y + 0.5 - player.y) < 1.05) {
      ringBell(game, bell);
    }
  }

  for (const key of maze.keys) {
    if (!key.taken && key.x === cx && key.y === cy) {
      key.taken = true;
      run.keysHeld.push(key.colorId);
      run.inventory.push({ label: key.name, color: key.color, kind: 'key' });
      addScore(game, SCORING.key, cx + 0.5, cy + 0.5, key.name);
      pushLog(game, commentary('key', game.rng));
      game.events.push({ kind: 'key' });
    }
  }

  for (const gate of maze.gates) {
    if (gate.open) continue;
    const near = Math.abs(gate.x - cx) + Math.abs(gate.y - cy) <= 1;
    if (near && run.keysHeld.includes(gate.colorId)) {
      gate.open = true;
      run.keysHeld = run.keysHeld.filter((id) => id !== gate.colorId);
      run.inventory = run.inventory.filter((item) => item.label !== `${capitalise(gate.colorId)} Key`);
      addScore(game, 40, gate.x + 0.5, gate.y + 0.5, 'Gate open');
      game.particles.burst(gate.x + 0.5, gate.y + 0.5, 16, gate.color, 2, 0.8, 3);
      pushLog(game, commentary('gate', game.rng));
      game.events.push({ kind: 'gate' });
    } else if (near && enteredNewCell) {
      showToast(game, `A ${gate.colorId} gate. It wants its ${gate.colorId} key.`, 2.6);
    }
  }

  for (const torch of maze.torches) {
    if (!torch.lit && Math.abs(torch.x - cx) + Math.abs(torch.y - cy) <= 1) {
      torch.lit = true;
      run.torchesLit += 1;
      addScore(game, SCORING.torch, torch.x + 0.5, torch.y + 0.5, null);
      game.particles.embers(torch.x + 0.5, torch.y + 0.4, 8);
      revealAround(game, torch.x, torch.y, 3);
    }
  }

  for (const shrine of maze.shrines) {
    if (!shrine.used && shrine.x === cx && shrine.y === cy) {
      useShrine(game, shrine);
    }
  }

  for (const chest of maze.chests) {
    if (!chest.opened && chest.x === cx && chest.y === cy) {
      openChest(game, chest);
    }
  }

  for (const scroll of maze.scrolls) {
    if (!scroll.read && scroll.x === cx && scroll.y === cy) {
      scroll.read = true;
      run.scrollsRead += 1;
      addScore(game, SCORING.scroll, cx + 0.5, cy + 0.5, 'Scroll');
      showToast(game, scrollText(scroll.loreSeed), 6.5);
      game.events.push({ kind: 'scroll' });
    }
  }

  if (run.portalCooldown <= 0) {
    for (const portal of maze.portals) {
      if (portal.x === cx && portal.y === cy) {
        player.x = portal.mateX + 0.5;
        player.y = portal.mateY + 0.5;
        player.cellX = portal.mateX;
        player.cellY = portal.mateY;
        run.lastCellKey = `${portal.mateX},${portal.mateY}`;
        run.portalCooldown = 1.2;
        run.portalsUsed += 1;
        addScore(game, SCORING.portal, player.x, player.y, 'Portal');
        game.particles.motes(player.x, player.y, '#a678e8', 22);
        game.particles.ring(player.x, player.y, '#a678e8', 1.6, 0.7);
        revealAround(game, player.cellX, player.cellY, revealRadius(run));
        pushLog(game, commentary('portal', game.rng));
        game.events.push({ kind: 'portal' });
        break;
      }
    }
  }

  if (enteredNewCell && run.trapCooldown <= 0) {
    for (const trap of maze.traps) {
      if (!trap.sprung && trap.x === cx && trap.y === cy) {
        springTrap(game, trap);
        break;
      }
    }
  }

  if (cx === maze.exit.x && cy === maze.exit.y) {
    if (run.exitUnlocked) {
      finishRun(game, true);
    } else if (enteredNewCell) {
      const remaining = maze.bellsRequired - run.bellsRung;
      showToast(game, `The exit gate is sealed by the tide. Ring ${remaining} more bell${remaining === 1 ? '' : 's'}.`, 3.4);
      game.events.push({ kind: 'locked' });
    }
  }
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function ringBell(game, bell) {
  const run = game.run;
  bell.rung = true;
  run.bellsRung += 1;
  const pushback = ringBellTide(run.tide, run.maze);
  addScore(game, SCORING.bell, bell.x + 0.5, bell.y + 0.5, `Bell ${run.bellsRung}/${run.maze.bellsRequired}`);
  game.particles.ring(bell.x + 0.5, bell.y + 0.5, '#ffd97a', 4.2, 1.4);
  game.particles.burst(bell.x + 0.5, bell.y + 0.3, 26, '#ffd97a', 2.6, 1, 3);
  game.shake = Math.max(game.shake, 0.35);
  pushLog(game, `${bell.name} rung. ${bellLine(game.rng)}`);
  showToast(game, `${bell.name} — the tide falls back ${pushback.toFixed(1)} marks and holds.`, 3.6);
  game.events.push({ kind: 'bell' });
  if (!run.exitUnlocked && run.bellsRung >= run.maze.bellsRequired) {
    run.exitUnlocked = true;
    showBanner(game, 'THE EXIT GATE IS OPEN', 'Run for the marked gate before the tide returns');
    pushLog(game, 'The exit gate grinds open somewhere in the deep.');
    game.events.push({ kind: 'unlock' });
    revealAround(game, run.maze.exit.x, run.maze.exit.y, 2);
  }
}

function useShrine(game, shrine) {
  const run = game.run;
  shrine.used = true;
  run.shrinesUsed += 1;
  const kind = SHRINE_KINDS.find((entry) => entry.id === shrine.kind);
  addScore(game, SCORING.shrine, shrine.x + 0.5, shrine.y + 0.5, shrine.name);
  game.particles.burst(shrine.x + 0.5, shrine.y + 0.5, 20, shrine.color, 2, 1, 3);
  game.particles.ring(shrine.x + 0.5, shrine.y + 0.5, shrine.color, 2, 0.9);
  if (kind.buff === 'heart') {
    run.player.hearts = Math.min(PLAYER.maxHearts, run.player.hearts + 1);
  } else if (kind.buff === 'resonance') {
    ringBellTide(run.tide, run.maze);
  } else {
    addBuff(run, kind.buff, kind.duration);
  }
  run.inventory.push({ label: shrine.name.replace('Shrine of ', ''), color: shrine.color, kind: 'shrine' });
  showToast(game, kind.message, 3.6);
  pushLog(game, commentary('shrine', game.rng));
  game.events.push({ kind: 'shrine' });
}

function openChest(game, chest) {
  const run = game.run;
  chest.opened = true;
  run.chestsOpened += 1;
  const loot = CHEST_LOOT[chest.lootIndex % CHEST_LOOT.length];
  addScore(game, loot.score, chest.x + 0.5, chest.y + 0.5, `+${loot.score}`);
  if (loot.gems) run.gemsCollected += loot.gems;
  if (loot.hearts) run.player.hearts = Math.min(PLAYER.maxHearts, run.player.hearts + loot.hearts);
  if (loot.lantern) addBuff(run, 'lantern', loot.lantern);
  if (loot.swift) addBuff(run, 'swift', loot.swift);
  if (loot.reveal) {
    const cells = neighbours(run.maze, chest.x, chest.y);
    revealAround(game, chest.x, chest.y, 7);
    void cells;
  }
  run.inventory.push({ label: loot.label, color: '#d9a441', kind: 'loot' });
  game.particles.confetti(chest.x + 0.5, chest.y + 0.5, ['#ffd97a', '#6fd3f2', '#e87fa8']);
  showToast(game, `The chest holds ${loot.label}.`, 3.6);
  pushLog(game, commentary('chest', game.rng));
  game.events.push({ kind: 'chest' });
}

function springTrap(game, trap) {
  const run = game.run;
  trap.sprung = true;
  trap.revealed = true;
  run.trapCooldown = 0.8;
  const kind = TRAP_KINDS.find((entry) => entry.id === trap.kind);
  showToast(game, kind.message, 3.2);
  game.particles.burst(trap.x + 0.5, trap.y + 0.5, 12, trap.color, 2, 0.7, 2.6);
  game.events.push({ kind: 'trap' });
  if (kind.effect === 'slow') addBuff(run, 'slow', kind.duration);
  if (kind.effect === 'slide') addBuff(run, 'slide', kind.duration);
  if (kind.effect === 'tide') surgeTide(run.tide, 0.8, 4);
  if (kind.effect === 'alert') alertSentries(game, 12);
  if (kind.effect === 'damage') hurtPlayer(game, kind.damage, 'urchins');
}

export function alertSentries(game, radius) {
  const run = game.run;
  for (const sentry of run.maze.sentries) {
    const distance = Math.hypot(sentry.x - run.player.cellX, sentry.y - run.player.cellY);
    if (distance <= radius) {
      sentry.alertTimer = 6;
      sentry.lastSeenX = run.player.cellX;
      sentry.lastSeenY = run.player.cellY;
      sentry.state = 'hunt';
      sentry.repathTimer = 0;
    }
  }
}

export function hurtPlayer(game, damage, cause) {
  const run = game.run;
  const player = run.player;
  if (player.invulnerable > 0 || run.buffs.ward > 0 || run.finished) return false;
  player.hearts -= damage;
  run.damageTaken += damage;
  player.invulnerable = PLAYER.invulnerableSeconds;
  game.shake = Math.max(game.shake, 0.6);
  game.particles.burst(player.x, player.y, 18, '#e4573d', 2.6, 0.8, 3);
  game.events.push({ kind: 'hurt' });
  if (player.hearts <= 0) {
    finishRun(game, false, cause);
    return true;
  }
  // The sentry escorts you back to the start (or the last dry shrine).
  player.x = run.maze.start.x + 0.5;
  player.y = run.maze.start.y + 0.5;
  player.cellX = run.maze.start.x;
  player.cellY = run.maze.start.y;
  run.lastCellKey = `${player.cellX},${player.cellY}`;
  surgeTide(run.tide, 0.35, 3);
  showToast(game, `${commentary('hurt', game.rng)} Hearts left: ${player.hearts}.`, 3.6);
  pushLog(game, commentary('hurt', game.rng));
  return true;
}

function sentryTarget(game, sentry, type) {
  const run = game.run;
  const maze = run.maze;
  const player = run.player;
  const distanceToPlayer = Math.hypot(sentry.x - player.cellX, sentry.y - player.cellY);
  const seesPlayer = distanceToPlayer <= type.sight
    && hasLineOfSight(maze, sentry.x, sentry.y, player.cellX, player.cellY);
  if (seesPlayer) {
    sentry.lastSeenX = player.cellX;
    sentry.lastSeenY = player.cellY;
    sentry.alertTimer = 5;
    if (type.alertRadius > 0) alertSentries(game, type.alertRadius);
  }
  const hunting = sentry.alertTimer > 0 && sentry.lastSeenX >= 0;

  switch (type.brain) {
    case 'guard': {
      if (hunting) return { x: sentry.lastSeenX, y: sentry.lastSeenY, state: 'hunt' };
      const bell = maze.bells
        .filter((entry) => !entry.rung)
        .sort((a, b) => Math.hypot(a.x - sentry.x, a.y - sentry.y)
          - Math.hypot(b.x - sentry.x, b.y - sentry.y))[0];
      if (bell) return { x: bell.x, y: bell.y, state: 'guard' };
      return { x: maze.exit.x, y: maze.exit.y, state: 'guard' };
    }
    case 'predictor': {
      if (hunting) {
        const aheadX = clamp(player.cellX + (player.facing === 1 ? 4 : player.facing === 3 ? -4 : 0), 0, maze.cols - 1);
        const aheadY = clamp(player.cellY + (player.facing === 2 ? 4 : player.facing === 0 ? -4 : 0), 0, maze.rows - 1);
        return { x: aheadX, y: aheadY, state: 'hunt' };
      }
      return wanderTarget(game, sentry);
    }
    case 'ambusher': {
      if (distanceToPlayer <= 4.5 || hunting) {
        return { x: player.cellX, y: player.cellY, state: 'strike' };
      }
      return { x: sentry.homeX, y: sentry.homeY, state: 'wait' };
    }
    case 'charger': {
      if (seesPlayer && (sentry.x === player.cellX || sentry.y === player.cellY)) {
        return { x: player.cellX, y: player.cellY, state: 'charge' };
      }
      if (hunting) return { x: sentry.lastSeenX, y: sentry.lastSeenY, state: 'hunt' };
      return wanderTarget(game, sentry);
    }
    case 'stalker': {
      if (distanceToPlayer <= type.sight + 3) {
        return { x: player.cellX, y: player.cellY, state: 'stalk' };
      }
      return wanderTarget(game, sentry);
    }
    case 'hunter': {
      if (hunting || seesPlayer) return { x: player.cellX, y: player.cellY, state: 'hunt' };
      return wanderTarget(game, sentry);
    }
    case 'patrol': {
      if (hunting && distanceToPlayer <= type.sight + 2) {
        return { x: sentry.lastSeenX, y: sentry.lastSeenY, state: 'hunt' };
      }
      const options = neighbours(maze, sentry.x, sentry.y);
      if (options.length === 0) return { x: sentry.x, y: sentry.y, state: 'patrol' };
      const straight = options.find((option) => option.dir === sentry.facing);
      const choice = straight && game.rng.chance(0.72) ? straight : game.rng.pick(options);
      sentry.facing = choice.dir;
      return { x: choice.x, y: choice.y, state: 'patrol' };
    }
    case 'wander':
    default: {
      if (hunting) return { x: sentry.lastSeenX, y: sentry.lastSeenY, state: 'hunt' };
      return wanderTarget(game, sentry);
    }
  }
}

function wanderTarget(game, sentry) {
  const maze = game.run.maze;
  const angle = game.rng.range(0, Math.PI * 2);
  const radius = game.rng.range(4, 11);
  return {
    x: clamp(Math.round(sentry.homeX + Math.cos(angle) * radius), 0, maze.cols - 1),
    y: clamp(Math.round(sentry.homeY + Math.sin(angle) * radius), 0, maze.rows - 1),
    state: 'patrol',
  };
}

function updateSentries(game, dt) {
  const run = game.run;
  const maze = run.maze;
  const player = run.player;
  for (const sentry of maze.sentries) {
    const type = sentryType(sentry.typeId);
    sentry.alertTimer = Math.max(0, sentry.alertTimer - dt);
    sentry.repathTimer -= dt;
    if (sentry.pauseTimer > 0) {
      sentry.pauseTimer -= dt;
      continue;
    }
    if (sentry.path.length === 0 || sentry.repathTimer <= 0) {
      const target = sentryTarget(game, sentry, type);
      sentry.state = target.state;
      const options = type.waterOnly ? { waterOnly: true } : {};
      sentry.path = findPath(maze, sentry.x, sentry.y, target.x, target.y, options);
      if (sentry.path.length === 0 && type.waterOnly) {
        sentry.path = findPath(maze, sentry.x, sentry.y, target.x, target.y, {});
      }
      sentry.repathTimer = sentry.state === 'hunt' || sentry.state === 'strike' ? 0.55 : 1.6;
      if (sentry.path.length === 0) {
        sentry.pauseTimer = type.pauseSeconds;
        continue;
      }
    }
    const next = sentry.path[0];
    const targetX = next.x + 0.5;
    const targetY = next.y + 0.5;
    let speed = type.speed / 34;
    if (sentry.state === 'charge' || sentry.state === 'strike') speed *= 1.55;
    if (sentry.state === 'wait') speed = 0;
    if (isFlooded(maze, sentry.x, sentry.y) && !type.waterOnly) speed *= 0.7;
    const dx = targetX - sentry.px;
    const dy = targetY - sentry.py;
    const distance = Math.hypot(dx, dy);
    const step = speed * dt;
    if (distance <= step) {
      sentry.px = targetX;
      sentry.py = targetY;
      sentry.x = next.x;
      sentry.y = next.y;
      sentry.path.shift();
      if (sentry.path.length === 0) sentry.pauseTimer = type.pauseSeconds * 0.4;
    } else if (distance > 0) {
      sentry.px += (dx / distance) * step;
      sentry.py += (dy / distance) * step;
    }
    if (Math.hypot(sentry.px - player.x, sentry.py - player.y) < 0.52) {
      sentry.catches += 1;
      run.catches += 1;
      if (hurtPlayer(game, type.damage, sentry.name)) {
        sentry.pauseTimer = 1.4;
        sentry.alertTimer = 0;
        sentry.path = [];
      }
    }
  }
}

export function updateRun(game, input, dt) {
  const run = game.run;
  if (!run || run.finished) return;
  run.timer += dt;
  run.portalCooldown = Math.max(0, run.portalCooldown - dt);
  run.trapCooldown = Math.max(0, run.trapCooldown - dt);
  run.player.invulnerable = Math.max(0, run.player.invulnerable - dt);
  for (const buff of Object.keys(run.buffs)) {
    run.buffs[buff] = Math.max(0, run.buffs[buff] - dt);
    if (run.buffs[buff] <= 0) delete run.buffs[buff];
  }
  const tideEvents = [];
  updateTide(run.tide, run.maze, dt, tideEvents);
  for (const event of tideEvents) {
    if (event.kind === 'tide-warning') {
      pushLog(game, tideWarning(game.rng));
      game.events.push({ kind: 'warning' });
    }
  }
  movePlayer(game, input, dt);
  interact(game);
  if (run.finished) return;
  updateSentries(game, dt);

  const depth = floodDepthAt(run.maze, run.player.cellX, run.player.cellY);
  if (depth > 2.1 && !(run.buffs.gills > 0)) {
    run.player.drownTimer += dt;
    if (run.player.drownTimer > 1 && Math.random() < dt * 2) {
      game.particles.spray(run.player.x, run.player.y, 4);
    }
    if (run.player.drownTimer >= 4.5) {
      run.player.drownTimer = 0;
      hurtPlayer(game, 1, 'the deep water');
    }
  } else {
    run.player.drownTimer = Math.max(0, run.player.drownTimer - dt * 1.6);
  }

  const targetCameraX = run.player.x;
  const targetCameraY = run.player.y;
  run.camera.x += (targetCameraX - run.camera.x) * Math.min(1, dt * 5);
  run.camera.y += (targetCameraY - run.camera.y) * Math.min(1, dt * 5);

  if (Math.random() < dt * 1.4) {
    const litTorches = run.maze.torches.filter((torch) => torch.lit);
    if (litTorches.length > 0) {
      const torch = litTorches[Math.floor(Math.random() * litTorches.length)];
      game.particles.embers(torch.x + 0.5, torch.y + 0.35, 1);
    }
  }
}

export function computeFinalScore(run) {
  const timeBonus = Math.max(0, Math.round((run.maze.parTime - run.timer) * SCORING.secondBonus));
  const exploredBonus = exploredPercent(run) * SCORING.exploredPercentBonus;
  const heartBonus = run.player.hearts * SCORING.heartBonus;
  const noDamage = run.damageTaken === 0 ? SCORING.noDamageBonus : 0;
  const total = run.score + SCORING.escapeBase + timeBonus + exploredBonus + heartBonus + noDamage;
  return { timeBonus, exploredBonus, heartBonus, noDamage, total };
}

export function finishRun(game, escaped, cause = '') {
  const run = game.run;
  if (run.finished) return;
  run.finished = true;
  const breakdown = computeFinalScore(run);
  const finalScore = escaped ? breakdown.total : run.score;
  const rank = rankForScore(finalScore);
  const record = {
    districtIndex: run.districtIndex,
    mazeIndex: run.mazeIndex,
    districtName: run.district.name,
    mazeName: mazeName(run.districtIndex, run.mazeIndex),
    escaped,
    cause,
    time: Math.round(run.timer * 10) / 10,
    steps: run.steps,
    bells: run.bellsRung,
    bellsRequired: run.maze.bellsRequired,
    gems: run.gemsCollected,
    gemsTotal: run.maze.gems.length,
    score: finalScore,
    rankId: rank.id,
    rankName: rank.name,
    explored: exploredPercent(run),
    hearts: run.player.hearts,
    damageTaken: run.damageTaken,
    catches: run.catches,
    scrolls: run.scrollsRead,
    chests: run.chestsOpened,
    shrines: run.shrinesUsed,
    portals: run.portalsUsed,
    torches: run.torchesLit,
    peakTide: Math.round(run.tide.peakLevel * 10) / 10,
    breakdown,
    line: escapeLine(rank.name, run.district.name, game.rng),
  };
  game.ledger = record;
  if (escaped) {
    const global = mazeGlobalIndex(run.districtIndex, run.mazeIndex);
    if (!game.progress.completed.includes(global)) {
      game.progress.completed.push(global);
      game.progress.completed.sort((a, b) => a - b);
    }
    const previous = game.progress.records[global];
    if (!previous || record.score > previous.score) {
      game.progress.records[global] = record;
    }
    game.progress.totalEscapes += 1;
    game.progress.totalBells += run.bellsRung;
    saveProgress(game.progress);
    game.particles.confetti(run.player.x, run.player.y,
      ['#ffd97a', '#6fd3f2', '#7fd08a', '#e87fa8']);
    game.events.push({ kind: 'victory' });
    game.screen = SCREEN.LEDGER;
  } else {
    pushLog(game, commentary('drown', game.rng));
    game.events.push({ kind: 'defeat' });
    game.screen = SCREEN.DEFEAT;
  }
  return record;
}

export function nextMaze(game) {
  const run = game.run;
  let district = run.districtIndex;
  let maze = run.mazeIndex + 1;
  if (maze > 3) {
    maze = 0;
    district = Math.min(11, district + 1);
  }
  game.chartCursor = { district, maze };
  return { district, maze };
}
