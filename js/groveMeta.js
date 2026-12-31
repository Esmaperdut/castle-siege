// js/groveMeta.js
// The Walking Wood: elves who live in a forest that walks, and wants its old ground back (units painted by
// js/groveArt.js, engines by js/groveSiegeArt.js). Kept art-free so the simulation can import it.
//
// Led by the warlords in js/groveDirectors.js; what they do that no other army does: js/sim/grove.js.

const F = 'grove';
export const GROVE_UNIT_TYPES = {
  grove_guard: { id: 'grove_guard', name: 'Leaf Guard', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -40, barW: 16 },
  grove_archer: { id: 'grove_archer', name: 'Far Bow', faction: F, hitPhase: 0.60, baseScale: 1.02, barY: -40, barW: 16 },
  grove_twigling: { id: 'grove_twigling', name: 'Twigling', faction: F, hitPhase: 0.48, baseScale: 0.96, barY: -36, barW: 14 },
  grove_gardener: { id: 'grove_gardener', name: 'Gardener', faction: F, hitPhase: 0.50, baseScale: 1.02, barY: -42, barW: 17 },
  grove_fox: { id: 'grove_fox', name: 'Fox Rider', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -54, barW: 26 },
  grove_owl: { id: 'grove_owl', name: 'Owl Rider', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -82, barW: 28 },
  grove_perch: { id: 'grove_perch', name: 'Owl Rider', faction: F, hitPhase: 0.5, baseScale: 1.0, barY: -60, barW: 28 }, // (the garrison's own: on the roof, and in the air)
  grove_stoop: { id: 'grove_stoop', name: 'Owl Rider', faction: F, hitPhase: 0.5, baseScale: 1.0, barY: -60, barW: 28 },
  grove_birch: { id: 'grove_birch', name: 'Old Birch', faction: F, hitPhase: 0.54, baseScale: 1.1, barY: -102, barW: 42 },
  grove_sapling: { id: 'grove_sapling', name: 'Sapling', faction: F, hitPhase: 0.5, baseScale: 1, barY: -64, barW: 26 },
  grove_stag: { id: 'grove_stag', name: 'The White Stag', faction: F, hitPhase: 0.5, baseScale: 1.1, barY: -70, barW: 34 },
  grove_hern_up: { id: 'grove_hern_up', name: 'Hern, riding', faction: F, hitPhase: 0.5, baseScale: 1.1, barY: -76, barW: 38 },
  grove_hern: { id: 'grove_hern', name: 'Hern the Huntsman', faction: F, hitPhase: 0.5, baseScale: 1.2, barY: -62, barW: 32 },
  grove_yew: { id: 'grove_yew', name: 'Old Yew', faction: F, hitPhase: 0.5, baseScale: 1.12, barY: -94, barW: 40 },
  grove_lady: { id: 'grove_lady', name: 'Lady Rowan', faction: F, hitPhase: 0.50, baseScale: 1.28, barY: -44, barW: 30 },
};

