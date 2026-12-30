// js/tombMeta.js
// The Patient Dynasty: a queen who has ruled for four thousand years, thirty-one of them alive (units painted by
// js/tombArt.js, engines by js/tombSiegeArt.js, warlords in js/tombDirectors.js). Kept art-free so the simulation
// can import it. What they do that nobody else does is in js/sim/tomb.js:
//   wakes   whoever has it lies where he fell until somebody wakes him, once, at half health
//   rite    { type, count, time } an Embalmer: stops before the wall, and after so many s so many get up round him, once
//   fly     { carries } a Soul Bird: brings the soul of each man of yours who dies to one of the fallen
//   digs    goes under a wall and comes up behind it
//   drive   { from, to, len, wide, speed, dmg, push, cd } a chariot: with a foe that far off it drives
//           through everybody on its way and out on the other side
//   hauls   blocks of the Great Ramp in his arms at once (js/sim/ramp.js)

const F = 'tomb';
export const TOMB_UNIT_TYPES = {
  tomb_lidbearer: { id: 'tomb_lidbearer', name: 'Lidbearer', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -38, barW: 18 },
  tomb_bowman: { id: 'tomb_bowman', name: 'Tomb Bowman', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -38, barW: 16 },
  tomb_mummy: { id: 'tomb_mummy', name: 'Mummy', faction: F, hitPhase: 0.52, baseScale: 0.98, barY: -36, barW: 15 },
  tomb_beetle: { id: 'tomb_beetle', name: 'Grave Beetle', faction: F, hitPhase: 0.48, baseScale: 1.0, barY: -26, barW: 18 },
  tomb_embalmer: { id: 'tomb_embalmer', name: 'Embalmer', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -42, barW: 18 },
  tomb_chariot: { id: 'tomb_chariot', name: 'Chariot', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -50, barW: 34 },
  tomb_soulbird: { id: 'tomb_soulbird', name: 'Soul Bird', faction: F, hitPhase: 0.50, baseScale: 1.06, barY: -82, barW: 28 },
  tomb_colossus: { id: 'tomb_colossus', name: 'Colossus', faction: F, hitPhase: 0.56, baseScale: 1.16, barY: -90, barW: 44 },
  tomb_queen: { id: 'tomb_queen', name: 'Queen Tiaret', faction: F, hitPhase: 0.50, baseScale: 1.24, barY: -50, barW: 32 },
  tomb_keeper: { id: 'tomb_keeper', name: 'Nebamun', faction: F, hitPhase: 0.48, baseScale: 1.16, barY: -50, barW: 32 }, // (their faces only)
  tomb_architect: { id: 'tomb_architect', name: 'Senu', faction: F, hitPhase: 0.48, baseScale: 1.14, barY: -50, barW: 32 },
  tomb_mason: { id: 'tomb_mason', name: 'Pyramid Mason', faction: F, hitPhase: 0.48, baseScale: 1.0, barY: -46, barW: 16 }, // (garrison only)
};

/** Stats, merged into INVADERS (js/config.js). */
export const TOMB_UNITS = {
  tomb_lidbearer: {
    id: 'tomb_lidbearer', name: 'Lidbearer', faction: F, hp: 66, dmg: 11, range: 30, atkDur: 1.15,
    speed: 45, bounty: 9, chip: 5, wakes: true,
    armor: { arrow: 0.4, melee: 0.1 },
    blurb: 'He was buried with everything he would need, and he has brought the lid: 40% less from arrows, 10% less from blades. Bolts go through it.',
  },
  tomb_mummy: {
    id: 'tomb_mummy', name: 'Mummy', faction: F, hp: 38, dmg: 7, range: 22, atkDur: 1.3,
    speed: 36, bounty: 3, chip: 3, wakes: true, hauls: 1,
    blurb: 'Cooks, clerks and servants, all buried with their king. Nobody counted them. They come in very big numbers, and an Embalmer wakes a whole crowd of them. The dark ones he woke pay no gold.',
  },
  tomb_bowman: {
    id: 'tomb_bowman', name: 'Tomb Bowman', faction: F, hp: 42, dmg: 11, range: 185, atkDur: 2.2,
    speed: 43, bounty: 12, chip: 0, arrowArc: 0.3, proj: 'tombarrow', wakes: true,
    blurb: 'He takes his time. His arrow finds the man behind the shield: no shield or armour stops it.',
  },
  tomb_beetle: {
    id: 'tomb_beetle', name: 'Grave Beetle', faction: F, hp: 96, dmg: 14, range: 27, atkDur: 1.0,
    speed: 56, bounty: 18, chip: 6, noClimb: true, digs: true, aggroR: 180, wakes: true,
    armor: { arrow: 0.3, melee: 0 },
    blurb: 'What your wall is built on does not interest it: it DIGS IN before the wall and comes up in the yard behind it. The moving earth shows where. Have somebody waiting.',
  },
  tomb_embalmer: {
    id: 'tomb_embalmer', name: 'Embalmer', faction: F, hp: 140, dmg: 10, range: 30, atkDur: 1.5,
    speed: 42, bounty: 22, chip: 3, rite: { type: 'tomb_mummy', count: 20, time: 8 }, noClimb: true, wakes: true,
    blurb: 'He stops before your wall and the ground opens round him. When his RITE is done TWENTY MUMMIES get up at once, and they pay no gold. Kill him before that and nobody does: all who shoot go for him, or ride out.',
  },
  tomb_chariot: {
    id: 'tomb_chariot', name: 'Chariot', faction: F, hp: 190, dmg: 17, range: 36, atkDur: 1.3,
    speed: 84, bounty: 28, chip: 8, noClimb: true, aggroR: 200, wakes: true,
    armor: { arrow: 0.25, melee: 0 },
    drive: { from: 44, to: 105, len: 150, wide: 15, speed: 165, dmg: 26, push: 20, cd: 5 },
    blurb: 'It was the fastest thing in the world when it was built. DRIVES THROUGH a whole line of men and out on the other side, then needs a while to turn. Useless without room.',
  },
  tomb_soulbird: {
    id: 'tomb_soulbird', name: 'Soul Bird', faction: F, hp: 120, dmg: 0, range: 30, atkDur: 1.6,
    speed: 80, bounty: 30, chip: 0, noClimb: true, fly: { carries: true, high: 62, speed: 84 },
    blurb: 'It never lands. When one of your men dies it takes his SOUL across the field, and one of the fallen stands up. Only arrows and bolts reach it; shoot it down on the way and the soul is lost.',
  },
  tomb_colossus: {
    id: 'tomb_colossus', name: 'Colossus', faction: F, hp: 860, dmg: 44, range: 50, atkDur: 2.3,
    speed: 21, bounty: 80, chip: 52, wallBreaker: true, towering: true, noClimb: true, stone: true, cleave: 2, hauls: 5, wakes: true,
    armor: { arrow: 0.65, melee: 0 },
    blurb: 'He sat at the door of the tomb for four thousand years, until somebody knocked. Arrows only chip him (-65%) and he breaks walls (52 per blow). Bolts (2.6x), oil and halberds.',
  },
  tomb_queen: {
    id: 'tomb_queen', name: 'Queen Tiaret', faction: F, hp: 620, dmg: 32, range: 38, atkDur: 1.4,
    speed: 32, bounty: 100, chip: 24, cleave: 2, aggroR: 160,
    armor: { arrow: 0.3, melee: 0.1 },
    blurb: 'Comes in person for a rent that was not paid, a third stronger for every other bill still open. Pay all three and you will never meet her.',
  },
};
