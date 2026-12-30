// js/drownedMeta.js
// The Black Court: dark elves, thrown out of their own kingdom for cruelty. They raid by night, from black ships, for
// prisoners, and they ride dragons. ('drowned' in the code is their old name; nothing of theirs ever sank.) (Units painted by
// js/drownedArt.js, engines by js/drownedSiegeArt.js). Kept art-free so the simulation can import it.
// Dragons are the only animals in this army.
//
// Led by Prince Nerion (js/drownedDirectors.js; dragons and drakes: js/sim/nightflight.js). Approved and still to come
// (designs in tests/black-court-art.js, how each plays in tests/black-court-proposal.html): Admiral Corvane with the Great
// Anchor (drawAnchor, drawChain and anchorMouth are ready in js/drownedSiegeArt.js) and the Three Sisters, and Mistress
// Velka with her Cage Tower. `plan`: what one who does not march yet is meant to do.

const F = 'drowned';
export const DROWNED_UNIT_TYPES = {
  drowned_blade: { id: 'drowned_blade', name: 'Spite Blade', faction: F, hitPhase: 0.45, baseScale: 1.02, barY: -48, barW: 16 },
  drowned_spiner: { id: 'drowned_spiner', name: 'Barb Bow', faction: F, hitPhase: 0.50, baseScale: 1.0, barY: -44, barW: 16 },
  drowned_dancer: { id: 'drowned_dancer', name: 'Knife Dancer', faction: F, hitPhase: 0.45, baseScale: 1.0, barY: -44, barW: 16 },
  drowned_headsman: { id: 'drowned_headsman', name: 'Headsman', faction: F, hitPhase: 0.52, baseScale: 1.06, barY: -50, barW: 18 },
  drowned_drake: { id: 'drowned_drake', name: 'Drake Rider', faction: F, hitPhase: 0.50, baseScale: 1.04, barY: -56, barW: 28 },
  drowned_dragon: { id: 'drowned_dragon', name: 'Dragon Rider', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -84, barW: 30 },
  drowned_sisters: { id: 'drowned_sisters', name: 'The Three Sisters', faction: F, hitPhase: 0.54, baseScale: 1.1, barY: -92, barW: 44 },
  drowned_nerion: { id: 'drowned_nerion', name: 'Nerion\'s Dragon', faction: F, hitPhase: 0.55, baseScale: 1.0, barY: -88, barW: 40 },
  drowned_prince: { id: 'drowned_prince', name: 'Prince Nerion', faction: F, hitPhase: 0.50, baseScale: 1.2, barY: -58, barW: 30 },
};

/** Stats, merged into INVADERS (js/config.js). */
export const DROWNED_UNITS = {
  drowned_blade: {
    id: 'drowned_blade', name: 'Spite Blade', faction: F, hp: 56, dmg: 9, range: 26, atkDur: 0.9,
    speed: 53, bounty: 7, chip: 5,
    blurb: 'The line soldier: tall, thin and quick. Hits hard for his size, wears little, and one good blow drops him.',
  },
  drowned_spiner: {
    id: 'drowned_spiner', name: 'Barb Bow', faction: F, hp: 44, dmg: 8, range: 170, atkDur: 1.5,
    speed: 52, bounty: 12, chip: 0, arrowArc: 0.1, proj: 'arrow',
    blurb: 'A bow that loads itself from a box. Keeps back and shoots at the men on your wall.',
  },
  drowned_dancer: {
    id: 'drowned_dancer', name: 'Knife Dancer', faction: F, hp: 62, dmg: 12, range: 26, atkDur: 1.0,
    speed: 66, bounty: 15, chip: 0, cleave: 4,
    blurb: 'Two saw-edged knives and no armour. Her spin cuts up to four of your men at once, so do not stand in a heap. Arrows stop her.',
  },
  drowned_headsman: {
    id: 'drowned_headsman', name: 'Headsman', faction: F, hp: 110, dmg: 22, range: 34, atkDur: 1.9,
    speed: 44, bounty: 20, chip: 7, behead: 0.35,
    blurb: 'A silver skull for a face, and one very long sword. Whoever is left with less than a third of his health by it, he finishes. Never your Commander.',
  },
  drowned_drake: {
    id: 'drowned_drake', name: 'Drake Rider', faction: F, hp: 170, dmg: 18, range: 44, atkDur: 1.2,
    speed: 82, bounty: 28, chip: 8, noClimb: true, scales: true,
    blurb: 'A young dragon that has not grown its wings yet. It goes for the wall FARTHEST from your Commander, and runs straight up it without a ladder. A few swords there will hold it.',
  },
  drowned_dragon: {
    id: 'drowned_dragon', name: 'Dragon Rider', faction: F, hp: 230, dmg: 0, range: 0, atkDur: 1.8,
    speed: 84, bounty: 42, chip: 0, noClimb: true, fly: { pass: true, high: 58, speed: 110 },
    blurb: 'Hunts your COMMANDER. A lane follows him for 6 seconds and stops; 3 seconds later they fly down it and poison everybody in it, their own men too. So you say where: over your bowmen, who can shoot it down, or where nobody stands.',
  },
  drowned_nerion: {
    id: 'drowned_nerion', name: 'Nerion\'s Dragon', faction: F, hp: 420, dmg: 0, range: 0, atkDur: 1.8,
    speed: 84, bounty: 60, chip: 0, noClimb: true, fly: { pass: true, high: 60, speed: 110 }, rides: 'drowned_prince',
    blurb: 'In the last assault the Prince flies with the others. Shoot his dragon down and he goes on on foot.',
  },
  drowned_prince: {
    id: 'drowned_prince', name: 'Prince Nerion', faction: F, hp: 620, dmg: 30, range: 34, atkDur: 1.2,
    speed: 46, bounty: 90, chip: 12, cleave: 2, aggroR: 240,
    blurb: 'Exiled for cruelty, by elves who are not squeamish. A crown of blades, and a sword that has never been cleaned.',
  },
  drowned_sisters: {
    id: 'drowned_sisters', name: 'The Three Sisters', faction: F, hp: 900, dmg: 34, range: 60, atkDur: 2.2,
    speed: 24, bounty: 92, chip: 46, noClimb: true,
    plan: 'Each head strikes a different man (at 0.36, 0.52 and 0.68 of the swing). The heads fall one by one as it is hurt. One per siege, two in the last wave.',
    blurb: 'One dragon, three heads, and they have not agreed on anything in four hundred years.',
  },
};