/** Stats, merged into INVADERS (js/config.js). */
export const GROVE_UNITS = {
  grove_guard: {
    id: 'grove_guard', name: 'Leaf Guard', faction: F, hp: 62, dmg: 11, range: 36, atkDur: 1.1,
    speed: 52, bounty: 7, chip: 5, armor: { arrow: 0.35, melee: 0 },
    blurb: 'A birch spear, an acorn cap, and a leaf as big as a door for a shield. Arrows do a third less to him, blades do not care. His spear reaches further than a sword.',
  },
  grove_archer: {
    id: 'grove_archer', name: 'Far Bow', faction: F, hp: 42, dmg: 8, range: 235, atkDur: 1.9,
    speed: 50, bounty: 13, chip: 0, arrowArc: 0.3, proj: 'arrow', far: true,
    blurb: 'His bow is taller than he is, and outreaches every bow on your walls. Bowmen posted on a TOWER reach him.',
  },
  grove_twigling: {
    id: 'grove_twigling', name: 'Twigling', faction: F, hp: 26, dmg: 6, range: 24, atkDur: 0.9,
    speed: 64, bounty: 3, chip: 3, wood: true, fears: 2.2, coward: { hpFrac: 0, allyRadius: 0, threatRadius: 0, fleeT: 0, cooldown: 9 },
    blurb: 'A knot of roots that woke up angry. They come in dozens. Boiling oil sends all that it does not reach running.',
  },
  grove_gardener: {
    id: 'grove_gardener', name: 'Gardener', faction: F, hp: 66, dmg: 8, range: 24, atkDur: 1.4,
    speed: 50, bounty: 17, chip: 2, plants: 2, far: true,
    blurb: 'Plants a thorn HEDGE before the Far Bows. Your arrows stick in it, until it is shot to pieces. From the side, from a tower, it hides nobody.',
  },
  grove_fox: {
    id: 'grove_fox', name: 'Fox Rider', faction: F, hp: 140, dmg: 18, range: 42, atkDur: 1.1,
    speed: 84, bounty: 24, chip: 8, noClimb: true, aggroR: 230, hunts: 'bow', pounce: { dist: 80, mul: 1.8 },
    blurb: 'A fox as big as a horse. It cannot climb, but once inside it runs past your shields and goes for the bowmen.',
  },
  grove_owl: {
    id: 'grove_owl', name: 'Owl Rider', faction: F, hp: 340, dmg: 8, range: 120, atkDur: 1.8,
    speed: 60, bounty: 20, chip: 0, noClimb: true, proj: 'arrow', fly: { sows: 14, high: 50, speed: 85 },
    blurb: 'Brings a golden ACORN once along your walls, and drops it in your courtyard. You do not hear it coming. Shoot it down first: a tree grows where the acorn falls, and the owl goes for another.',
  },
  grove_sapling: {
    id: 'grove_sapling', name: 'Sapling', faction: F, hp: 170, dmg: 0, range: 0, atkDur: 1,
    speed: 0, bounty: 12, chip: 0, noClimb: true, far: true, wood: true, grows: 30, armor: { arrow: 0.8, melee: 0 },
    blurb: 'Grows where an owl let an acorn fall. In 30 seconds it is an OLD BIRCH, inside your castle. Your Commander cuts it down, and so does anyone with a blade who is posted near it.',
  },
  grove_birch: {
    id: 'grove_birch', name: 'Old Birch', faction: F, hp: 760, dmg: 36, range: 44, atkDur: 2.2,
    speed: 22, bounty: 60, chip: 42, wood: true, wallBreaker: true, towering: true, noClimb: true, cleave: 2,
    topple: { back: true, len: 100, width: 28, unitDmg: 60, wallDmg: 0 },
    blurb: 'You built the castle where it used to grow. It has come back for its place. When it falls, it falls BACKWARDS, on whoever stands behind it: yours or theirs.',
  },
  grove_yew: {
    id: 'grove_yew', name: 'Old Yew', faction: F, hp: 1500, dmg: 46, range: 50, atkDur: 2.4,
    speed: 24, bounty: 110, chip: 56, wood: true, wallBreaker: true, towering: true, noClimb: true, cleave: 3, shy: true,
    topple: { len: 110, width: 32, unitDmg: 70, wallDmg: 0 },
    blurb: 'Older than the castle, the road and the word for either. While your Commander looks at him he is a tree. That is when your bows should be busy.',
  },
  grove_stag: {
    id: 'grove_stag', name: 'The White Stag', faction: F, hp: 900, dmg: 0, range: 0, atkDur: 1,
    speed: 78, bounty: 60, chip: 0, noClimb: true, far: true, leads: true,
    blurb: 'It stands where the fewest of your bows reach it, and the hunt comes in there. Wounded, it runs to another wall, and they run after it. The third time, it falls.',
  },
  grove_hern_up: {
    id: 'grove_hern_up', name: 'Hern, riding', faction: F, hp: 1200, dmg: 0, range: 0, atkDur: 1,
    speed: 78, bounty: 60, chip: 0, noClimb: true, leads: true, ridden: true,
    blurb: 'He rides one of the last three. When it falls, or when his hunt is nearly gone, he comes on foot.',
  },
  grove_hern: {
    id: 'grove_hern', name: 'Hern the Huntsman', faction: F, hp: 900, dmg: 40, range: 44, atkDur: 1.1,
    speed: 66, bounty: 95, chip: 14, cleave: 2, aggroR: 240,
    blurb: 'A stag\'s skull over his face, and a spear with leaves on it. The antlers are his. So was the stag they came from.',
  },
  grove_lady: {
    id: 'grove_lady', name: 'Lady Rowan', faction: F, hp: 620, dmg: 28, range: 38, atkDur: 1.2,
    speed: 46, bounty: 90, chip: 12, cleave: 2, aggroR: 200,
    blurb: 'She knows the name of every tree you cut down. She comes for the last assault, with a bow that has a blade at each end.',
  },
};
