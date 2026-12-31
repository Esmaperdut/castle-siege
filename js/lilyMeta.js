// js/lilyMeta.js
// The Lily Kingdom: a second human army of knights and peasants (units painted by js/lilyArt.js,
// engines by js/lilySiegeArt.js). Kept art-free so the simulation can import it.
// Its warlords are in js/lilyDirectors.js, what only its people do in js/sim/lily.js, and how its
// Pegasus and Griffin fly in js/sim/flight.js.

export const LILY_UNIT_TYPES = {
  lily_mason: { id: 'lily_mason', name: 'Cathedral Mason', faction: 'lily', hitPhase: 0.48, baseScale: 1.0, barY: -38, barW: 16 }, // (garrison only)
  lily_peasant: { id: 'lily_peasant', name: 'Peasant Mob', faction: 'lily', hitPhase: 0.50, baseScale: 0.92, barY: -32, barW: 13 },
  lily_footman: { id: 'lily_footman', name: 'Man-at-Arms', faction: 'lily', hitPhase: 0.50, baseScale: 1.0, barY: -36, barW: 16 },
  lily_bowman: { id: 'lily_bowman', name: 'Village Bowman', faction: 'lily', hitPhase: 0.65, baseScale: 0.98, barY: -36, barW: 16 },
  lily_knight: { id: 'lily_knight', name: 'Knight of the Lily', faction: 'lily', hitPhase: 0.50, baseScale: 1.14, barY: -44, barW: 18 },
  lily_maiden: { id: 'lily_maiden', name: 'Maiden of the Lake', faction: 'lily', hitPhase: 0.60, baseScale: 0.98, barY: -44, barW: 16 },
  lily_tourney: { id: 'lily_tourney', name: 'Tourney Knight', faction: 'lily', hitPhase: 0.50, baseScale: 1.05, barY: -60, barW: 24 },
  lily_pegasus: { id: 'lily_pegasus', name: 'Pegasus Knight', faction: 'lily', hitPhase: 0.50, baseScale: 1.02, barY: -62, barW: 24 },
  lily_griffin: { id: 'lily_griffin', name: 'Royal Griffin', faction: 'lily', hitPhase: 0.54, baseScale: 1.12, barY: -70, barW: 28 },
  lily_valmont: { id: 'lily_valmont', name: 'Duke Valmont', faction: 'lily', hitPhase: 0.5, baseScale: 1.2, barY: -82, barW: 34 },
  lily_jehanne: { id: 'lily_jehanne', name: 'Jehanne the Shepherdess', faction: 'lily', hitPhase: 0.5, baseScale: 1.14, barY: -50, barW: 28 },
  lily_perrin: { id: 'lily_perrin', name: 'Sir Perrin Skylark', faction: 'lily', hitPhase: 0.5, baseScale: 1.1, barY: -70, barW: 32 },
};

