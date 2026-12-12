// Maze generation. Four carving algorithms rotate by district (recursive
// backtracker, randomised Prim, Kruskal with union-find, Wilson loop-erased
// walks), then the maze is braided with loops, given an elevation field the
// tide can flood, and stocked with bells, gems, keys, gates, torches,
// shrines, traps, chests, scrolls, portals and sentries. Placement uses
// distance-from-start so rewards sit deep and danger guards them.

import { DIRECTIONS, WALL_BIT } from './config.js';
import { Rng, mazeSeed, valueNoise2d } from './rng.js';
import { districtAt } from './districts.js';
import {
  KEY_COLORS, GEM_KINDS, TRAP_KINDS, SHRINE_KINDS, makeSentry,
} from './entities.js';
import { cellIndex, flowField, deadEnds, junctions } from './pathfinding.js';

function blankWalls(cols, rows) {
  return new Uint8Array(cols * rows).fill(15);
}

function carve(walls, cols, x, y, dirIndex) {
  const dir = DIRECTIONS[dirIndex];
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  walls[y * cols + x] &= ~WALL_BIT[dirIndex];
  walls[ny * cols + nx] &= ~WALL_BIT[dir.opposite];
}

function unvisitedNeighbours(walls, cols, rows, visited, x, y) {
  const result = [];
  for (let d = 0; d < 4; d += 1) {
    const nx = x + DIRECTIONS[d].dx;
    const ny = y + DIRECTIONS[d].dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (!visited[ny * cols + nx]) result.push({ x: nx, y: ny, dir: d });
  }
  return result;
}

export function carveBacktracker(cols, rows, rng) {
  const walls = blankWalls(cols, rows);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = unvisitedNeighbours(walls, cols, rows, visited, current.x, current.y);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = rng.pick(options);
    carve(walls, cols, current.x, current.y, next.dir);
    visited[next.y * cols + next.x] = 1;
    stack.push({ x: next.x, y: next.y });
  }
  return walls;
}

export function carvePrim(cols, rows, rng) {
  const walls = blankWalls(cols, rows);
  const inMaze = new Uint8Array(cols * rows);
  const frontier = [];
  const startX = rng.int(0, cols - 1);
  const startY = rng.int(0, rows - 1);
  inMaze[startY * cols + startX] = 1;
  const addFrontier = (x, y) => {
    for (let d = 0; d < 4; d += 1) {
      const nx = x + DIRECTIONS[d].dx;
      const ny = y + DIRECTIONS[d].dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!inMaze[ny * cols + nx]) frontier.push({ x, y, dir: d, nx, ny });
    }
  };
  addFrontier(startX, startY);
  while (frontier.length > 0) {
    const index = rng.int(0, frontier.length - 1);
    const edge = frontier[index];
    frontier[index] = frontier[frontier.length - 1];
    frontier.pop();
    if (inMaze[edge.ny * cols + edge.nx]) continue;
    carve(walls, cols, edge.x, edge.y, edge.dir);
    inMaze[edge.ny * cols + edge.nx] = 1;
    addFrontier(edge.nx, edge.ny);
  }
  return walls;
}

export function carveKruskal(cols, rows, rng) {
  const walls = blankWalls(cols, rows);
  const parent = new Int32Array(cols * rows);
  for (let i = 0; i < parent.length; i += 1) parent[i] = i;
  const find = (a) => {
    let root = a;
    while (parent[root] !== root) root = parent[root];
    let cursor = a;
    while (parent[cursor] !== root) {
      const next = parent[cursor];
      parent[cursor] = root;
      cursor = next;
    }
    return root;
  };
  const edges = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (x + 1 < cols) edges.push({ x, y, dir: 1 });
      if (y + 1 < rows) edges.push({ x, y, dir: 2 });
    }
  }
  for (const edge of rng.shuffle(edges)) {
    const a = edge.y * cols + edge.x;
    const b = (edge.y + DIRECTIONS[edge.dir].dy) * cols + edge.x + DIRECTIONS[edge.dir].dx;
    const rootA = find(a);
    const rootB = find(b);
    if (rootA === rootB) continue;
    parent[rootA] = rootB;
    carve(walls, cols, edge.x, edge.y, edge.dir);
  }
  return walls;
}

