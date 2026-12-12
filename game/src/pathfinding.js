// Grid navigation for sentries and for the chart's route hints: A* with a
// binary heap, a breadth-first flow field for hunters, line-of-sight checks
// for sight ranges, and flood-aware movement costs so sentries prefer dry
// stone unless they are the kind that swims.

import { DIRECTIONS, WALL_BIT } from './config.js';

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function hasWall(maze, x, y, dirIndex) {
  if (!inBounds(maze, x, y)) return true;
  return (maze.walls[cellIndex(maze, x, y)] & WALL_BIT[dirIndex]) !== 0;
}

export function neighbours(maze, x, y) {
  const result = [];
  for (let d = 0; d < 4; d += 1) {
    if (hasWall(maze, x, y, d)) continue;
    const nx = x + DIRECTIONS[d].dx;
    const ny = y + DIRECTIONS[d].dy;
    if (inBounds(maze, nx, ny)) result.push({ x: nx, y: ny, dir: d });
  }
  return result;
}

export function gateAt(maze, x, y) {
  return maze.gates.find((gate) => gate.x === x && gate.y === y && !gate.open) || null;
}

export function isPassable(maze, x, y, options = {}) {
  if (!inBounds(maze, x, y)) return false;
  if (!options.ignoreGates && gateAt(maze, x, y)) return false;
  if (options.waterOnly && !maze.flooded[cellIndex(maze, x, y)]) return false;
  return true;
}

class MinHeap {
  constructor() {
    this.items = [];
    this.priorities = [];
  }

  get size() {
    return this.items.length;
  }

  push(item, priority) {
    this.items.push(item);
    this.priorities.push(priority);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.priorities[parent] <= this.priorities[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop() {
    const top = this.items[0];
    const lastItem = this.items.pop();
    const lastPriority = this.priorities.pop();
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.priorities[0] = lastPriority;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < this.items.length && this.priorities[left] < this.priorities[smallest]) smallest = left;
        if (right < this.items.length && this.priorities[right] < this.priorities[smallest]) smallest = right;
        if (smallest === i) break;
        this.swap(i, smallest);
        i = smallest;
      }
    }
    return top;
  }

  swap(a, b) {
    const item = this.items[a];
    this.items[a] = this.items[b];
    this.items[b] = item;
    const priority = this.priorities[a];
    this.priorities[a] = this.priorities[b];
    this.priorities[b] = priority;
  }
}

export function findPath(maze, startX, startY, goalX, goalY, options = {}) {
  if (!inBounds(maze, goalX, goalY)) return [];
  const start = cellIndex(maze, startX, startY);
  const goal = cellIndex(maze, goalX, goalY);
  if (start === goal) return [];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-1);
  const costSoFar = new Float32Array(maze.cols * maze.rows).fill(Infinity);
  const closed = new Uint8Array(maze.cols * maze.rows);
  const heap = new MinHeap();
  costSoFar[start] = 0;
  heap.push(start, 0);
  const heuristic = (idx) => {
    const x = idx % maze.cols;
    const y = Math.floor(idx / maze.cols);
    return Math.abs(x - goalX) + Math.abs(y - goalY);
  };
  let expansions = 0;
  const maxExpansions = options.maxExpansions || 6000;
  while (heap.size > 0 && expansions < maxExpansions) {
    const current = heap.pop();
    if (current === goal) break;
    if (closed[current]) continue;
    closed[current] = 1;
    expansions += 1;
    const cx = current % maze.cols;
    const cy = Math.floor(current / maze.cols);
    for (const next of neighbours(maze, cx, cy)) {
      if (!isPassable(maze, next.x, next.y, options)) continue;
      const nextIdx = cellIndex(maze, next.x, next.y);
      let stepCost = 1;
      if (maze.flooded[nextIdx] && !options.waterOnly) stepCost += 2.5;
      if (options.avoidCells && options.avoidCells.has(nextIdx)) stepCost += 6;
      const newCost = costSoFar[current] + stepCost;
      if (newCost < costSoFar[nextIdx]) {
        costSoFar[nextIdx] = newCost;
        cameFrom[nextIdx] = current;
        heap.push(nextIdx, newCost + heuristic(nextIdx));
      }
    }
  }
  if (cameFrom[goal] === -1 && goal !== start) return [];
  const path = [];
  let cursor = goal;
  while (cursor !== start && cursor !== -1) {
    path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
    cursor = cameFrom[cursor];
  }
  path.reverse();
  return path;
}

export function flowField(maze, targetX, targetY, options = {}) {
  const distance = new Int32Array(maze.cols * maze.rows).fill(-1);
  if (!inBounds(maze, targetX, targetY)) return distance;
  const queue = [cellIndex(maze, targetX, targetY)];
  distance[queue[0]] = 0;
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    const cx = current % maze.cols;
    const cy = Math.floor(current / maze.cols);
    for (const next of neighbours(maze, cx, cy)) {
      if (!isPassable(maze, next.x, next.y, options)) continue;
      const idx = cellIndex(maze, next.x, next.y);
      if (distance[idx] !== -1) continue;
      distance[idx] = distance[current] + 1;
      queue.push(idx);
    }
  }
  return distance;
}

export function distanceBetween(maze, ax, ay, bx, by) {
  const field = flowField(maze, bx, by, { ignoreGates: true });
  const value = field[cellIndex(maze, ax, ay)];
  return value === -1 ? Infinity : value;
}

export function hasLineOfSight(maze, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const stepX = ax < bx ? 1 : -1;
  const stepY = ay < by ? 1 : -1;
  let error = dx - dy;
  let guard = 0;
  while ((x !== bx || y !== by) && guard < 200) {
    guard += 1;
    const twice = error * 2;
    if (twice > -dy) {
      const dir = stepX > 0 ? 1 : 3;
      if (hasWall(maze, x, y, dir)) return false;
      error -= dy;
      x += stepX;
    } else if (twice < dx) {
      const dir = stepY > 0 ? 2 : 0;
      if (hasWall(maze, x, y, dir)) return false;
      error += dx;
      y += stepY;
    }
  }
  return x === bx && y === by;
}

export function reachableCells(maze, startX, startY, maxDistance, options = {}) {
  const field = flowField(maze, startX, startY, options);
  const cells = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const d = field[cellIndex(maze, x, y)];
      if (d >= 0 && d <= maxDistance) cells.push({ x, y, distance: d });
    }
  }
  return cells;
}

export function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (neighbours(maze, x, y).length === 1) ends.push({ x, y });
    }
  }
  return ends;
}

export function junctions(maze) {
  const spots = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (neighbours(maze, x, y).length >= 3) spots.push({ x, y });
    }
  }
  return spots;
}
