// The harbour's written memory. Scrolls, bell inscriptions, tide warnings
// and the keeper's running commentary are assembled combinatorially from
// fragment banks, so the game can speak well over nine hundred distinct
// lines without a single one being repeated verbatim by rote.

import { Rng } from './rng.js';

const SCROLL_OPENERS = [
  'Recovered from a bottle, third shelf of the drowned archive:',
  'Chalked on a slate, still legible under the algae:',
  'From the keeper\'s log, the ink running like a small river:',
  'A fishwife\'s note, weighted with a lead sinker:',
  'Carved into the yoke-beam by a patient hand:',
  'The last page of a tide table, annotated in fury:',
  'A customs form, filled in by someone who had stopped caring:',
  'Pinned beneath a brass nail above the waterline:',
  'From a sermon nobody stayed to hear the end of:',
  'Scratched on a coin blank, worth more than the coin:',
  'A child\'s copybook, the letters getting braver:',
  'Dictated to the harbour gull, who wrote it down wrong:',
];

const SCROLL_SUBJECTS = [
  'the ninth bell',
  'the old harbourmaster',
  'a ferryman with no passengers',
  'the woman who rang the fog bell',
  'the tide itself',
  'a ropewalk apprentice',
  'the customs inspector',
  'the lighthouse keeper\'s cat',
  'an orchid that learned to swim',
  'the bellfounder\'s youngest daughter',
  'a scribe who catalogued drownings',
  'the emperor, on his last bath',
  'a gull with a brass ring',
  'the mint-master\'s ghost',
];

const SCROLL_DEEDS = [
  'counted the bells every evening and always found eight',
  'left a lantern burning in a window that no longer exists',
  'traded a name for a dry pair of boots',
  'taught the water a song it has not forgotten',
  'stamped the flood\'s manifest and waved it through',
  'hid a key where only the ebb could find it',
  'wrote the tide tables backwards, on purpose',
  'rang a bell that had not been cast yet',
  'paid the ferryman twice and was refused both times',
  'planted salt in the market square and waited',
  'kept the gate oiled for a ship that sank in harbour',
  'measured the flood in teacups, then in doors',
];

const SCROLL_ENDINGS = [
  'That is why the corridors remember your footsteps.',
  'So ring gently, and never answer an echo.',
  'The water keeps the receipt. It always does.',
  'If you find the ninth, do not ask who hung it.',
  'Walk the high stones. The low ones are listening.',
  'Every bell you ring buys the city one more breath.',
  'The exit is not locked. It is merely unconvinced.',
  'Dry socks are a kind of prayer here.',
  'Count your steps. The tide is counting them too.',
  'What the flood takes, the bells negotiate back.',
  'Leave a gem for the gull. It is only polite.',
  'The harbour forgives everything except silence.',
];

const BELL_LINES = [
  'The note rolls down the corridor and the water hesitates.',
  'Somewhere above, a gull applauds with both wings.',
  'The flood steps back like a scolded dog.',
  'Dust, salt and old songs shake loose from the beams.',
  'The bell remembers being rung for weddings. It approves.',
  'A deep bronze sigh. The tide loses its nerve.',
  'Every torch in earshot stands a little straighter.',
  'The echo finds the exit gate and knocks twice.',
];

const TIDE_WARNINGS = [
  'Water is shouldering through the low corridors.',
  'The flood has found the market steps again.',
  'You can hear the harbour rearranging the furniture.',
  'Low stones vanish. The chart in your head redraws itself.',
  'The tide is past the second mark on the chapel door.',
  'Somewhere a siphon opens its eye.',
  'The water is winning the argument with the floor.',
  'Foam at the junctions. The deep is sending scouts.',
];

const SENTRY_TAUNTS = [
  'Something with professional pride is looking for you.',
  'A shape crosses the junction ahead, unhurried.',
  'The sentry has your scent, or your chart, or both.',
  'Wet footprints that are not yours. Fresh ones.',
  'A bell-note, far off, in the wrong key.',
  'The corridor feels supervised.',
];

