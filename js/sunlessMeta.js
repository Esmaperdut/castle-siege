// js/sunlessMeta.js
// The Sunless: raiders from the far north, where the sun stopped rising (units painted by js/sunlessArt.js,
// engines by js/sunlessSiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - Queen Hravna as a warlord (DIRECTORS in config.js, with faction: 'sunless'), her persona and waves
//     (her art is ready: sunless_queen). The army is meant to be small: about a third of the usual numbers;
//   - the Black Sun as a siege engine of its own: drawSiegeEngine(ctx, 'sun', …, { faction: 'sunless', lit }) draws it,
//     nothing in the simulation knows it yet; it needs its place out of bowshot, its aim and the dark on the wall (nightfall);
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The Black Sun, the harpoon and the raven's catch are played out in
//     tests/sunless-preview.js (drawBlackSun, nightfall, drawSunlessHarpooner, drawSunlessRaven).
// Its HUD is ready (js/hudThemes.js, [data-race='sunless'] in css/style.css, seen on tests/hud-preview.html): a warlord of this
// faction wears it at once; he needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'sunless';
export const SUNLESS_UNIT_TYPES = {
  sunless_reaver: { id: 'sunless_reaver', name: 'Night Reaver', faction: F, hitPhase: 0.50, baseScale: 1.06, barY: -36, barW: 17 },
  sunless_harpooner: { id: 'sunless_harpooner', name: 'Harpooner', faction: F, hitPhase: 0.55, baseScale: 1.04, barY: -36, barW: 17 },
  sunless_sworn: { id: 'sunless_sworn', name: 'Antler Sworn', faction: F, hitPhase: 0.50, baseScale: 1.16, barY: -48, barW: 20 },
  sunless_halfbear: { id: 'sunless_halfbear', name: 'Half-Bear', faction: F, hitPhase: 0.50, baseScale: 1.14, barY: -40, barW: 22 },
  sunless_elk: { id: 'sunless_elk', name: 'Elk Rider', faction: F, hitPhase: 0.50, baseScale: 1.06, barY: -60, barW: 26 },
  sunless_raven: { id: 'sunless_raven', name: 'Great Raven', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -66, barW: 24 },
  sunless_mammoth: { id: 'sunless_mammoth', name: 'Night Mammoth', faction: F, hitPhase: 0.54, baseScale: 1.12, barY: -86, barW: 42 },
  sunless_queen: { id: 'sunless_queen', name: 'Queen Hravna', faction: F, hitPhase: 0.50, baseScale: 1.3, barY: -46, barW: 32 },
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const SUNLESS_UNITS = {
  sunless_reaver: {
    id: 'sunless_reaver', name: 'Night Reaver', faction: F, hp: 120, dmg: 18, range: 27, atkDur: 1.0,
    speed: 56, bounty: 14, chip: 7,
    plan: 'The line soldier: carries ladders, fills towers. Worth two men, and comes in tens, never in hundreds.',
    blurb: 'Bare arms, a wolf\'s fur and the black sun on his shield. One of him is worth two of yours.',
  },
  sunless_harpooner: {
    id: 'sunless_harpooner', name: 'Harpooner', faction: F, hp: 80, dmg: 14, range: 150, atkDur: 2.4,
    speed: 54, bounty: 18, chip: 0, arrowArc: 0.12, proj: 'arrow',
    plan: 'The harpoon has a rope on it: whoever it hits is dragged off the wall into the crowd. A shield stops it.',
    blurb: 'A whale hunter in a sealskin hood. He pulls your men off the wall.',
  },
  sunless_sworn: {
    id: 'sunless_sworn', name: 'Antler Sworn', faction: F, hp: 210, dmg: 32, range: 34, atkDur: 1.5,
    speed: 44, bounty: 28, chip: 12,
    plan: 'The sweep hits everyone in front of him.',
    blurb: 'Gave his face to the dark and grew antlers for it. His sword is as long as he is.',
  },
  sunless_halfbear: {
    id: 'sunless_halfbear', name: 'Half-Bear', faction: F, hp: 190, dmg: 26, range: 27, atkDur: 0.9,
    speed: 64, bounty: 26, chip: 9,
    plan: 'Heals while he is killing.',
    blurb: 'A man on one side, a bear on the other, and the bear is winning.',
  },
  sunless_elk: {
    id: 'sunless_elk', name: 'Elk Rider', faction: F, hp: 220, dmg: 28, range: 42, atkDur: 1.2,
    speed: 92, bounty: 30, chip: 6, noClimb: true,
    plan: 'Leaps over barricades and over the first line of men.',
    blurb: 'A black elk with antlers wider than a gate. It does not gallop, it leaps.',
  },
  sunless_raven: {
    id: 'sunless_raven', name: 'Great Raven', faction: F, hp: 110, dmg: 16, range: 26, atkDur: 1.2,
    speed: 88, bounty: 30, chip: 0, noClimb: true,
    plan: 'Dives on the rampart, picks up one bowman and drops him outside. Only arrows and bolts can hit it.',
    blurb: 'As big as a horse. It takes your bowmen away one at a time.',
  },
  sunless_mammoth: {
    id: 'sunless_mammoth', name: 'Night Mammoth', faction: F, hp: 950, dmg: 60, range: 54, atkDur: 2.0,
    speed: 24, bounty: 90, chip: 60, noClimb: true,
    plan: 'Breaks walls and gates with its tusks; the harpooner on its back is level with the rampart. One per siege, two in the last wave.',
    blurb: 'The tallest thing in the game: it looks over your wall.',
  },
};
