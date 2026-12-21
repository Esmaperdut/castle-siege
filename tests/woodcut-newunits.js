// tests/woodcut-newunits.js
// Review-page data for the three newer Ork Horde units. The painters live in
// js/orkWarriorArt.js (importing it registers them with the woodcut renderer).

import '../js/goblinArt.js';
import '../js/orkWarriorArt.js';
import { ORK_UNIT_TYPES } from '../js/orkArt.js';

const { ork_cave_goblin: CAVE_META, ork_wolf_rider: WOLF_META, ork_boyz: BOYZ_META } = ORK_UNIT_TYPES;

export const NEW_UNITS = [
  {
    type: 'ork_cave_goblin', meta: CAVE_META,
    pitch: 'Pallid tunnel-dweller from under the mountain: grey-green skin, huge reflective night eyes, bat ears, a leather miner\'s cap with a lit candle stub, a short iron pick and a glowing mushroom pouch on the belt.',
    anim: ['Walk: low double-time scuttle with a side-to-side wiggle; the candle flame leans back.', 'Attack: a quick feint, then the real pick blow; the head darts in and the needle teeth bare.', 'Idle: sniffs the air (head tilts up, nose twitches), slow blinks, flame flickers, mushroom glow pulses.'],
  },
  {
    type: 'ork_wolf_rider', meta: WOLF_META,
    pitch: 'Fast cavalry: a goblin in a wolf-pelt hood riding a lean grey wolf, couched spear with a ragged red pennant, red shield slung on the back, red zigzag saddle blanket with gold studs.',
    anim: ['Walk: a real gallop — four jointed legs, spine pitch, a moment of suspension; the rider bounces a beat late, the tail streams back.', 'Attack: the wolf crouches, lunges and snaps (jaw opens, then closes on the hit) while the rider jabs the spear.', 'Idle: the wolf pants with its tongue out, flicks an ear, wags the tail.', 'Death: its own fall — the wolf\'s legs fold and it drops onto its side while the rider is thrown forward.'],
  },
  {
    type: 'ork_boyz', meta: BOYZ_META,
    pitch: 'The rank-and-file mob between Savage and Black Orks: one spiked iron pauldron, crossed harness, a notched iron cleaver and a painted round shield. Three looks (topknot / iron pot-helm / red bandana) with three shield designs, picked per unit.',
    anim: ['Walk: swaggering shoulder roll with the cleaver resting on the shoulder; topknot and bandana tails swing behind.', 'Attack: cleaver hauled overhead behind the shield, chopped down, then a shield shove.', 'Idle: beats the cleaver on the shield rim (ink "clang" ticks) and now and then roars.'],
  },
];
