// Everything that lives in the labyrinth besides the player: nine kinds of
// sentry with distinct patrol brains, plus the interactables scattered
// through each maze — bells, gems, keys, gates, torches, shrines, traps,
// chests, scrolls and portals.

export const SENTRY_TYPES = {
  gull: {
    id: 'gull', name: 'Harbour Gull', glyph: 'G', color: '#e8eef2',
    speed: 74, sight: 5, brain: 'wander', damage: 1,
    description: 'Screams, steals, and tells every other sentry where you are.',
    alertRadius: 7, pauseSeconds: 0.4,
  },
  crab: {
    id: 'crab', name: 'Gate Crab', glyph: 'C', color: '#e4573d',
    speed: 52, sight: 3, brain: 'patrol', damage: 1,
    description: 'Walks its corridor sideways and never, ever hurries.',
    alertRadius: 0, pauseSeconds: 1.1,
  },
  lamprey: {
    id: 'lamprey', name: 'Lamprey Shade', glyph: 'L', color: '#a678e8',
    speed: 88, sight: 6, brain: 'hunter', damage: 1,
    description: 'Only moves through flooded cells, and the flood is rising.',
    alertRadius: 0, pauseSeconds: 0.2, waterOnly: true,
  },
  moth: {
    id: 'moth', name: 'Lantern Moth', glyph: 'M', color: '#ffd97a',
    speed: 66, sight: 7, brain: 'stalker', damage: 1,
    description: 'Drifts toward your light. Douse nothing; it knows anyway.',
    alertRadius: 0, pauseSeconds: 0.7,
  },
  ember: {
    id: 'ember', name: 'Foundry Ember', glyph: 'E', color: '#ff9a4d',
    speed: 96, sight: 4, brain: 'charger', damage: 1,
    description: 'Waits at a junction, then charges down the straight.',
    alertRadius: 0, pauseSeconds: 1.6,
  },
  scribe: {
    id: 'scribe', name: 'Archive Scribe', glyph: 'S', color: '#c9b8ff',
    speed: 60, sight: 8, brain: 'predictor', damage: 1,
    description: 'Walks to where you are going, having read your chart.',
    alertRadius: 0, pauseSeconds: 0.5,
  },
  warden: {
    id: 'warden', name: 'Tide Warden', glyph: 'W', color: '#7fd0c9',
    speed: 70, sight: 6, brain: 'guard', damage: 1,
    description: 'Guards the nearest un-rung bell with professional pride.',
    alertRadius: 0, pauseSeconds: 0.9,
  },
  heron: {
    id: 'heron', name: 'Still Heron', glyph: 'H', color: '#8ab8ff',
    speed: 118, sight: 9, brain: 'ambusher', damage: 1,
    description: 'Stands motionless in the shallows until you are close.',
    alertRadius: 0, pauseSeconds: 2.4,
  },
  bellwraith: {
    id: 'bellwraith', name: 'Bellwraith', glyph: 'B', color: '#6fd3f2',
    speed: 82, sight: 10, brain: 'hunter', damage: 2,
    description: 'The ninth bell has a keeper, and the keeper has opinions.',
    alertRadius: 9, pauseSeconds: 0.1,
  },
};

export const SENTRY_ORDER = [
  'gull', 'crab', 'lamprey', 'moth', 'ember',
  'scribe', 'warden', 'heron', 'bellwraith',
];

export const KEY_COLORS = [
  { id: 'brass', name: 'Brass Key', color: '#d9a441' },
  { id: 'verdigris', name: 'Verdigris Key', color: '#4dc9a8' },
  { id: 'coral', name: 'Coral Key', color: '#ff8a7a' },
  { id: 'pearl', name: 'Pearl Key', color: '#f2ead8' },
];

export const GEM_KINDS = [
  { id: 'seaglass', name: 'Sea Glass', color: '#6fd3f2', value: 25 },
  { id: 'amber', name: 'Harbour Amber', color: '#ffb347', value: 40 },
  { id: 'pearl', name: 'Drowned Pearl', color: '#f6e8ff', value: 60 },
  { id: 'ruby', name: 'Signal Ruby', color: '#ff5a6e', value: 90 },
  { id: 'opalm', name: 'Tide Opal', color: '#8affd1', value: 140 },
];

