// js/drownedMeta.js
// The Black Court: dark elves, thrown out of their own kingdom for cruelty. They raid by night, from black ships, for
// prisoners, and they ride dragons. ('drowned' in the code is their old name; nothing of theirs ever sank.) (Units painted by
// js/drownedArt.js, engines by js/drownedSiegeArt.js). Kept art-free so the simulation can import it.
// Dragons are the only animals in this army.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - Prince Nerion as a warlord (DIRECTORS in config.js, with faction: 'drowned'), his persona and waves
//     (his art is ready: drowned_prince);
//   - the Great Anchor as a siege engine of its own: drawSiegeEngine(ctx, 'anchor', …, { faction: 'drowned', loaded, draw, turn })
//     draws it, nothing in the simulation knows it yet; it needs its throw, the slow haul that ends in a breach, and a chain
//     that can be cut (drawAnchor, drawChain, anchorMouth);
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The anchor at work, the dragon's pass over the rampart and the drake's climb are
//     played out in tests/drowned-preview.js (drawDrownedDragon).
// Its HUD is ready (js/hudThemes.js, [data-race='drowned'] in css/style.css, seen on tests/hud-preview.html): a warlord of this
// faction wears it at once; he needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'drowned';
export const DROWNED_UNIT_TYPES = {
  drowned_blade: { id: 'drowned_blade', name: 'Spite Blade', faction: F, hitPhase: 0.45, baseScale: 1.02, barY: -48, barW: 16 },
  drowned_spiner: { id: 'drowned_spiner', name: 'Barb Bow', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -44, barW: 16 },
  drowned_dancer: { id: 'drowned_dancer', name: 'Knife Dancer', faction: F, hitPhase: 0.45, baseScale: 1.0, barY: -44, barW: 16 },
  drowned_headsman: { id: 'drowned_headsman', name: 'Headsman', faction: F, hitPhase: 0.52, baseScale: 1.06, barY: -50, barW: 18 },
  drowned_drake: { id: 'drowned_drake', name: 'Drake Rider', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -56, barW: 28 },
  drowned_dragon: { id: 'drowned_dragon', name: 'Dragon Rider', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -84, barW: 30 },
  drowned_sisters: { id: 'drowned_sisters', name: 'The Three Sisters', faction: F, hitPhase: 0.54, baseScale: 1.1, barY: -92, barW: 44 },
  drowned_prince: { id: 'drowned_prince', name: 'Prince Nerion', faction: F, hitPhase: 0.50, baseScale: 1.2, barY: -58, barW: 30 },
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const DROWNED_UNITS = {
  drowned_blade: {
    id: 'drowned_blade', name: 'Spite Blade', faction: F, hp: 58, dmg: 13, range: 26, atkDur: 0.9,
    speed: 66, bounty: 9, chip: 5,
    plan: 'The line soldier: carries ladders, fills towers. Two cuts in every attack; the art shows both.',
    blurb: 'Tall, thin and quick. He cuts twice where your man cuts once.',
  },
  drowned_spiner: {
    id: 'drowned_spiner', name: 'Barb Bow', faction: F, hp: 44, dmg: 5, range: 170, atkDur: 1.7,
    speed: 58, bounty: 13, chip: 0, arrowArc: 0.1, proj: 'arrow',
    plan: 'Three barbs per attack (at 0.50, 0.62 and 0.74 of the swing), each one weak and poisoned: the wound hurts for a few seconds more.',
    blurb: 'A bow that loads itself from a box. Three barbs in a row, all of them poisoned.',
  },
  drowned_dancer: {
    id: 'drowned_dancer', name: 'Knife Dancer', faction: F, hp: 62, dmg: 16, range: 26, atkDur: 1.0,
    speed: 78, bounty: 16, chip: 0,
    plan: 'The spin cuts everyone around her. Half the arrows miss.',
    blurb: 'Two saw-edged knives and no armour. Half the arrows only find her hair.',
  },
  drowned_headsman: {
    id: 'drowned_headsman', name: 'Headsman', faction: F, hp: 96, dmg: 30, range: 34, atkDur: 2.0,
    speed: 54, bounty: 19, chip: 6,
    plan: 'Kills outright any man who is already badly hurt.',
    blurb: 'A silver skull for a face, and one very long sword. He only has to be asked once.',
  },
  drowned_drake: {
    id: 'drowned_drake', name: 'Drake Rider', faction: F, hp: 170, dmg: 24, range: 46, atkDur: 1.2,
    speed: 90, bounty: 28, chip: 8,
    plan: 'Climbs bare wall without a ladder, at a run.',
    blurb: 'A young dragon that has not grown its wings yet. It does not stop at the wall.',
  },
  drowned_dragon: {
    id: 'drowned_dragon', name: 'Dragon Rider', faction: F, hp: 230, dmg: 20, range: 70, atkDur: 1.8,
    speed: 84, bounty: 42, chip: 0, noClimb: true,
    plan: 'Flies along the rampart; the poison hits everyone under it and shields do not stop it. Only arrows and bolts can hit it.',
    blurb: 'It does not breathe fire. It breathes poison.',
  },
  drowned_sisters: {
    id: 'drowned_sisters', name: 'The Three Sisters', faction: F, hp: 900, dmg: 34, range: 60, atkDur: 2.2,
    speed: 24, bounty: 92, chip: 46, noClimb: true,
    plan: 'Each head strikes a different man (at 0.36, 0.52 and 0.68 of the swing). The heads fall one by one as it is hurt. One per siege, two in the last wave.',
    blurb: 'One dragon, three heads, and they have not agreed on anything in four hundred years.',
  },
};
