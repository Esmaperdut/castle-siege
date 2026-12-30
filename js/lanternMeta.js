// js/lanternMeta.js
// The Thousand Lanterns: an empire from the far east. Your castle stands where the Emperor's favourite painting shows a
// hill with a plum tree, and he does not change paintings (units painted by js/lanternArt.js). Kept art-free so the
// simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - General Asagiri as a warlord (DIRECTORS in config.js, with faction: 'lantern'), the persona and waves; the same art
//     (lantern_general) is meant for their Commander when the player defends with them;
//   - a garrison of theirs (js/garrisons.js), with the Joiner (lantern_joiner) as its builder;
//   - siege engines: none are drawn yet, they would use the human ones;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below.
// Its HUD is ready (js/hudThemes.js, [data-race='lantern'] in css/style.css, seen on tests/hud-preview.html): a warlord of
// this faction wears it at once; the warlord needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'lantern';
export const LANTERN_UNIT_TYPES = {
  lantern_spear: { id: 'lantern_spear', name: 'Straw Spear', faction: F, hitPhase: 0.50, baseScale: 0.98, barY: -42, barW: 15 },
  lantern_blade: { id: 'lantern_blade', name: 'Lacquer Blade', faction: F, hitPhase: 0.50, baseScale: 1.06, barY: -46, barW: 18 },
  lantern_bow: { id: 'lantern_bow', name: 'Tall Bow', faction: F, hitPhase: 0.58, baseScale: 1.0, barY: -44, barW: 16 },
  lantern_shadow: { id: 'lantern_shadow', name: 'Roof Shadow', faction: F, hitPhase: 0.45, baseScale: 1.0, barY: -36, barW: 16 },
  lantern_monk: { id: 'lantern_monk', name: 'Bell Monk', faction: F, hitPhase: 0.50, baseScale: 1.08, barY: -48, barW: 18 },
  lantern_rider: { id: 'lantern_rider', name: 'Storm Rider', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -66, barW: 26 },
  lantern_crane: { id: 'lantern_crane', name: 'Paper Crane', faction: F, hitPhase: 0.52, baseScale: 1.0, barY: -88, barW: 28 },
  lantern_dragon: { id: 'lantern_dragon', name: 'Lantern Dragon', faction: F, hitPhase: 0.54, baseScale: 1.08, barY: -74, barW: 48 },
  lantern_general: { id: 'lantern_general', name: 'General Asagiri', faction: F, hitPhase: 0.50, baseScale: 1.24, barY: -56, barW: 32 },
  lantern_joiner: { id: 'lantern_joiner', name: 'Joiner', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -44, barW: 16 }, // (garrison only)
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const LANTERN_UNITS = {
  lantern_spear: {
    id: 'lantern_spear', name: 'Straw Spear', faction: F, hp: 44, dmg: 9, range: 44, atkDur: 1.15,
    speed: 54, bounty: 5, chip: 3,
    plan: 'The crowd: carries ladders, fills towers. The second row strikes over the shoulders of the first.',
    blurb: 'A straw hat, a paper flag, and a spear twice as long as he is. He was a farmer until spring.',
  },
  lantern_blade: {
    id: 'lantern_blade', name: 'Lacquer Blade', faction: F, hp: 120, dmg: 26, range: 30, atkDur: 1.3,
    speed: 52, bounty: 20, chip: 6,
    plan: 'The elite. The first blow of every fight is a single cut worth three.',
    blurb: 'Bows first. That is the only warning you will get.',
  },
  lantern_bow: {
    id: 'lantern_bow', name: 'Tall Bow', faction: F, hp: 46, dmg: 13, range: 215, atkDur: 2.1,
    speed: 50, bounty: 14, chip: 0, arrowArc: 0.22, proj: 'arrow',
    plan: 'Every third arrow carries a lantern: it marks a man, and all the others shoot at him.',
    blurb: 'The bow is taller than the archer, and older.',
  },
  lantern_shadow: {
    id: 'lantern_shadow', name: 'Roof Shadow', faction: F, hp: 50, dmg: 15, range: 25, atkDur: 0.85,
    speed: 78, bounty: 15, chip: 3,
    plan: 'Climbs the bare wall without a ladder. Vanishes in smoke once, when he would have died.',
    blurb: 'Two sickles and no footsteps. You will hear about him from the others.',
  },
  lantern_monk: {
    id: 'lantern_monk', name: 'Bell Monk', faction: F, hp: 150, dmg: 16, range: 34, atkDur: 1.5,
    speed: 44, bounty: 24, chip: 8,
    plan: 'Strikes his bell: everybody of his who hears it attacks 25% faster for a while.',
    blurb: 'He carries the temple bell on his back. When he rings it, tired men remember that they are not tired.',
  },
  lantern_rider: {
    id: 'lantern_rider', name: 'Storm Rider', faction: F, hp: 170, dmg: 24, range: 46, atkDur: 1.2,
    speed: 100, bounty: 30, chip: 4, noClimb: true,
    plan: 'The silk sail on his back stops arrows from behind and above.',
    blurb: 'He rides with a sail of silk behind him. It catches the wind, and your arrows.',
  },
  lantern_crane: {
    id: 'lantern_crane', name: 'Paper Crane', faction: F, hp: 130, dmg: 22, range: 60, atkDur: 1.9,
    speed: 84, bounty: 32, chip: 4, noClimb: true,
    plan: 'Flies over the wall and drops fire pots. Fire arrows and boiling oil hurt it twice as much.',
    blurb: 'Folded from a single sheet by forty masters. Please do not hold a torch near it.',
  },
  lantern_dragon: {
    id: 'lantern_dragon', name: 'Lantern Dragon', faction: F, hp: 1000, dmg: 46, range: 80, atkDur: 2.3,
    speed: 26, bounty: 92, chip: 52, noClimb: true,
    plan: 'Spits fireworks at walls and gates. Loses a man, and a little speed, with every quarter of its health. One per siege, two in the last wave.',
    blurb: 'Silk, bamboo and five very strong men. The fireworks are real.',
  },
};
