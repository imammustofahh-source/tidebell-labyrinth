// TIDEBELL LABYRINTH — shared constants for the whole game.
// The canvas is a fixed 1280x720 stage: a playfield on the left, a chart
// panel on the right, and a spec footer strip along the bottom that always
// shows the live counts of the run (mazes, districts, bells, gems, sentries).

export const VIEW = {
  width: 1280,
  height: 720,
  footerHeight: 58,
  panelX: 884,
  panelWidth: 396,
  playWidth: 884,
  playHeight: 662,
};

export const TILE = 34;

export const COLORS = {
  ink: '#0a1018',
  deepInk: '#060b12',
  panel: '#0d1622',
  panelEdge: '#22364c',
  parchment: '#e8dcc0',
  parchmentDim: '#b9ac8d',
  brass: '#d9a441',
  brassBright: '#ffd97a',
  tide: '#2e7fa8',
  tideBright: '#6fd3f2',
  danger: '#e4573d',
  good: '#7fd08a',
  violet: '#a678e8',
  rose: '#e87fa8',
};

export const FONTS = {
  title: '700 44px Georgia, "Times New Roman", serif',
  heading: '700 22px Georgia, "Times New Roman", serif',
  subheading: '700 16px Georgia, "Times New Roman", serif',
  body: '14px Georgia, "Times New Roman", serif',
  small: '12px Georgia, "Times New Roman", serif',
  tiny: '11px Georgia, "Times New Roman", serif',
  mono: '13px "Courier New", monospace',
  monoSmall: '11px "Courier New", monospace',
  bigNumber: '700 30px Georgia, "Times New Roman", serif',
  footerNumber: '700 26px Georgia, "Times New Roman", serif',
};

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, opposite: 1 },
];

export const WALL_BIT = [1, 2, 4, 8];

export const PLAYER = {
  radius: 11,
  baseSpeed: 168,
  wadeSpeedFactor: 0.55,
  sprintFactor: 1.45,
  maxHearts: 5,
  startHearts: 3,
  revealRadius: 4,
  torchRevealBonus: 2,
  invulnerableSeconds: 1.6,
  stepDistance: 34,
};

export const TIDE = {
  startLevel: -1.2,
  maxLevel: 9.5,
  risePerSecond: 0.016,
  bellPushback: 1.35,
  bellHoldSeconds: 9,
  floodSpreadPerSecond: 26,
  drownSeconds: 4.5,
  warningLevel: 5.5,
};

export const CAMPAIGN = {
  districts: 12,
  mazesPerDistrict: 4,
  totalMazes: 48,
};

export const SCORING = {
  gem: 25,
  bell: 250,
  chest: 120,
  scroll: 40,
  key: 60,
  shrine: 80,
  portal: 15,
  torch: 10,
  escapeBase: 1000,
  heartBonus: 150,
  secondBonus: 2,
  exploredPercentBonus: 6,
  noDamageBonus: 500,
};

export const RANKS = [
  {
    id: 'bellkeeper',
    name: 'Bellkeeper of the Ninth Tide',
    minScore: 2600,
    blurb: 'Every bell answered. The sea itself steps aside for you.',
  },
  {
    id: 'tidewarden',
    name: 'Tidewarden',
    minScore: 1900,
    blurb: 'You read the water like a chart and walked out dry-shod.',
  },
  {
    id: 'lantern-runner',
    name: 'Lantern Runner',
    minScore: 1200,
    blurb: 'Fast feet, bright lamp, and only slightly damp socks.',
  },
  {
    id: 'driftwood',
    name: 'Driftwood Survivor',
    minScore: 0,
    blurb: 'The tide let you go. It will not be so kind twice.',
  },
];

export const SAVE_KEY = 'tidebell-labyrinth-save-v1';
export const SETTINGS_KEY = 'tidebell-labyrinth-settings-v1';

export const DEFAULT_SETTINGS = {
  music: true,
  sound: true,
  musicVolume: 0.5,
  soundVolume: 0.8,
  screenShake: true,
  showHints: true,
  minimapLabels: true,
  highContrastWater: false,
};

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatTimePrecise(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe - minutes * 60;
  return `${minutes}:${seconds.toFixed(1).padStart(4, '0')}`;
}

export function formatNumber(value) {
  return Math.round(value).toLocaleString('en-US');
}

export function rankForScore(score) {
  for (const rank of RANKS) {
    if (score >= rank.minScore) return rank;
  }
  return RANKS[RANKS.length - 1];
}