/** Stats, merged into INVADERS (js/config.js). */
export const LILY_UNITS = {
  lily_peasant: {
    id: 'lily_peasant', name: 'Peasant Mob', faction: 'lily', hp: 26, dmg: 5, range: 24, atkDur: 0.95,
    speed: 57, bounty: 3, chip: 3,
    // (coward: how one that runs does it; never alone, only when its crowd breaks)
    coward: { hpFrac: 0, threatRadius: 0, allyRadius: 0, fleeT: 3, cooldown: 12 },
    rout: { radius: 95, within: 4, least: 3, flee: 3, again: 12 },
    blurb: 'Villagers with pitchforks, spades and scythes, and no armour at all. They come in crowds; kill half a crowd quickly and the rest RUN for 3s. Not the blessed ones, and nobody while Jehanne\'s banner stands.',
  },
  lily_footman: {
    id: 'lily_footman', name: 'Man-at-Arms', faction: 'lily', hp: 58, dmg: 9, range: 27, atkDur: 1.0,
    speed: 50, bounty: 6, chip: 5,
    blurb: 'The basic soldier: padded cap, mace and a big lily shield. Carries the ladders, fills the towers and escorts the rams.',
  },
  lily_bowman: {
    id: 'lily_bowman', name: 'Village Bowman', faction: 'lily', hp: 48, dmg: 7, range: 168, atkDur: 1.55,
    speed: 45, bounty: 10, chip: 0, arrowArc: 0.26, proj: 'arrow',
    blurb: 'A village archer with arrows stuck in his belt. Frail, but there are always a few more behind him.',
  },
  lily_knight: {
    id: 'lily_knight', name: 'Knight of the Lily', faction: 'lily', hp: 132, dmg: 17, range: 31, atkDur: 1.35,
    speed: 37, bounty: 22, chip: 9,
    blurb: 'Great helm, tall red plume and a longsword. Armoured heavy foot: use Crossbowmen (3x).',
  },
  lily_maiden: {
    id: 'lily_maiden', name: 'Maiden of the Lake', faction: 'lily', hp: 70, dmg: 0, range: 105, atkDur: 2.0,
    speed: 40, bounty: 20, chip: 0, noClimb: true,
    bless: { every: 8, radius: 105, ward: 25, least: 3 },
    blurb: 'Unarmed. Every 8s she raises her chalice and BLESSES the soldiers near her: a gold ring that absorbs the next 25 damage. Shoot her first.',
  },
  lily_tourney: {
    id: 'lily_tourney', name: 'Tourney Knight', faction: 'lily', hp: 170, dmg: 18, range: 36, atkDur: 1.3,
    speed: 72, bounty: 26, chip: 10, noClimb: true,
    pounce: { dist: 60, mul: 2.4 },
    blurb: 'A knight on a dressed warhorse. The first blow after a gallop hits 2.4x, gates included. Weak to crossbow bolts.',
  },
  lily_pegasus: {
    id: 'lily_pegasus', name: 'Pegasus Knight', faction: 'lily', hp: 200, dmg: 20, range: 36, atkDur: 1.3,
    speed: 72, bounty: 25, chip: 6, noClimb: true, aggroR: 240,
    fly: { floor: 0, speed: 92, high: 58, hunts: 'bow' },
    blurb: 'FLIES over your walls and lands where his lord sends him, a tower or the courtyard, to hunt bowmen. In the air only arrows and bolts reach him: his shadow shows where he is. Keep a few blades in the yard.',
  },
  lily_griffin: {
    id: 'lily_griffin', name: 'Royal Griffin', faction: 'lily', hp: 450, dmg: 32, range: 38, atkDur: 1.9,
    speed: 31, bounty: 55, chip: 26, noClimb: true,
    fly: { floor: 1, speed: 130, high: 56, reach: 250, slam: { r: 48, dmg: 14, push: 26 } },
    blurb: 'The king\'s own beast. It walks with the army and LEAPS onto the rampart, or flies straight to the spot it is sent to: the landing throws back everyone close. It goes on leaping to whoever is left up there.',
  },
  lily_valmont: {
    id: 'lily_valmont', name: 'Duke Valmont', faction: 'lily', hp: 620, dmg: 32, range: 42, atkDur: 1.4,
    speed: 64, bounty: 90, chip: 24, noClimb: true, aggroR: 200,
    blurb: 'Sixty years old and still the first through the gap, on the biggest horse in the kingdom. He leads the last charge himself.',
  },
  lily_jehanne: {
    id: 'lily_jehanne', name: 'Jehanne the Shepherdess', faction: 'lily', hp: 480, dmg: 16, range: 30, atkDur: 1.0,
    speed: 60, bounty: 60, chip: 8, ethereal: 0.7, banner: { climb: 2, down: 4, hpFrac: 0.5 },
    blurb: 'Carries the biggest banner on the field and is the first one up the ladder. While she stands her peasants never run, and they climb twice as fast. Arrows and bolts do her little harm: meet her with blades.',
  },
  lily_perrin: {
    id: 'lily_perrin', name: 'Sir Perrin Skylark', faction: 'lily', hp: 480, dmg: 28, range: 40, atkDur: 1.2,
    speed: 72, bounty: 90, chip: 8, noClimb: true, aggroR: 240,
    fly: { floor: 0, speed: 104, high: 62, duel: 'commander' },
    blurb: 'A gold-winged horse with a peacock\'s tail, and a knight who had that done himself. In the last assault he comes for your Commander, and flies after him wherever he goes.',
  },
};
