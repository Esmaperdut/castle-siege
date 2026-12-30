// js/pitMeta.js
// The Brimstone Host: demons. Hell is full, and they are looking for somewhere with thick walls and a view (units
// painted by js/pitArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - Duke Asmorel as a warlord (DIRECTORS in config.js, with faction: 'pit'), his persona and waves; the same art
//     (pit_duke) is meant for their Commander when the player defends with them;
//   - a garrison of theirs (js/garrisons.js), with the Slag Mason (pit_mason) as its builder;
//   - siege engines: none are drawn yet, they would use the human ones;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below.
// Its HUD is ready (js/hudThemes.js, [data-race='pit'] in css/style.css, seen on tests/hud-preview.html): a warlord of this
// faction wears it at once; he needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'pit';
export const PIT_UNIT_TYPES = {
  pit_imp: { id: 'pit_imp', name: 'Cinder Imp', faction: F, hitPhase: 0.46, baseScale: 0.94, barY: -34, barW: 14 },
  pit_guard: { id: 'pit_guard', name: 'Pit Guard', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -44, barW: 18 },
  pit_thrower: { id: 'pit_thrower', name: 'Coal Thrower', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -42, barW: 16 },
  pit_hound: { id: 'pit_hound', name: 'Two-Headed Hound', faction: F, hitPhase: 0.48, baseScale: 1.02, barY: -34, barW: 24 },
  pit_gaoler: { id: 'pit_gaoler', name: 'Gaoler', faction: F, hitPhase: 0.52, baseScale: 1.12, barY: -44, barW: 22 },
  pit_nightmare: { id: 'pit_nightmare', name: 'Nightmare Rider', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -62, barW: 26 },
  pit_fury: { id: 'pit_fury', name: 'Fury', faction: F, hitPhase: 0.52, baseScale: 1.0, barY: -80, barW: 24 },
  pit_lord: { id: 'pit_lord', name: 'Pit Lord', faction: F, hitPhase: 0.54, baseScale: 1.12, barY: -96, barW: 44 },
  pit_duke: { id: 'pit_duke', name: 'Duke Asmorel', faction: F, hitPhase: 0.50, baseScale: 1.24, barY: -50, barW: 32 },
  pit_mason: { id: 'pit_mason', name: 'Slag Mason', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -42, barW: 16 }, // (garrison only)
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const PIT_UNITS = {
  pit_imp: {
    id: 'pit_imp', name: 'Cinder Imp', faction: F, hp: 24, dmg: 7, range: 22, atkDur: 0.8,
    speed: 72, bounty: 3, chip: 2,
    plan: 'The crowd. When one dies it bursts, and burns whoever stands next to it a little, friend or foe.',
    blurb: 'Ash, teeth and a hooked knife. Its hair is on fire, and it has never noticed.',
  },
  pit_guard: {
    id: 'pit_guard', name: 'Pit Guard', faction: F, hp: 88, dmg: 14, range: 36, atkDur: 1.15,
    speed: 48, bounty: 11, chip: 6,
    plan: 'The line soldier: carries ladders, fills towers. Boiling oil and fire do nothing to him.',
    blurb: 'Hooves, black iron and a trident. You can pour all the oil you like on him. He finds it pleasant.',
  },
  pit_thrower: {
    id: 'pit_thrower', name: 'Coal Thrower', faction: F, hp: 48, dmg: 12, range: 180, atkDur: 2.0,
    speed: 50, bounty: 14, chip: 2, arrowArc: 0.35, proj: 'arrow',
    plan: 'Where his coal lands the ground burns for 3 seconds.',
    blurb: 'He carries his fire on his back, and picks the hottest coal with his bare hand.',
  },
  pit_hound: {
    id: 'pit_hound', name: 'Two-Headed Hound', faction: F, hp: 105, dmg: 13, range: 32, atkDur: 0.8,
    speed: 112, bounty: 18, chip: 3, noClimb: true,
    plan: 'Bites two men at once. Goes for whoever is hurt.',
    blurb: 'Two heads and one dinner. They have been arguing about it since before your castle was built.',
  },
  pit_gaoler: {
    id: 'pit_gaoler', name: 'Gaoler', faction: F, hp: 190, dmg: 20, range: 60, atkDur: 1.7,
    speed: 40, bounty: 26, chip: 9,
    plan: 'Throws his hook and drags one of your men out of the line towards him.',
    blurb: 'He has the keys to everywhere, and no room left. He takes prisoners all the same.',
  },
  pit_nightmare: {
    id: 'pit_nightmare', name: 'Nightmare Rider', faction: F, hp: 180, dmg: 26, range: 46, atkDur: 1.2,
    speed: 98, bounty: 32, chip: 6, noClimb: true,
    plan: 'Leaves a trail of fire where it has charged.',
    blurb: 'A black horse with a burning mane. It has not slept for a thousand years, and it blames you.',
  },
  pit_fury: {
    id: 'pit_fury', name: 'Fury', faction: F, hp: 90, dmg: 18, range: 30, atkDur: 1.1,
    speed: 92, bounty: 24, chip: 0, noClimb: true,
    plan: 'Flies over the wall and lands among the bowmen.',
    blurb: 'Leather wings, a barbed spear and a scream that carries for miles.',
  },
  pit_lord: {
    id: 'pit_lord', name: 'Pit Lord', faction: F, hp: 1150, dmg: 58, range: 58, atkDur: 2.1,
    speed: 22, bounty: 100, chip: 60, noClimb: true,
    plan: 'His whip strikes everyone in a long line, also up on the wall. One per siege, two in the last wave.',
    blurb: 'Wings too small to carry him and a whip of fire. He walked here, and it has not improved his temper.',
  },
};
