// js/groveMeta.js
// The Walking Wood: elves who live in a forest that walks, and wants its old ground back (units painted by
// js/groveArt.js, engines by js/groveSiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - Lady Rowan as a warlord (DIRECTORS in config.js, with faction: 'grove'), her persona and waves
//     (her art is ready: grove_lady);
//   - the Mother Root as a siege engine of its own: drawSiegeEngine(ctx, 'root', …, { faction: 'grove', rooted }) draws it,
//     nothing in the simulation knows it yet; it needs its place out of bowshot, the root crawling to the wall (rootRidge,
//     rootMouth), the living ramp (rootRamp) that men walk up, and a way to cut it;
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The root at work, the hedge (hedge) and the owl's flight (drawGroveOwl) are played
//     out in tests/grove-preview.js.
// Its HUD is ready (js/hudThemes.js, [data-race='grove'] in css/style.css, seen on tests/hud-preview.html): a warlord of this
// faction wears it at once; he needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'grove';
export const GROVE_UNIT_TYPES = {
  grove_guard: { id: 'grove_guard', name: 'Leaf Guard', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -40, barW: 16 },
  grove_archer: { id: 'grove_archer', name: 'Far Bow', faction: F, hitPhase: 0.60, baseScale: 1.02, barY: -40, barW: 16 },
  grove_twigling: { id: 'grove_twigling', name: 'Twigling', faction: F, hitPhase: 0.48, baseScale: 0.96, barY: -36, barW: 14 },
  grove_gardener: { id: 'grove_gardener', name: 'Gardener', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -42, barW: 17 },
  grove_fox: { id: 'grove_fox', name: 'Fox Rider', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -54, barW: 26 },
  grove_owl: { id: 'grove_owl', name: 'Owl Rider', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -82, barW: 28 },
  grove_birch: { id: 'grove_birch', name: 'Old Birch', faction: F, hitPhase: 0.54, baseScale: 1.1, barY: -102, barW: 42 },
  grove_lady: { id: 'grove_lady', name: 'Lady Rowan', faction: F, hitPhase: 0.50, baseScale: 1.28, barY: -44, barW: 30 },
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const GROVE_UNITS = {
  grove_guard: {
    id: 'grove_guard', name: 'Leaf Guard', faction: F, hp: 60, dmg: 12, range: 36, atkDur: 1.1,
    speed: 60, bounty: 8, chip: 4,
    plan: 'The line soldier: carries ladders, fills towers. His spear outreaches a sword. The leaf stops arrows, not blades.',
    blurb: 'A birch spear, an acorn cap, and a leaf as big as a door for a shield.',
  },
  grove_archer: {
    id: 'grove_archer', name: 'Far Bow', faction: F, hp: 42, dmg: 12, range: 235, atkDur: 1.9,
    speed: 56, bounty: 14, chip: 0, arrowArc: 0.3, proj: 'arrow',
    plan: 'Outranges the garrison: he starts shooting before your bowmen can answer.',
    blurb: 'His bow is taller than he is. The best archer in the game.',
  },
  grove_twigling: {
    id: 'grove_twigling', name: 'Twigling', faction: F, hp: 26, dmg: 8, range: 24, atkDur: 0.9,
    speed: 72, bounty: 3, chip: 3,
    plan: 'Dozens at a time. Fire scares them: boiling oil and burning engines send them running.',
    blurb: 'A knot of roots that woke up angry.',
  },
  grove_gardener: {
    id: 'grove_gardener', name: 'Gardener', faction: F, hp: 66, dmg: 8, range: 24, atkDur: 1.4,
    speed: 54, bounty: 18, chip: 2,
    plan: 'Plants a thorn hedge that arrows do not go through. It stands until it is cut down.',
    blurb: 'She digs, plants, and a hedge grows while you watch.',
  },
  grove_fox: {
    id: 'grove_fox', name: 'Fox Rider', faction: F, hp: 140, dmg: 21, range: 42, atkDur: 1.0,
    speed: 102, bounty: 25, chip: 4, noClimb: true,
    plan: 'Goes round the shields and strikes the bowmen behind them.',
    blurb: 'A fox as big as a horse. It does not charge your shields, it goes round them.',
  },
  grove_owl: {
    id: 'grove_owl', name: 'Owl Rider', faction: F, hp: 150, dmg: 15, range: 130, atkDur: 1.8,
    speed: 78, bounty: 34, chip: 0, noClimb: true, arrowArc: 0, proj: 'arrow',
    plan: 'Glides over the wall while its archer shoots down. Makes no sound. Only arrows and bolts can hit it.',
    blurb: 'You do not hear it coming.',
  },
  grove_birch: {
    id: 'grove_birch', name: 'Old Birch', faction: F, hp: 920, dmg: 52, range: 44, atkDur: 2.2,
    speed: 22, bounty: 90, chip: 58, noClimb: true,
    plan: 'Its arms break walls and gates. It falls backwards like a felled tree and hurts whoever stands behind it. One per siege, two in the last wave.',
    blurb: 'You built the castle where it used to grow. It has come back for its place.',
  },
};