export const TRAP_KINDS = [
  {
    id: 'snare', name: 'Rope Snare', color: '#c9a86a',
    effect: 'slow', duration: 2.6, damage: 0,
    message: 'A rope snare! Your ankles remember the ropewalk.',
  },
  {
    id: 'urchin', name: 'Urchin Bed', color: '#a678e8',
    effect: 'damage', duration: 0, damage: 1,
    message: 'Urchins. The harbour floor keeps its own caltrops.',
  },
  {
    id: 'siphon', name: 'Tide Siphon', color: '#2e7fa8',
    effect: 'tide', duration: 0, damage: 0,
    message: 'A siphon gurgles open — the tide jumps!',
  },
  {
    id: 'alarm', name: 'Gull Alarm', color: '#e8eef2',
    effect: 'alert', duration: 0, damage: 0,
    message: 'You stepped on a gull. Every sentry heard that.',
  },
  {
    id: 'slick', name: 'Algae Slick', color: '#7fd08a',
    effect: 'slide', duration: 1.8, damage: 0,
    message: 'Algae! You slide like a launched boat.',
  },
];

export const SHRINE_KINDS = [
  {
    id: 'swift', name: 'Shrine of the Ebb', color: '#6fd3f2',
    buff: 'swift', duration: 24,
    message: 'The Ebb lends you its hurry. +35% speed.',
  },
  {
    id: 'lantern', name: 'Shrine of the Lamp', color: '#ffd97a',
    buff: 'lantern', duration: 30,
    message: 'Your lantern blooms. The fog retreats further.',
  },
  {
    id: 'gills', name: 'Shrine of Gills', color: '#4dc9a8',
    buff: 'gills', duration: 26,
    message: 'Gills, briefly. Flooded corridors no longer slow you.',
  },
  {
    id: 'ward', name: 'Shrine of the Ward', color: '#e87fa8',
    buff: 'ward', duration: 20,
    message: 'A ward of salt and song. Sentries cannot touch you.',
  },
  {
    id: 'heart', name: 'Shrine of Mending', color: '#ff8a7a',
    buff: 'heart', duration: 0,
    message: 'Warm hands, dry bandages. One heart restored.',
  },
  {
    id: 'bell', name: 'Shrine of Resonance', color: '#d9a441',
    buff: 'resonance', duration: 0,
    message: 'The shrine hums the bell-note. The tide falls back.',
  },
];

export const CHEST_LOOT = [
  { id: 'gems', label: 'a fistful of sea glass', gems: 3, score: 120 },
  { id: 'heart', label: 'a sailor\'s heart tonic', hearts: 1, score: 80 },
  { id: 'chart', label: 'a smuggler\'s chart', reveal: 26, score: 100 },
  { id: 'oil', label: 'lamp oil, still good', lantern: 18, score: 90 },
  { id: 'boots', label: 'eel-skin boots', swift: 16, score: 110 },
  { id: 'pearls', label: 'a string of drowned pearls', gems: 5, score: 180 },
];

export const BUFF_INFO = {
  swift: { label: 'Swift', color: '#6fd3f2', icon: '»' },
  lantern: { label: 'Bright Lamp', color: '#ffd97a', icon: '☀' },
  gills: { label: 'Gills', color: '#4dc9a8', icon: '≈' },
  ward: { label: 'Salt Ward', color: '#e87fa8', icon: '✦' },
  slow: { label: 'Snared', color: '#c9a86a', icon: '✕' },
  slide: { label: 'Sliding', color: '#7fd08a', icon: '~' },
};

export function sentryType(id) {
  return SENTRY_TYPES[id] || SENTRY_TYPES.crab;
}

export function makeSentry(typeId, cellX, cellY, rng) {
  const type = sentryType(typeId);
  return {
    typeId,
    name: type.name,
    x: cellX, y: cellY,
    px: cellX + 0.5, py: cellY + 0.5,
    homeX: cellX, homeY: cellY,
    path: [],
    pathIndex: 0,
    state: 'patrol',
    pauseTimer: rng.range(0, type.pauseSeconds),
    repathTimer: rng.range(0, 0.6),
    alertTimer: 0,
    phase: rng.range(0, Math.PI * 2),
    facing: rng.int(0, 3),
    chargeDir: -1,
    lastSeenX: -1, lastSeenY: -1,
    catches: 0,
  };
}

export function interactableCounts(maze) {
  const counts = {
    bells: maze.bells.length,
    gems: maze.gems.length,
    keys: maze.keys.length,
    gates: maze.gates.length,
    torches: maze.torches.length,
    shrines: maze.shrines.length,
    traps: maze.traps.length,
    chests: maze.chests.length,
    scrolls: maze.scrolls.length,
    portals: maze.portals.length,
    sentries: maze.sentries.length,
  };
  counts.total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return counts;
}
