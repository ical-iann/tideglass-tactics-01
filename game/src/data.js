// Tideglass Banner — unit classes, terrain and campaign missions.
// Every name, class and map here is original to this game.

export const COLS = 12;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Salt Flat', cost: 1, cover: 0, pass: true, blurb: 'Open ground. No cover.' },
  F: { name: 'Reedwood', cost: 2, cover: 2, pass: true, blurb: '+2 DEF cover, costs 2 to enter.' },
  H: { name: 'Glass Hill', cost: 2, cover: 1, pass: true, blurb: '+1 DEF, +2 DMG and +1 range from high ground.' },
  W: { name: 'Tidewater', cost: 99, cover: 0, pass: false, blurb: 'Deep water. Nobody crosses.' },
  B: { name: 'Drift Bridge', cost: 1, cover: 0, pass: true, blurb: 'A plank bridge over the tide.' },
  S: { name: 'Tide Shrine', cost: 1, cover: 1, pass: true, blurb: 'Heals 4 HP at the start of your turn.' },
  R: { name: 'Basalt Rock', cost: 99, cover: 0, pass: false, blurb: 'Solid rock. Blocks movement.' },
};

export const CLASSES = {
  warden: {
    title: 'Warden', glyph: 'W', hp: 34, move: 4, range: 1, dmg: 9, def: 4, spd: 5,
    color: '#f2b544', dark: '#8a5a12', ability: 'Shield Slam', abilityKind: 'slam',
    abilityText: 'Hit for 6 and shove the foe 1 tile. Stuns on a wall hit.',
    blurb: 'Armoured anchor. Holds bridges, shrugs off arrows.',
  },
  longbow: {
    title: 'Longbow', glyph: 'L', hp: 22, move: 4, range: 3, dmg: 8, def: 1, spd: 8,
    color: '#7ed957', dark: '#2f6b1e', ability: 'Pinning Shot', abilityKind: 'pin',
    abilityText: 'Range 4 shot for 6 that roots the foe for a turn.',
    blurb: 'Kills from reedwood and hills. Fragile up close.',
  },
  tidecaller: {
    title: 'Tidecaller', glyph: 'T', hp: 20, move: 4, range: 2, dmg: 10, def: 0, spd: 6,
    color: '#4fc3f7', dark: '#14507a', ability: 'Surge Nova', abilityKind: 'nova',
    abilityText: 'Blast a 3x3 area at range 3 for 7 to every foe inside.',
    blurb: 'Glass cannon. Her nova breaks packed formations.',
  },
  mender: {
    title: 'Mender', glyph: 'M', hp: 24, move: 5, range: 2, dmg: 5, def: 2, spd: 7,
    color: '#f7f3e3', dark: '#8a7a4a', ability: 'Second Dawn', abilityKind: 'heal',
    abilityText: 'Heal an ally in range 3 for 14 and cleanse root/stun.',
    blurb: 'Keeps the banner standing. Weak alone, priceless paired.',
  },
  skimmer: {
    title: 'Skimmer', glyph: 'S', hp: 25, move: 6, range: 1, dmg: 11, def: 1, spd: 10,
    color: '#c792ea', dark: '#5b2a86', ability: 'Twin Fangs', abilityKind: 'twin',
    abilityText: 'Strike twice for 6. +4 if flanking with an ally.',
    blurb: 'Fastest blade on the flats. Rewards flanking.',
  },
  brute: {
    title: 'Mud Brute', glyph: 'B', hp: 38, move: 3, range: 1, dmg: 10, def: 3, spd: 3,
    color: '#e05252', dark: '#701d1d', ability: 'Crush', abilityKind: 'slam',
    abilityText: 'A slow, enormous swing.', blurb: 'A wall of mud and muscle.',
  },
  spitter: {
    title: 'Bog Spitter', glyph: 'P', hp: 20, move: 4, range: 3, dmg: 7, def: 0, spd: 6,
    color: '#a3c14a', dark: '#4c5e14', ability: 'Acid Glob', abilityKind: 'pin',
    abilityText: 'Roots what it hits.', blurb: 'Spits from the reedwood.',
  },
  hexer: {
    title: 'Salt Hexer', glyph: 'X', hp: 19, move: 4, range: 2, dmg: 9, def: 0, spd: 7,
    color: '#ff7eb6', dark: '#7a1e4a', ability: 'Hex Nova', abilityKind: 'nova',
    abilityText: 'Area hex.', blurb: 'Curses whole formations.',
  },
  wraith: {
    title: 'Fen Wraith', glyph: 'F', hp: 23, move: 6, range: 1, dmg: 9, def: 1, spd: 9,
    color: '#9ad1d4', dark: '#2c5a5e', ability: 'Grave Touch', abilityKind: 'twin',
    abilityText: 'Two cold strikes.', blurb: 'It is already behind you.',
  },
  boss: {
    title: 'The Drowned King', glyph: 'K', hp: 64, move: 3, range: 2, dmg: 13, def: 4, spd: 4,
    color: '#ffd700', dark: '#6e5410', ability: 'Kings Tide', abilityKind: 'nova',
    abilityText: 'A royal nova.', blurb: 'He drowned once. He remembers.',
  },
};

