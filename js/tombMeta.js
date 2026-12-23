// js/tombMeta.js
// The Patient Dynasty: a queen who has ruled for four thousand years, thirty-one of them alive (units painted by
// js/tombArt.js, engines by js/tombSiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - Queen Tiaret as a warlord (DIRECTORS in config.js, with faction: 'tomb'), her persona and waves
//     (her art is ready: tomb_queen); the Mummies are drawn in three kinds so that waves can be very big;
//   - the Great Hourglass as a siege engine of its own: drawSiegeEngine(ctx, 'hourglass', …, { faction: 'tomb', run, turn, lit })
//     draws it, nothing in the simulation knows it yet; it needs its place out of bowshot, its sand (run), the moment it turns
//     over (turn, lit) and the fallen who then stand up (their death played backwards);
//   - the Grave Beetle's way under the wall (burrow, pit in js/tombSiegeArt.js) and the souls the Soul Bird carries (soul);
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The hourglass, the beetle and the bird (drawSoulBird) are played out in
//     tests/tomb-preview.js.
// The numbers are first guesses, never tried in a battle.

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
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const TOMB_UNITS = {
  tomb_lidbearer: {
    id: 'tomb_lidbearer', name: 'Lidbearer', faction: F, hp: 58, dmg: 13, range: 30, atkDur: 1.2,
    speed: 50, bounty: 9, chip: 5,
    plan: 'The line soldier: carries ladders, fills towers. The coffin lid stops most of what comes from the front; behind it he is only bones.',
    blurb: 'He was buried with everything he would need, and he has brought the lid.',
  },
  tomb_mummy: {
    id: 'tomb_mummy', name: 'Mummy', faction: F, hp: 34, dmg: 7, range: 22, atkDur: 1.4,
    speed: 34, bounty: 3, chip: 2,
    plan: 'The crowd: comes in very big numbers. Whoever it holds cannot walk away. Fire and boiling oil do far more to it.',
    blurb: 'Cooks, clerks and servants, all buried with their king. Nobody counted them.',
  },
  tomb_bowman: {
    id: 'tomb_bowman', name: 'Tomb Bowman', faction: F, hp: 40, dmg: 14, range: 200, atkDur: 2.3,
    speed: 46, bounty: 13, chip: 0, arrowArc: 0.3, proj: 'arrow',
    plan: 'His arrow turns in the air: shields do not stop it.',
    blurb: 'He takes his time. His arrow finds the man behind the shield.',
  },
  tomb_beetle: {
    id: 'tomb_beetle', name: 'Grave Beetle', faction: F, hp: 84, dmg: 15, range: 26, atkDur: 1.0,
    speed: 58, bounty: 18, chip: 6, noClimb: true,
    plan: 'Digs in before the wall and comes up behind it. The moving earth shows where it is going.',
    blurb: 'What your wall is built on does not interest it.',
  },
  tomb_embalmer: {
    id: 'tomb_embalmer', name: 'Embalmer', faction: F, hp: 70, dmg: 12, range: 32, atkDur: 1.5,
    speed: 46, bounty: 22, chip: 3,
    plan: 'Bends over a fallen soldier of his army and that soldier stands up again.',
    blurb: 'A hook, a jar, and a face that nobody has seen under the mask.',
  },
  tomb_chariot: {
    id: 'tomb_chariot', name: 'Chariot', faction: F, hp: 190, dmg: 26, range: 48, atkDur: 1.2,
    speed: 104, bounty: 28, chip: 5, noClimb: true,
    plan: 'Drives through a line of men and out on the other side, then needs a lot of room to turn.',
    blurb: 'It was the fastest thing in the world when it was built.',
  },
  tomb_soulbird: {
    id: 'tomb_soulbird', name: 'Soul Bird', faction: F, hp: 140, dmg: 18, range: 34, atkDur: 1.6,
    speed: 80, bounty: 34, chip: 0, noClimb: true,
    plan: 'Takes the soul of a man who dies on the wall and carries it over the field, where one of the fallen stands up. Only arrows and bolts can hit it.',
    blurb: 'It has the face of somebody you knew.',
  },
  tomb_colossus: {
    id: 'tomb_colossus', name: 'Colossus', faction: F, hp: 1150, dmg: 54, range: 56, atkDur: 2.3,
    speed: 20, bounty: 95, chip: 60, noClimb: true,
    plan: 'Living stone: arrows only chip him, bombs and catapults break him. One per siege, two in the last wave.',
    blurb: 'He sat at the door of the tomb for four thousand years, until somebody knocked.',
  },
};