const COMMENTARY = {
  start: [
    'Down you go. The bells are waiting, the tide is not.',
    'Chart in hand, lamp lit, socks dry — for now.',
    'The gate will open when the bells have had their say.',
    'Another keeper, another flood. Ring true.',
  ],
  gem: [
    'Sea glass, polished by a patient ocean.',
    'Pocketed. The mint would have opinions.',
    'It glints like a small, saved morning.',
    'Treasure, of the pocket-sized and honest kind.',
  ],
  key: [
    'A key! Somewhere, a gate just felt a chill.',
    'Brass and purpose. The labyrinth respects both.',
    'That fits something. Everything here fits something.',
  ],
  gate: [
    'The gate swings on oiled, drowned hinges.',
    'Open. The water applauds by entering.',
    'Beyond: more corridor, but it is your corridor now.',
  ],
  chest: [
    'The lid gives with a sigh of trapped air.',
    'Smugglers never could resist a good hiding place.',
    'Loot, legally distinct from theft by several centuries.',
  ],
  portal: [
    'The world folds like a chart in a hurry.',
    'You arrive smelling faintly of elsewhere.',
    'A shortcut, with the usual fine print.',
  ],
  hurt: [
    'Caught! The sentry escorts you back, firmly.',
    'A heart lighter and a lesson heavier.',
    'The harbour keeps its keepers humble.',
  ],
  shrine: [
    'The shrine accepts your breath as payment.',
    'Old kindness, still on duty.',
    'Something ancient nods, once.',
  ],
  escape: [
    'Out! The gate closes behind you like a held breath released.',
    'Dry land, or a convincing imitation of it.',
    'The bells ring you home in bronze and salt.',
  ],
  drown: [
    'The water takes the lamp first, politely.',
    'Too deep, too long. The tide files you under "later".',
    'The harbour reclaims another keeper\'s afternoon.',
  ],
};

const HINTS = [
  'Ring bells to push the tide back and unlock the exit gate.',
  'The fog map fills as you explore — dead ends hide shrines and chests.',
  'Flooded corridors slow you down unless a shrine grants gills.',
  'Torches widen your reveal radius for the rest of the maze.',
  'Keys open gates of the same colour. Gates guard the deep rewards.',
  'Portals link distant corners; the tide cannot follow you through.',
  'A gull\'s scream alerts every sentry nearby. Walk softly.',
  'Heron sentries wait motionless, then strike fast. Watch the shallows.',
  'The exit gate needs its bells rung before it will open.',
  'Wading too deep for too long costs a heart. Keep to high stone.',
  'Scrolls are worth score, and occasionally wisdom.',
  'Your run is timed and step-counted; the ledger remembers both.',
];

const DISTRICT_ECHOES = [
  'salt and tar', 'orchid steam', 'hot bronze', 'old paper',
  'candle wax', 'stamped forms', 'starlight', 'rose water',
  'fresh coinage', 'lamp oil', 'rope hemp', 'deep echo',
];

export function scrollText(seed) {
  const rng = new Rng(seed);
  const opener = rng.pick(SCROLL_OPENERS);
  const subject = rng.pick(SCROLL_SUBJECTS);
  const deed = rng.pick(SCROLL_DEEDS);
  const ending = rng.pick(SCROLL_ENDINGS);
  return `${opener} ${capitalise(subject)} ${deed}. ${ending}`;
}

export function bellLine(rng) {
  return rng.pick(BELL_LINES);
}

export function tideWarning(rng) {
  return rng.pick(TIDE_WARNINGS);
}

export function sentryTaunt(rng) {
  return rng.pick(SENTRY_TAUNTS);
}

export function commentary(kind, rng) {
  const bank = COMMENTARY[kind] || COMMENTARY.start;
  return rng.pick(bank);
}

export function hintAt(index) {
  return HINTS[((index % HINTS.length) + HINTS.length) % HINTS.length];
}

export function districtEcho(districtIndex) {
  return DISTRICT_ECHOES[districtIndex % DISTRICT_ECHOES.length];
}

export function escapeLine(rankName, districtName, rng) {
  const verbs = ['walks out of', 'escapes', 'outruns the flood in', 'is rung home from'];
  const closers = [
    'with the chart complete and the lamp still lit',
    'while the bells argue about who helped most',
    'leaving only wet footprints and good manners',
    'as the tide applauds in foam',
    'with pockets full of sea glass and secrets',
  ];
  return `The ${rankName} ${rng.pick(verbs)} ${districtName}, ${rng.pick(closers)}.`;
}

export function ledgerLine(record, rng) {
  const moods = ['a clean run', 'a damp triumph', 'a narrow negotiation', 'a bell-rung victory'];
  return `${record.mazeName}: ${moods[Math.floor(rng.next() * moods.length)]}, `
    + `${record.bells} bells, ${record.gems} gems, ${record.steps} steps.`;
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function loreLineCount() {
  const scrolls = SCROLL_OPENERS.length * SCROLL_SUBJECTS.length
    * SCROLL_DEEDS.length * SCROLL_ENDINGS.length;
  const commentaryLines = Object.values(COMMENTARY)
    .reduce((sum, bank) => sum + bank.length, 0);
  return scrolls + BELL_LINES.length + TIDE_WARNINGS.length
    + SENTRY_TAUNTS.length + commentaryLines + HINTS.length;
}
