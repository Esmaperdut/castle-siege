// js/dwarfMeta.js
// The Grudge Hold: an army of dwarfs (units painted by js/dwarfArt.js, engines and the cannon by
// js/dwarfSiegeArt.js). Kept art-free so the simulation can import it.
// Its warlords are in js/dwarfDirectors.js, what only its people and its cannon do in js/sim/dwarfs.js,
// and how the copter flies in js/sim/flight.js.

const F = 'dwarf';
export const DWARF_UNIT_TYPES = {
  dwarf_mason: { id: 'dwarf_mason', name: 'Hold Mason', faction: F, hitPhase: 0.48, baseScale: 1.0, barY: -30, barW: 16 }, // (garrison only)
  dwarf_warrior: { id: 'dwarf_warrior', name: 'Hold Warrior', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -30, barW: 16 },
  dwarf_gunner: { id: 'dwarf_gunner', name: 'Handgunner', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -30, barW: 16 },
  dwarf_hammer: { id: 'dwarf_hammer', name: 'Hammer Guard', faction: F, hitPhase: 0.52, baseScale: 1.12, barY: -34, barW: 18 },
  dwarf_berserker: { id: 'dwarf_berserker', name: 'Oathless Berserker', faction: F, hitPhase: 0.45, baseScale: 1.04, barY: -36, barW: 16 },
  dwarf_miner: { id: 'dwarf_miner', name: 'Tunneller', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -32, barW: 16 },
  dwarf_crew: { id: 'dwarf_crew', name: 'Cannon Crew', faction: F, hitPhase: 0.50, baseScale: 0.98, barY: -28, barW: 14 },
  dwarf_copter: { id: 'dwarf_copter', name: 'Steam-Copter', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -68, barW: 24 },
  dwarf_ancestor: { id: 'dwarf_ancestor', name: 'Stone Ancestor', faction: F, hitPhase: 0.54, baseScale: 1.08, barY: -66, barW: 30 },
  dwarf_king: { id: 'dwarf_king', name: 'King Hargrim', faction: F, hitPhase: 0.50, baseScale: 1.06, barY: -72, barW: 34 },
};

/** Stats, merged into INVADERS (js/config.js). */
export const DWARF_UNITS = {
  dwarf_warrior: {
    id: 'dwarf_warrior', name: 'Hold Warrior', faction: F, hp: 95, dmg: 10, range: 25, atkDur: 1.1,
    speed: 38, bounty: 9, chip: 6,
    blurb: 'Hand axe and a round copper shield. Slower than a man, and almost twice as hard to kill. Carries the ladders and fills the towers.',
  },
  dwarf_gunner: {
    id: 'dwarf_gunner', name: 'Handgunner', faction: F, hp: 70, dmg: 24, range: 135, atkDur: 3.2,
    speed: 36, bounty: 14, chip: 0, proj: 'shot', arrowArc: 0.02,
    blurb: 'One heavy shot that goes through shields, then a long reload. Shorter reach than any bow, so he has to come close: shoot him on the way.',
  },
  dwarf_hammer: {
    id: 'dwarf_hammer', name: 'Hammer Guard', faction: F, hp: 185, dmg: 22, range: 29, atkDur: 1.6,
    speed: 32, bounty: 26, chip: 14,
    armor: { arrow: 0.3, melee: 0.1 }, shove: { every: 3, push: 24 },
    blurb: 'The king\'s own guard, in plate (-30% arrows). Every THIRD blow of the great hammer throws its man back. Use Crossbowmen (3x).',
  },
  dwarf_berserker: {
    id: 'dwarf_berserker', name: 'Oathless Berserker', faction: F, hp: 90, dmg: 14, range: 26, atkDur: 0.95,
    speed: 54, bounty: 16, chip: 6,
    berserk: { maxRate: 2 }, aggroR: 200,
    blurb: 'He broke his oath and wants to die well. No armour, an axe in each fist, and he strikes FASTER the more wounded he is (up to 2x). Finish him quickly.',
  },
  dwarf_miner: {
    id: 'dwarf_miner', name: 'Tunneller', faction: F, hp: 85, dmg: 9, range: 25, atkDur: 1.2,
    speed: 40, bounty: 18, chip: 10, noClimb: true, sapper: true, aggroR: 46,
    // (coward: how he runs from his own keg; he is afraid of nothing else)
    coward: { hpFrac: 0, threatRadius: 0, allyRadius: 0, fleeT: 3, cooldown: 12 },
    keg: { wall: 110, dmg: 30, r: 46, own: 45, fuse: 2.6 },
    blurb: 'Sets his POWDER KEG at the foot of the wall and runs: 110 to the wall, and it hurts everyone near, above too. Shot on the way, the keg goes off among his friends.',
  },
  dwarf_crew: {
    id: 'dwarf_crew', name: 'Cannon Crew', faction: F, hp: 60, dmg: 5, range: 22, atkDur: 1.2,
    speed: 40, bounty: 8, chip: 2, noClimb: true,
    blurb: 'Two to each Great Cannon. With one of them it is slow, with none it is silent, until another crewman takes it over. Longbows on the wall can just reach them.',
  },
  dwarf_copter: {
    id: 'dwarf_copter', name: 'Steam-Copter', faction: F, hp: 110, dmg: 30, range: 30, atkDur: 1.6,
    speed: 66, bounty: 32, chip: 8, noClimb: true,
    fly: { floor: 1, speed: 80, high: 46, bombs: { n: 2, r: 34, dmg: 22, load: 8 } },
    blurb: 'FLIES along your ramparts, drops two bombs, goes home to load and comes again. Its shadow shows where they will fall. Only arrows and bolts reach it.',
  },
  dwarf_ancestor: {
    id: 'dwarf_ancestor', name: 'Stone Ancestor', faction: F, hp: 620, dmg: 38, range: 34, atkDur: 2.2,
    speed: 22, bounty: 60, chip: 34, wallBreaker: true, noClimb: true, stone: true, cleave: 2,
    armor: { arrow: 0.6, melee: 0 },
    blurb: 'A statue of the first king that got up and walked. Very slow, hardly feels arrows (-60%), and breaks walls and gates with its fists. Bolts (2.6x), oil and halberds.',
  },
  dwarf_king: {
    id: 'dwarf_king', name: 'King Hargrim', faction: F, hp: 780, dmg: 34, range: 38, atkDur: 1.5,
    speed: 28, bounty: 90, chip: 24, noClimb: true, cleave: 2,
    armor: { arrow: 0.35, melee: 0.1 }, grudge: { radius: 170, each: 0.05, max: 0.6 },
    blurb: 'Carried to war standing on his shield. Every dwarf killed near him is WRITTEN DOWN, and each name makes all of them hit 5% harder (up to 60%) while he lives.',
  },
};
