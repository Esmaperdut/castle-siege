// js/dwarfMeta.js
// The Grudge Hold: an army of dwarfs (units painted by js/dwarfArt.js, engines and the cannon by
// js/dwarfSiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - King Hargrim as a warlord (DIRECTORS in config.js, with faction: 'dwarf'), his persona and waves
//     (his art is ready: dwarf_king);
//   - the cannon as a siege engine of its own: drawSiegeEngine(ctx, 'cannon', …, { faction: 'dwarf' }) draws it,
//     nothing in the simulation knows it yet; it needs its crew, range, aim and damage;
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The copter's bombing run and the cannon at work are played out in
//     tests/dwarf-preview.js (drawDwarfCopter, drawDwarfCannon).
// The numbers are first guesses, never tried in a battle.

const F = 'dwarf';
export const DWARF_UNIT_TYPES = {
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

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const DWARF_UNITS = {
  dwarf_warrior: {
    id: 'dwarf_warrior', name: 'Hold Warrior', faction: F, hp: 95, dmg: 10, range: 25, atkDur: 1.1,
    speed: 36, bounty: 9, chip: 6,
    plan: 'The basic soldier: carries ladders, fills towers, guards the cannons.',
    blurb: 'Round helmet, ginger beard, hand axe and a round copper shield. Slower than a man, and twice as hard to kill.',
  },
  dwarf_gunner: {
    id: 'dwarf_gunner', name: 'Handgunner', faction: F, hp: 70, dmg: 24, range: 130, atkDur: 3.2,
    speed: 34, bounty: 14, chip: 0, proj: 'bolt',
    plan: 'One heavy shot that goes through shields, then a long reload. Shorter range than a bow, so he has to come close.',
    blurb: 'Brass goggles, a braided beard and a long handgun. One heavy shot, then a long reload.',
  },
  dwarf_hammer: {
    id: 'dwarf_hammer', name: 'Hammer Guard', faction: F, hp: 185, dmg: 22, range: 29, atkDur: 1.6,
    speed: 30, bounty: 26, chip: 14,
    plan: 'Heavy foot. Every third blow knocks its target back a step.',
    blurb: 'The king\'s own guard: a winged helmet, a grey beard and a hammer as big as the dwarf who swings it.',
  },
  dwarf_berserker: {
    id: 'dwarf_berserker', name: 'Oathless Berserker', faction: F, hp: 90, dmg: 18, range: 26, atkDur: 0.9,
    speed: 50, bounty: 20, chip: 6,
    plan: 'No armour, the fastest dwarf. Strikes faster the more wounded he is.',
    blurb: 'He broke his oath and wants to die well. No armour, a tall orange crest and an axe in each fist.',
  },
  dwarf_miner: {
    id: 'dwarf_miner', name: 'Tunneller', faction: F, hp: 85, dmg: 9, range: 25, atkDur: 1.2,
    speed: 38, bounty: 18, chip: 10, noClimb: true,
    plan: 'Sets his powder keg at the foot of the wall and runs. The blast hurts the wall and everyone above it; shot on the way, the keg goes off among his friends.',
    blurb: 'A candle on his helmet, a pickaxe in his hands and a powder keg on his back.',
  },
  dwarf_crew: {
    id: 'dwarf_crew', name: 'Cannon Crew', faction: F, hp: 60, dmg: 5, range: 22, atkDur: 1.2,
    speed: 38, bounty: 8, chip: 0, noClimb: true,
    plan: 'Two per cannon. A cannon with no crew does not fire.',
    blurb: 'Bald, bare-armed, in a leather apron. Loads and aims the cannon with a long ramrod.',
  },
  dwarf_copter: {
    id: 'dwarf_copter', name: 'Steam-Copter', faction: F, hp: 110, dmg: 30, range: 30, atkDur: 1.6,
    speed: 66, bounty: 32, chip: 8, noClimb: true,
    plan: 'Flies over the rampart, drops two bombs, goes home to load. Only arrows and bolts can hit it.',
    fly: { floor: 1, speed: 80, high: 46, bombs: { n: 2, r: 34, dmg: 22, load: 8 } },
    blurb: 'A copper tub with a boiler, a rotor and two bombs, flown by a dwarf whose beard never stays down.',
  },
  dwarf_ancestor: {
    id: 'dwarf_ancestor', name: 'Stone Ancestor', faction: F, hp: 620, dmg: 38, range: 34, atkDur: 2.2,
    speed: 20, bounty: 60, chip: 34, noClimb: true,
    plan: 'Very slow, hardly feels arrows, breaks gates with its fists. One per siege, two in the last wave.',
    blurb: 'A statue of the first king that got up and walked. Stone beard, stone fists, burning runes.',
  },
};
