// js/ratMeta.js
// The Undercity: the rats that live under your own castle (units painted by js/ratArt.js, engines by
// js/ratSiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - Morlo the Piper as a warlord (DIRECTORS in config.js, with faction: 'rat'), his persona and waves
//     (his art is ready: rat_piper);
//   - the Great Ladle as a siege engine of its own: drawSiegeEngine(ctx, 'ladle', …, { faction: 'rat' }) draws it,
//     nothing in the simulation knows it yet; it needs its range, aim, the lingering cloud and the thrown gliders;
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The ladle at work and the glider's flight are played out in
//     tests/rat-preview.js (drawRatLadle, drawRatGlider).
// Its HUD is ready (js/hudThemes.js, [data-race='rat'] in css/style.css, seen on tests/hud-preview.html): a warlord of this
// faction wears it at once; he needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'rat';
export const RAT_UNIT_TYPES = {
  rat_gutter: { id: 'rat_gutter', name: 'Gutter Rat', faction: F, hitPhase: 0.45, baseScale: 0.84, barY: -28, barW: 12 },
  rat_guard: { id: 'rat_guard', name: 'Drain Guard', faction: F, hitPhase: 0.50, baseScale: 0.98, barY: -32, barW: 16 },
  rat_slinger: { id: 'rat_slinger', name: 'Slinger', faction: F, hitPhase: 0.62, baseScale: 0.92, barY: -32, barW: 15 },
  rat_climber: { id: 'rat_climber', name: 'Drainpipe Thief', faction: F, hitPhase: 0.45, baseScale: 0.96, barY: -30, barW: 15 },
  rat_bellows: { id: 'rat_bellows', name: 'Bellows Rat', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -38, barW: 16 },
  rat_gnawer: { id: 'rat_gnawer', name: 'Gnawer', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -30, barW: 22 },
  rat_glider: { id: 'rat_glider', name: 'Bedsheet Glider', faction: F, hitPhase: 0.50, baseScale: 0.98, barY: -66, barW: 20 },
  rat_tangle: { id: 'rat_tangle', name: 'The Tangle', faction: F, hitPhase: 0.52, baseScale: 1.1, barY: -58, barW: 34 },
  rat_piper: { id: 'rat_piper', name: 'Morlo the Piper', faction: F, hitPhase: 0.50, baseScale: 1.28, barY: -46, barW: 30 },
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const RAT_UNITS = {
  rat_gutter: {
    id: 'rat_gutter', name: 'Gutter Rat', faction: F, hp: 18, dmg: 5, range: 23, atkDur: 0.8,
    speed: 74, bounty: 2, chip: 2,
    plan: 'Packs of ten or more. When half a pack is dead the rest run back for a few seconds.',
    blurb: 'A plum scarf and a kitchen knife. Alone it is nothing; it is never alone.',
  },
  rat_guard: {
    id: 'rat_guard', name: 'Drain Guard', faction: F, hp: 52, dmg: 9, range: 34, atkDur: 1.1,
    speed: 54, bounty: 6, chip: 4,
    plan: 'The line soldier: carries ladders, fills towers. His spear outreaches a sword.',
    blurb: 'A cooking pot for a helmet, a drain cover for a shield and a fence rail for a spear.',
  },
  rat_slinger: {
    id: 'rat_slinger', name: 'Slinger', faction: F, hp: 34, dmg: 5, range: 160, atkDur: 1.5,
    speed: 58, bounty: 8, chip: 0, arrowArc: 0.34, proj: 'arrow',
    plan: 'The glowcap bursts where it lands: men beside the target are hurt too.',
    blurb: 'Whirls a glowing mushroom round his head and lets go.',
  },
  rat_climber: {
    id: 'rat_climber', name: 'Drainpipe Thief', faction: F, hp: 44, dmg: 13, range: 24, atkDur: 0.75,
    speed: 66, bounty: 16, chip: 0,
    plan: 'Climbs bare wall with no ladder, where the garrison is thinnest.',
    blurb: 'A black rat in a plum hood, with a stolen dinner knife and fork. Bare walls do not stop him.',
  },
  rat_bellows: {
    id: 'rat_bellows', name: 'Bellows Rat', faction: F, hp: 62, dmg: 14, range: 58, atkDur: 1.8,
    speed: 44, bounty: 18, chip: 0,
    plan: 'A cloud that shields do not stop. Killed, the bellows bursts among his friends.',
    blurb: 'A fireplace bellows full of glowing mushrooms. He squeezes, and everyone in front of him coughs.',
  },
  rat_gnawer: {
    id: 'rat_gnawer', name: 'Gnawer', faction: F, hp: 150, dmg: 20, range: 30, atkDur: 1.0,
    speed: 62, bounty: 22, chip: 18, noClimb: true,
    plan: 'Ignores the men and goes for gates and wooden doors.',
    blurb: 'A big rat with a hunter\'s trap for a jaw. It eats gates.',
  },
  rat_glider: {
    id: 'rat_glider', name: 'Bedsheet Glider', faction: F, hp: 36, dmg: 12, range: 26, atkDur: 1.0,
    speed: 70, bounty: 14, chip: 0, noClimb: true,
    plan: 'Thrown by the Great Ladle: drops its glowcap, lands in the courtyard and fights on foot. In the air only arrows and bolts can hit it.',
    blurb: 'A patched bedsheet and a lot of courage.',
  },
  rat_tangle: {
    id: 'rat_tangle', name: 'The Tangle', faction: F, hp: 560, dmg: 30, range: 38, atkDur: 1.7,
    speed: 26, bounty: 58, chip: 24, noClimb: true,
    plan: 'Rolls over men and barricades. Sheds Gutter Rats as it is hurt; the last ones scatter when it falls. One per siege, two in the last wave.',
    blurb: 'Dozens of rats knotted together by their tails, rolling along as one angry hill, with a single crown to fight over.',
  },
};
