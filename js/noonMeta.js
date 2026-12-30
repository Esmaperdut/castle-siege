// js/noonMeta.js
// The Long Noon: lizard people who want the castle because its walls stay warm after sunset (units painted by
// js/noonArt.js, engines by js/noonSiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - King Hessak as a warlord (DIRECTORS in config.js, with faction: 'noon'), his persona and waves
//     (his art is ready: noon_king);
//   - the Noon Mirror as a siege engine of its own: drawSiegeEngine(ctx, 'mirror', …, { faction: 'noon', lit, tilt }) draws it,
//     nothing in the simulation knows it yet; it needs its place out of bowshot, the spot of light crawling along the wall
//     (mirrorEye, sunBeam, sunSpot), the burning, and the Shieldbearer who throws the light back;
//   - the Wall Stalker's climb without a ladder (drawNoonCrawl) and the tail it leaves behind (stalkerTail);
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries;
//   - the abilities in `plan` below. The mirror at work, the climb and the Stone Dropper's flight (drawNoonKite) are played
//     out in tests/noon-preview.js.
// Its HUD is ready (js/hudThemes.js, [data-race='noon'] in css/style.css, seen on tests/hud-preview.html): a warlord of this
// faction wears it at once; he needs a face in WARLORD_FACE.
// The numbers are first guesses, never tried in a battle.

const F = 'noon';
export const NOON_UNIT_TYPES = {
  noon_basker: { id: 'noon_basker', name: 'Basker', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -38, barW: 18 },
  noon_stalker: { id: 'noon_stalker', name: 'Wall Stalker', faction: F, hitPhase: 0.46, baseScale: 1.0, barY: -40, barW: 17 },
  noon_chameleon: { id: 'noon_chameleon', name: 'Chameleon', faction: F, hitPhase: 0.55, baseScale: 0.98, barY: -34, barW: 16 },
  noon_frill: { id: 'noon_frill', name: 'Frill Guard', faction: F, hitPhase: 0.50, baseScale: 1.14, barY: -42, barW: 20 },
  noon_sprinter: { id: 'noon_sprinter', name: 'Sprinter', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -56, barW: 26 },
  noon_kite: { id: 'noon_kite', name: 'Stone Dropper', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -80, barW: 28 },
  noon_hammertail: { id: 'noon_hammertail', name: 'Hammertail', faction: F, hitPhase: 0.54, baseScale: 1.14, barY: -72, barW: 44 },
  noon_king: { id: 'noon_king', name: 'King Hessak', faction: F, hitPhase: 0.50, baseScale: 1.28, barY: -46, barW: 32 },
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const NOON_UNITS = {
  noon_basker: {
    id: 'noon_basker', name: 'Basker', faction: F, hp: 72, dmg: 13, range: 28, atkDur: 1.2,
    speed: 54, bounty: 9, chip: 5,
    plan: 'The line soldier: carries ladders, fills towers. Attacks faster the longer he has stood in the sun or near a fire.',
    blurb: 'Thick skin, a stone axe, and a shield with the sun on it.',
  },
  noon_stalker: {
    id: 'noon_stalker', name: 'Wall Stalker', faction: F, hp: 46, dmg: 14, range: 27, atkDur: 0.9,
    speed: 74, bounty: 13, chip: 3,
    plan: 'Climbs the bare wall without a ladder and goes for the bowmen. The first killing blow only takes its tail: it gets away with a little life left.',
    blurb: 'Two hooked blades of black glass, and no need of a ladder.',
  },
  noon_chameleon: {
    id: 'noon_chameleon', name: 'Chameleon', faction: F, hp: 40, dmg: 11, range: 190, atkDur: 1.8,
    speed: 52, bounty: 14, chip: 0, arrowArc: 0.1, proj: 'arrow',
    plan: 'Nobody can aim at him until he has shot. Towers see him from farther away.',
    blurb: 'You cannot see him until the dart is in the air.',
  },
  noon_frill: {
    id: 'noon_frill', name: 'Frill Guard', faction: F, hp: 130, dmg: 24, range: 36, atkDur: 1.5,
    speed: 48, bounty: 22, chip: 12,
    plan: 'His frill opens as he strikes and pushes the men around him back a step.',
    blurb: 'Calm until he hits you.',
  },
  noon_sprinter: {
    id: 'noon_sprinter', name: 'Sprinter', faction: F, hp: 150, dmg: 22, range: 44, atkDur: 1.0,
    speed: 108, bounty: 26, chip: 4, noClimb: true,
    plan: 'Runs past the first line before it can close.',
    blurb: 'Two legs and no brakes.',
  },
  noon_kite: {
    id: 'noon_kite', name: 'Stone Dropper', faction: F, hp: 145, dmg: 30, range: 40, atkDur: 2.4,
    speed: 76, bounty: 34, chip: 10, noClimb: true,
    plan: 'Flies over the wall and drops one stone at a time, on engines first. Only arrows and bolts can hit it.',
    blurb: 'It carries one stone at a time, and it is patient.',
  },
  noon_hammertail: {
    id: 'noon_hammertail', name: 'Hammertail', faction: F, hp: 1050, dmg: 50, range: 62, atkDur: 2.2,
    speed: 20, bounty: 92, chip: 62, noClimb: true,
    plan: 'Turns round and breaks walls and gates with its tail. Arrows do little to its back. One per siege, two in the last wave.',
    blurb: 'It fights backwards. The old one asleep on top has never lost a battle, or seen one.',
  },
};