export const HEROES = [
  { cls: 'warden', name: 'Bram' },
  { cls: 'longbow', name: 'Sella' },
  { cls: 'tidecaller', name: 'Nix' },
  { cls: 'mender', name: 'Odile' },
  { cls: 'skimmer', name: 'Perrin' },
];

export const MISSIONS = [
  {
    name: 'I. The Broken Bridge',
    goal: 'Defeat every foe. Hold the bridge, use the reedwood.',
    map: [
      '..F....W..F.',
      '.F..H..W....',
      '....F..B..R.',
      '.S.....B..F.',
      '..H....W....',
      '....F..W.H..',
      '.F.....W....',
      '...F.H.W..S.',
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [1, 6], [2, 4]],
    foes: [
      ['brute', 8, 3], ['spitter', 10, 2], ['wraith', 9, 5],
      ['hexer', 11, 4], ['brute', 10, 6], ['spitter', 9, 1],
    ],
  },
  {
    name: 'II. Shrine of Low Water',
    goal: 'Defeat every foe. The shrine heals whoever holds it.',
    map: [
      'F...R....F..',
      '..H....F....',
      '.W.W..S...H.',
      '.W.BB....F..',
      '...BB..R....',
      '.F....W.W.F.',
      '....H.W.W...',
      '..F....R..S.',
    ],
    heroes: [[0, 3], [1, 1], [0, 6], [1, 5], [2, 3]],
    foes: [
      ['wraith', 8, 2], ['hexer', 10, 3], ['brute', 9, 4], ['spitter', 11, 1],
      ['wraith', 10, 6], ['hexer', 8, 5], ['brute', 11, 5],
    ],
  },
  {
    name: 'III. The Drowned King',
    goal: 'Bring down the Drowned King and his court.',
    map: [
      '..F..W....F.',
      '.H...W.H....',
      '....FBW..R..',
      '.S...B...F..',
      '..R..B.H....',
      '....FW......',
      '.F...W...H..',
      '...H.W..F.S.',
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [1, 6], [2, 4]],
    foes: [
      ['boss', 10, 3], ['brute', 8, 2], ['brute', 8, 5], ['hexer', 11, 1],
      ['spitter', 11, 6], ['wraith', 9, 4], ['wraith', 7, 3], ['hexer', 10, 6],
    ],
  },
];

export function makeUnit(cls, name, side, x, y, id) {
  const c = CLASSES[cls];
  return {
    id, cls, name, side, x, y,
    hp: c.hp, maxHp: c.hp, move: c.move, range: c.range,
    dmg: c.dmg, def: c.def, spd: c.spd,
    moved: false, acted: false, rooted: 0, stunned: 0, flash: 0, dead: false,
    px: x, py: y, // render position (tiles, animated)
  };
}
