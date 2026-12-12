// The campaign: 12 drowned districts of the old harbour city, each with four
// seeded mazes (48 in total). A district fixes the palette, the maze-carving
// algorithm, the tide pressure, and which sentries patrol its corridors, so
// descending the chart genuinely changes how a run plays.

export const DISTRICTS = [
  {
    id: 'saltmarket',
    name: 'Saltmarket Rows',
    epithet: 'Where the fishwives once haggled at dawn',
    algorithm: 'backtracker',
    cols: 27, rows: 19,
    tideRate: 0.75, sentryCount: 2, bellsRequired: 2,
    sentryTypes: ['gull', 'crab'],
    palette: { floor: '#1c2b33', floorAlt: '#22363f', wall: '#3d5a63', wallTop: '#5d828c', accent: '#e8c87a', water: '#2e7fa8', glow: '#ffd97a' },
    mazes: ['First Stall Alley', 'Brine Ledger Lane', 'The Pickled Court', 'Gullcry Arcade'],
    lore: 'The market bells rang for the catch. Now they ring for the tide.',
  },
  {
    id: 'ropewalk',
    name: 'The Ropewalk',
    epithet: 'A mile of tarred hemp, coiled like a sleeping snake',
    algorithm: 'prim',
    cols: 29, rows: 19,
    tideRate: 0.85, sentryCount: 3, bellsRequired: 2,
    sentryTypes: ['crab', 'gull', 'lamprey'],
    palette: { floor: '#26221a', floorAlt: '#2e2a20', wall: '#57492e', wallTop: '#7d6a42', accent: '#d9a441', water: '#2b6f8f', glow: '#ffca6a' },
    mazes: ['Tarhand Passage', 'The Long Lay', 'Splicewater Bend', 'Hemp Cathedral'],
    lore: 'Ropemakers walked backwards. So does the water, when it is patient.',
  },
  {
    id: 'glasshouse',
    name: 'Glasshouse Terraces',
    epithet: 'Orchids under cracked panes, drinking the flood',
    algorithm: 'kruskal',
    cols: 31, rows: 21,
    tideRate: 0.9, sentryCount: 3, bellsRequired: 3,
    sentryTypes: ['moth', 'gull', 'crab'],
    palette: { floor: '#16281f', floorAlt: '#1c3327', wall: '#2f5741', wallTop: '#47805f', accent: '#a8e063', water: '#2e8f8a', glow: '#d8ffb0' },
    mazes: ['Fernlight Steps', 'The Orchid Vault', 'Rainpane Gallery', 'Verdigris Court'],
    lore: 'The gardeners left in spring. The garden stayed, and learned to swim.',
  },
  {
    id: 'foundry',
    name: 'Bellfoundry Quarter',
    epithet: 'Where every bell in the city was cast, and one was cursed',
    algorithm: 'backtracker',
    cols: 33, rows: 21,
    tideRate: 1.0, sentryCount: 4, bellsRequired: 3,
    sentryTypes: ['ember', 'crab', 'warden'],
    palette: { floor: '#2b1d18', floorAlt: '#36251d', wall: '#5c3a2a', wallTop: '#85553c', accent: '#ff9a4d', water: '#35618f', glow: '#ffb37a' },
    mazes: ['Crucible Row', 'The Ninth Mould', 'Ashfall Yard', 'Tongue and Yoke'],
    lore: 'They cast nine bells for the harbour. The ninth was never hung. It hung itself.',
  },
  {
    id: 'archive',
    name: 'The Sunken Archive',
    epithet: 'Tide tables for a hundred years, all of them wrong now',
    algorithm: 'wilson',
    cols: 35, rows: 23,
    tideRate: 1.0, sentryCount: 4, bellsRequired: 3,
    sentryTypes: ['scribe', 'moth', 'lamprey'],
    palette: { floor: '#1e2233', floorAlt: '#262b40', wall: '#3d4666', wallTop: '#5a6690', accent: '#c9b8ff', water: '#2e6fa8', glow: '#e3d8ff' },
    mazes: ['Catalogue of Low Water', 'The Reading Deep', 'Inkwell Stacks', 'Marginalia Hall'],
    lore: 'Every chart in the archive ends the same way: a blue line, rising.',
  },
  {
    id: 'chapel',
    name: 'Chapel of Low Water',
    epithet: 'Pews like ribs; the altar is a tide gauge',
    algorithm: 'prim',
    cols: 35, rows: 23,
    tideRate: 1.08, sentryCount: 5, bellsRequired: 3,
    sentryTypes: ['warden', 'moth', 'scribe'],
    palette: { floor: '#23202e', floorAlt: '#2c2839', wall: '#47405e', wallTop: '#655c85', accent: '#e8dcc0', water: '#33689e', glow: '#fff3d6' },
    mazes: ['Nave of Ebb', 'The Candle Transept', 'Vesper Steps', 'Reliquary of Salt'],
    lore: 'The congregation sang the tide out every evening. One evening it sang back.',
  },
  {
    id: 'customs',
    name: 'Customs House Maze',
    epithet: 'Stamped, sealed, and slowly filling with seawater',
    algorithm: 'kruskal',
    cols: 37, rows: 25,
    tideRate: 1.12, sentryCount: 5, bellsRequired: 4,
    sentryTypes: ['warden', 'crab', 'heron'],
    palette: { floor: '#1f2a2e', floorAlt: '#27363b', wall: '#41585e', wallTop: '#5f7f87', accent: '#7fd0c9', water: '#2e7fa8', glow: '#b0fff4' },
    mazes: ['Manifest Corridor', 'The Duty Vault', 'Sealed Cargo Court', 'Inspector\'s Stair'],
    lore: 'Nothing leaves the harbour without a stamp. The tide has a stamp now.',
  },
  {
    id: 'observatory',
    name: 'Drowned Observatory',
    epithet: 'They charted the moon and missed the water at their feet',
    algorithm: 'wilson',
    cols: 39, rows: 25,
    tideRate: 1.18, sentryCount: 6, bellsRequired: 4,
    sentryTypes: ['moth', 'scribe', 'heron'],
    palette: { floor: '#141c30', floorAlt: '#1a2440', wall: '#2e3d66', wallTop: '#46598c', accent: '#8ab8ff', water: '#2e6fd8', glow: '#cfe4ff' },
    mazes: ['Meridian Hall', 'The Brass Orrery', 'Starpool Gallery', 'Eclipse Stair'],
    lore: 'The last entry in the log: "The moon is pulling something closer."',
  },
  {
    id: 'bathhouse',
    name: 'Imperial Bathhouse',
    epithet: 'Marble pools that fill themselves, whether invited or not',
    algorithm: 'backtracker',
    cols: 41, rows: 27,
    tideRate: 1.24, sentryCount: 6, bellsRequired: 4,
    sentryTypes: ['heron', 'lamprey', 'ember'],
    palette: { floor: '#2e2430', floorAlt: '#382c3a', wall: '#5c4763', wallTop: '#80668a', accent: '#e87fa8', water: '#3a7fb8', glow: '#ffc9dd' },
    mazes: ['Tepidarium Steps', 'The Rose Pool', 'Steam Vault', 'Emperor\'s Drain'],
    lore: 'The emperor bathed at high tide only. The bathhouse remembers.',
  },
  {
    id: 'mint',
    name: 'The Flooded Mint',
    epithet: 'Coins struck with a wave on one side, a bell on the other',
    algorithm: 'prim',
    cols: 43, rows: 27,
    tideRate: 1.3, sentryCount: 7, bellsRequired: 4,
    sentryTypes: ['warden', 'ember', 'crab'],
    palette: { floor: '#2a2616', floorAlt: '#35301c', wall: '#5e532e', wallTop: '#857742', accent: '#ffd97a', water: '#2e7fa8', glow: '#ffe9a8' },
    mazes: ['Die and Counterdie', 'The Bullion Sump', 'Assay Corridor', 'Vault of Small Change'],
    lore: 'They minted a coin for the ferryman. He raised his price.',
  },
  {
    id: 'lighthouse',
    name: 'Lighthouse Foundations',
    epithet: 'The light still turns, far below the harbour floor',
    algorithm: 'kruskal',
    cols: 45, rows: 29,
    tideRate: 1.38, sentryCount: 8, bellsRequired: 5,
    sentryTypes: ['heron', 'warden', 'moth', 'lamprey'],
    palette: { floor: '#18242e', floorAlt: '#1f2f3a', wall: '#38505e', wallTop: '#527385', accent: '#fff3b0', water: '#2e8fd8', glow: '#fff8d0' },
    mazes: ['Keeper\'s Descent', 'The Turning Dark', 'Lamp Oil Gallery', 'Foundation Ring'],
    lore: 'Ships still steer by it. They arrive at the bottom, politely.',
  },
  {
    id: 'ninthbell',
    name: 'The Ninth Bell Deep',
    epithet: 'Ring it, and the whole harbour holds its breath',
    algorithm: 'wilson',
    cols: 47, rows: 31,
    tideRate: 1.5, sentryCount: 9, bellsRequired: 5,
    sentryTypes: ['bellwraith', 'warden', 'heron', 'ember', 'scribe'],
    palette: { floor: '#101820', floorAlt: '#16202a', wall: '#2a3d4d', wallTop: '#40607a', accent: '#6fd3f2', water: '#1f6fd8', glow: '#aee9ff' },
    mazes: ['Approach of Echoes', 'The Drowned Choir', 'Yoke of the Deep', 'Ninth Bell Chamber'],
    lore: 'Eight bells hold the tide. The ninth decides where it goes.',
  },
];

export function districtAt(index) {
  return DISTRICTS[Math.max(0, Math.min(DISTRICTS.length - 1, index))];
}

export function mazeName(districtIndex, mazeIndex) {
  return districtAt(districtIndex).mazes[mazeIndex % 4];
}

export function mazeGlobalIndex(districtIndex, mazeIndex) {
  return districtIndex * 4 + mazeIndex;
}

export function isUnlocked(progress, districtIndex, mazeIndex) {
  const global = mazeGlobalIndex(districtIndex, mazeIndex);
  if (global === 0) return true;
  return progress.completed.includes(global - 1) || progress.completed.includes(global);
}

export function campaignTotals(progress) {
  let bells = 0;
  let gems = 0;
  let bestTime = null;
  for (const record of Object.values(progress.records || {})) {
    bells += record.bells || 0;
    gems += record.gems || 0;
    if (bestTime === null || record.time < bestTime) bestTime = record.time;
  }
  return {
    completed: progress.completed.length,
    total: 48,
    bells,
    gems,
    bestTime,
    percent: Math.round((progress.completed.length / 48) * 100),
  };
}