export function carveWilson(cols, rows, rng) {
  const walls = blankWalls(cols, rows);
  const inMaze = new Uint8Array(cols * rows);
  const firstX = rng.int(0, cols - 1);
  const firstY = rng.int(0, rows - 1);
  inMaze[firstY * cols + firstX] = 1;
  let remaining = cols * rows - 1;
  const nextStep = new Int32Array(cols * rows).fill(-1);
  while (remaining > 0) {
    let start = -1;
    for (let tries = 0; tries < 400 && start === -1; tries += 1) {
      const candidate = rng.int(0, cols * rows - 1);
      if (!inMaze[candidate]) start = candidate;
    }
    if (start === -1) {
      for (let i = 0; i < cols * rows; i += 1) {
        if (!inMaze[i]) { start = i; break; }
      }
    }
    let cursor = start;
    let guard = 0;
    while (!inMaze[cursor] && guard < cols * rows * 4) {
      guard += 1;
      const cx = cursor % cols;
      const cy = Math.floor(cursor / cols);
      const options = [];
      for (let d = 0; d < 4; d += 1) {
        const nx = cx + DIRECTIONS[d].dx;
        const ny = cy + DIRECTIONS[d].dy;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) options.push(d);
      }
      const dir = rng.pick(options);
      nextStep[cursor] = dir;
      cursor = (cy + DIRECTIONS[dir].dy) * cols + cx + DIRECTIONS[dir].dx;
    }
    cursor = start;
    guard = 0;
    while (!inMaze[cursor] && guard < cols * rows * 4) {
      guard += 1;
      const dir = nextStep[cursor];
      const cx = cursor % cols;
      const cy = Math.floor(cursor / cols);
      carve(walls, cols, cx, cy, dir);
      inMaze[cursor] = 1;
      remaining -= 1;
      cursor = (cy + DIRECTIONS[dir].dy) * cols + cx + DIRECTIONS[dir].dx;
    }
  }
  return walls;
}

const CARVERS = {
  backtracker: carveBacktracker,
  prim: carvePrim,
  kruskal: carveKruskal,
  wilson: carveWilson,
};

export function braidMaze(walls, cols, rows, rng, loopFraction) {
  // Knock through some dead-end walls so the maze has escape loops; a pure
  // tree maze makes sentry chases unfair and tide escapes impossible.
  let opened = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const wallBits = walls[y * cols + x];
      const openCount = 4 - [1, 2, 4, 8].filter((bit) => wallBits & bit).length;
      if (openCount !== 1) continue;
      if (!rng.chance(loopFraction)) continue;
      const closed = [];
      for (let d = 0; d < 4; d += 1) {
        const nx = x + DIRECTIONS[d].dx;
        const ny = y + DIRECTIONS[d].dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        if (wallBits & WALL_BIT[d]) closed.push(d);
      }
      if (closed.length > 0) {
        carve(walls, cols, x, y, rng.pick(closed));
        opened += 1;
      }
    }
  }
  return opened;
}

function buildElevation(cols, rows, rng, exitX, exitY) {
  // Elevation 0 (harbour floor) to 9 (dry ridge). Noise gives basins the
  // tide claims first; a ridge is guaranteed around the exit and the start
  // so a run is always winnable, just not comfortable.
  const noise = valueNoise2d(rng, cols, rows, 6);
  const detail = valueNoise2d(rng, cols, rows, 3);
  const elevation = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      let value = noise(x, y) * 7.6 + detail(x, y) * 3.0;
      const edgeDistance = Math.min(x, y, cols - 1 - x, rows - 1 - y);
      value -= Math.max(0, 3 - edgeDistance) * 0.7;
      const exitDistance = Math.hypot(x - exitX, y - exitY);
      if (exitDistance < 4) value = Math.max(value, 8.6 - exitDistance * 0.5);
      const startDistance = Math.hypot(x - 1, y - 1);
      if (startDistance < 3) value = Math.max(value, 7.8 - startDistance * 0.6);
      elevation[y * cols + x] = Math.max(0, Math.min(9.4, value));
    }
  }
  return elevation;
}

