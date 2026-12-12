// Deterministic seeded random numbers. Every one of the 48 campaign mazes
// is generated from a fixed seed, so a maze is the same for every player and
// the district chart can honestly promise the same labyrinth each visit.

export function hashSeed(text) {
  let hash = 2166136261 >>> 0;
  const str = String(text);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995);
  hash ^= hash >>> 15;
  return hash >>> 0;
}

export class Rng {
  constructor(seed) {
    this.state = (typeof seed === 'string' ? hashSeed(seed) : seed >>> 0) || 1;
    this.calls = 0;
  }

  next() {
    // mulberry32: small, fast, good enough for maze carving.
    this.calls += 1;
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(low, high) {
    return low + this.next() * (high - low);
  }

  int(low, highInclusive) {
    return low + Math.floor(this.next() * (highInclusive - low + 1));
  }

  chance(probability) {
    return this.next() < probability;
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  weightedPick(entries) {
    let total = 0;
    for (const entry of entries) total += entry.weight;
    let roll = this.next() * total;
    for (const entry of entries) {
      roll -= entry.weight;
      if (roll <= 0) return entry.value;
    }
    return entries[entries.length - 1].value;
  }

  shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  sample(list, count) {
    return this.shuffle(list).slice(0, Math.min(count, list.length));
  }

  fork(label) {
    return new Rng(hashSeed(`${this.state}:${label}:${this.calls}`));
  }
}

export function mazeSeed(districtIndex, mazeIndex) {
  return hashSeed(`tidebell-district-${districtIndex + 1}-maze-${mazeIndex + 1}`);
}

export function valueNoise2d(rng, cols, rows, cellSize) {
  const gridCols = Math.ceil(cols / cellSize) + 2;
  const gridRows = Math.ceil(rows / cellSize) + 2;
  const lattice = [];
  for (let y = 0; y < gridRows; y += 1) {
    const row = [];
    for (let x = 0; x < gridCols; x += 1) row.push(rng.next());
    lattice.push(row);
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noiseAt(x, y) {
    const gx = x / cellSize;
    const gy = y / cellSize;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = smooth(gx - x0);
    const fy = smooth(gy - y0);
    const a = lattice[y0][x0];
    const b = lattice[y0][x0 + 1];
    const c = lattice[y0 + 1][x0];
    const d = lattice[y0 + 1][x0 + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
