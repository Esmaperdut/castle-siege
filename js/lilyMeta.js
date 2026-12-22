// js/lilyMeta.js
// The Lily Kingdom: a second human army of knights and peasants (units painted by js/lilyArt.js,
// engines by js/lilySiegeArt.js). Kept art-free so the simulation can import it.
//
// ART ONLY FOR NOW. No warlord leads this faction and no wave spawns it. What is still to do:
//   - a warlord (DIRECTORS in config.js, with faction: 'lily') and its persona and waves;
//   - its own engine overrides (like UNDEAD_SIEGE) if it should not use the human numbers;
//   - BODY_RADIUS, UNIT_MASS and HEAVY_INVADERS entries, and the crossbow's pierce table;
//   - the abilities in `plan` below. Its flight and leap are already animated: drawLilyFlyer
//     (js/lilyArt.js), with both manoeuvres played out in tests/lily-preview.js.
// The numbers are first guesses, never tried in a battle.

export const LILY_UNIT_TYPES = {
  lily_peasant: { id: 'lily_peasant', name: 'Peasant Mob', faction: 'lily', hitPhase: 0.50, baseScale: 0.92, barY: -32, barW: 13 },
  lily_footman: { id: 'lily_footman', name: 'Man-at-Arms', faction: 'lily', hitPhase: 0.50, baseScale: 1.0, barY: -36, barW: 16 },
  lily_bowman: { id: 'lily_bowman', name: 'Village Bowman', faction: 'lily', hitPhase: 0.65, baseScale: 0.98, barY: -36, barW: 16 },
  lily_knight: { id: 'lily_knight', name: 'Knight of the Lily', faction: 'lily', hitPhase: 0.50, baseScale: 1.14, barY: -44, barW: 18 },
  lily_maiden: { id: 'lily_maiden', name: 'Maiden of the Lake', faction: 'lily', hitPhase: 0.60, baseScale: 0.98, barY: -44, barW: 16 },
  lily_tourney: { id: 'lily_tourney', name: 'Tourney Knight', faction: 'lily', hitPhase: 0.50, baseScale: 1.05, barY: -60, barW: 24 },
  lily_pegasus: { id: 'lily_pegasus', name: 'Pegasus Knight', faction: 'lily', hitPhase: 0.50, baseScale: 1.02, barY: -62, barW: 24 },
  lily_griffin: { id: 'lily_griffin', name: 'Royal Griffin', faction: 'lily', hitPhase: 0.54, baseScale: 1.12, barY: -70, barW: 28 },
};

/** Stats, merged into INVADERS (js/config.js). plan: the ability each one is meant to get. */
export const LILY_UNITS = {
  lily_peasant: {
    id: 'lily_peasant', name: 'Peasant Mob', faction: 'lily', hp: 26, dmg: 5, range: 24, atkDur: 0.95,
    speed: 57, bounty: 3, chip: 3,
    plan: 'Crowds of 8 to 12 that climb ladders. If half a crowd falls within a few seconds, the rest run back for 3s.',
    blurb: 'Villagers with whatever was in the barn: pitchforks, spades and scythes. No armour, no shield, only a red scarf.',
  },
  lily_footman: {
    id: 'lily_footman', name: 'Man-at-Arms', faction: 'lily', hp: 58, dmg: 9, range: 27, atkDur: 1.0,
    speed: 50, bounty: 6, chip: 5,
    plan: 'The basic soldier: carries ladders, fills towers, escorts rams.',
    blurb: 'A peasant in his lord\'s colours, with a padded cap, a mace and a big lily shield.',
  },
  lily_bowman: {
    id: 'lily_bowman', name: 'Village Bowman', faction: 'lily', hp: 48, dmg: 7, range: 168, atkDur: 1.55,
    speed: 45, bounty: 10, chip: 0, arrowArc: 0.26, proj: 'arrow',
    plan: 'The basic archer.',
    blurb: 'Straw hat, patched shirt, arrows stuck in his belt. Three shirt colours.',
  },
  lily_knight: {
    id: 'lily_knight', name: 'Knight of the Lily', faction: 'lily', hp: 132, dmg: 17, range: 31, atkDur: 1.35,
    speed: 37, bounty: 22, chip: 9,
    plan: 'Heavy foot, weak to crossbows like the Heavy Knight.',
    blurb: 'Great helm, tall red plume, long surcoat and a longsword.',
  },
  lily_maiden: {
    id: 'lily_maiden', name: 'Maiden of the Lake', faction: 'lily', hp: 70, dmg: 0, range: 105, atkDur: 2.0,
    speed: 40, bounty: 20, chip: 0, noClimb: true,
    plan: 'Unarmed, stays behind. Every 8s she blesses the soldiers near her: a gold ring (drawLilyBlessing) that absorbs the next 25 damage.',
    blurb: 'Unarmed, in a water-blue gown and a veiled hat, holding a shining gold chalice.',
  },
  lily_tourney: {
    id: 'lily_tourney', name: 'Tourney Knight', faction: 'lily', hp: 170, dmg: 18, range: 36, atkDur: 1.3,
    speed: 72, bounty: 26, chip: 10, noClimb: true,
    plan: 'The first blow after a gallop hits 2.4x, gates included. Waits for a gate or a breach.',
    blurb: 'A knight on a warhorse dressed head to hoof in red and cream, with a striped lance.',
  },
  lily_pegasus: {
    id: 'lily_pegasus', name: 'Pegasus Knight', faction: 'lily', hp: 120, dmg: 16, range: 36, atkDur: 1.3,
    speed: 72, bounty: 30, chip: 6, noClimb: true,
    plan: 'Flies over the wall and lands in the courtyard to hunt bowmen. In the air only arrows and bolts can hit him. Twos and threes, late in the siege.',
    blurb: 'A lance and a red shield on a white winged horse with golden hooves.',
  },
  lily_griffin: {
    id: 'lily_griffin', name: 'Royal Griffin', faction: 'lily', hp: 450, dmg: 32, range: 38, atkDur: 1.9,
    speed: 31, bounty: 55, chip: 26, noClimb: true,
    plan: 'Walks with the army, then leaps onto the rampart; the landing throws back everyone close. Never enters the courtyard. One per siege, two in the last wave.',
    blurb: 'The king\'s own beast: half eagle, half lion, with a crown and a golden collar.',
  },
};