function pickCells(rng, candidates, count, occupied, minGap = 0) {
  const chosen = [];
  const shuffled = rng.shuffle(candidates);
  for (const cell of shuffled) {
    if (chosen.length >= count) break;
    const key = `${cell.x},${cell.y}`;
    if (occupied.has(key)) continue;
    if (minGap > 0 && chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < minGap)) continue;
    occupied.add(key);
    chosen.push(cell);
  }
  return chosen;
}

export function generateMaze(districtIndex, mazeIndex) {
  const district = districtAt(districtIndex);
  const seed = mazeSeed(districtIndex, mazeIndex);
  const rng = new Rng(seed);
  const cols = district.cols + mazeIndex * 2;
  const rows = district.rows + mazeIndex;
  const carver = CARVERS[district.algorithm] || carveBacktracker;
  const walls = carver(cols, rows, rng.fork('carve'));
  const loops = braidMaze(walls, cols, rows, rng.fork('braid'), 0.34);

  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  const elevation = buildElevation(cols, rows, rng.fork('elevation'), exit.x, exit.y);

  const maze = {
    districtIndex,
    mazeIndex,
    district,
    seed,
    cols,
    rows,
    walls,
    elevation,
    flooded: new Uint8Array(cols * rows),
    floodDepth: new Float32Array(cols * rows),
    start,
    exit,
    loops,
    bells: [],
    gems: [],
    keys: [],
    gates: [],
    torches: [],
    shrines: [],
    traps: [],
    chests: [],
    scrolls: [],
    portals: [],
    sentries: [],
    bellsRequired: district.bellsRequired + (mazeIndex === 3 ? 1 : 0),
  };

  const distances = flowField(maze, start.x, start.y, { ignoreGates: true });
  const distAt = (x, y) => distances[cellIndex(maze, x, y)];
  const maxDistance = Math.max(...distances);
  const allCells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      allCells.push({ x, y, distance: distAt(x, y), elevation: elevation[cellIndex(maze, x, y)] });
    }
  }
  const occupied = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const place = rng.fork('placement');
  const deep = allCells.filter((c) => c.distance > maxDistance * 0.35);
  const mid = allCells.filter((c) => c.distance > maxDistance * 0.15);
  const ends = deadEnds(maze).map((c) => ({ ...c, distance: distAt(c.x, c.y) }));
  const crosses = junctions(maze).map((c) => ({ ...c, distance: distAt(c.x, c.y) }));
  const scale = cols * rows / 700;

  // Bells: deep, spread out, on higher ground so they stay reachable.
  const bellSpots = pickCells(
    place,
    deep.filter((c) => c.elevation > 2.2),
    maze.bellsRequired + 2,
    occupied,
    7,
  );
  maze.bells = bellSpots.map((cell, i) => ({
    id: i, x: cell.x, y: cell.y, rung: false, name: bellName(place, i),
  }));

  // Keys and matching gates. Gates sit on junction cells; keys are placed
  // shallower than their gate so the maze can always be solved in order.
  const keyCount = 2 + Math.floor(districtIndex / 4);
  for (let i = 0; i < keyCount; i += 1) {
    const color = KEY_COLORS[i % KEY_COLORS.length];
    const gateSpot = pickCells(place, crosses.filter((c) => c.distance > maxDistance * 0.4), 1, occupied, 5)[0];
    const keySpot = pickCells(place, mid.filter((c) => !gateSpot || c.distance < gateSpot.distance), 1, occupied, 4)[0];
    if (gateSpot) maze.gates.push({ x: gateSpot.x, y: gateSpot.y, colorId: color.id, color: color.color, open: false });
    if (keySpot) maze.keys.push({ x: keySpot.x, y: keySpot.y, colorId: color.id, color: color.color, name: color.name, taken: false });
  }

  const gemCount = Math.round(46 * scale) + districtIndex * 2;
  maze.gems = pickCells(place, allCells.filter((c) => c.distance > 3), gemCount, occupied).map((cell, i) => {
    const kind = place.weightedPick([
      { value: GEM_KINDS[0], weight: 46 },
      { value: GEM_KINDS[1], weight: 26 },
      { value: GEM_KINDS[2], weight: 16 },
      { value: GEM_KINDS[3], weight: 8 },
      { value: GEM_KINDS[4], weight: 4 },
    ]);
    return { id: i, x: cell.x, y: cell.y, kind: kind.id, name: kind.name, color: kind.color, value: kind.value, taken: false };
  });

  maze.torches = pickCells(place, crosses, Math.round(16 * scale) + 6, occupied, 4)
    .map((cell, i) => ({ id: i, x: cell.x, y: cell.y, lit: false }));

  maze.shrines = pickCells(place, ends.filter((c) => c.distance > maxDistance * 0.2), 5 + Math.floor(districtIndex / 3), occupied, 6)
    .map((cell, i) => {
      const kind = SHRINE_KINDS[i % SHRINE_KINDS.length];
      return { id: i, x: cell.x, y: cell.y, kind: kind.id, name: kind.name, color: kind.color, used: false };
    });

  maze.traps = pickCells(place, mid, Math.round(14 * scale) + districtIndex, occupied, 3)
    .map((cell, i) => {
      const kind = place.pick(TRAP_KINDS);
      return { id: i, x: cell.x, y: cell.y, kind: kind.id, name: kind.name, color: kind.color, sprung: false, revealed: false };
    });

  maze.chests = pickCells(place, ends.filter((c) => c.distance > maxDistance * 0.3), 6 + Math.floor(districtIndex / 2), occupied, 5)
    .map((cell, i) => ({ id: i, x: cell.x, y: cell.y, opened: false, lootIndex: place.int(0, 5) }));

  maze.scrolls = pickCells(place, allCells.filter((c) => c.distance > maxDistance * 0.12), 10 + districtIndex, occupied, 4)
    .map((cell, i) => ({ id: i, x: cell.x, y: cell.y, read: false, loreSeed: place.int(0, 999999) }));

  const portalPairs = 2 + Math.floor(districtIndex / 5);
  for (let i = 0; i < portalPairs; i += 1) {
    const a = pickCells(place, mid, 1, occupied, 8)[0];
    const b = pickCells(place, deep, 1, occupied, 8)[0];
    if (a && b) {
      maze.portals.push({ id: i * 2, pairId: i, x: a.x, y: a.y, mateX: b.x, mateY: b.y });
      maze.portals.push({ id: i * 2 + 1, pairId: i, x: b.x, y: b.y, mateX: a.x, mateY: a.y });
    }
  }

  const sentryTotal = district.sentryCount + mazeIndex;
  const sentrySpots = pickCells(place, deep, sentryTotal, new Set(), 6);
  maze.sentries = sentrySpots.map((cell, i) => {
    const typeId = district.sentryTypes[i % district.sentryTypes.length];
    return makeSentry(typeId, cell.x, cell.y, place.fork(`sentry-${i}`));
  });

  maze.maxDistance = maxDistance;
  maze.parTime = Math.round(75 + maxDistance * 1.15 + districtIndex * 9);
  maze.parSteps = Math.round(maxDistance * 2.6);
  return maze;
}

const BELL_FIRST = ['Salt', 'Gull', 'Harbour', 'Vesper', 'Low', 'Brass', 'Widow', 'Ferry', 'Storm', 'Ebb'];
const BELL_SECOND = ['Mother', 'Sister', 'Aunt', 'Widow', 'Keeper', 'Singer', 'Watcher', 'Daughter'];

export function bellName(rng, index) {
  return `${rng.pick(BELL_FIRST)} ${rng.pick(BELL_SECOND)} Bell`;
}

export function campaignMazeList() {
  const list = [];
  for (let d = 0; d < 12; d += 1) {
    for (let m = 0; m < 4; m += 1) {
      list.push({ districtIndex: d, mazeIndex: m, globalIndex: d * 4 + m });
    }
  }
  return list;
}
