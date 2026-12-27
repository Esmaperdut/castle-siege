// js/orkGarrison.js
// The Ork Horde as defenders: the same orks as in INVADERS (config.js), on the walls instead of at
// them. Attackers are glass cannons; these have a garrison's health, and their prices are set against
// the human defenders' by what they do in a match (tests/garrison-value.mjs).
//
//   like: whose part he plays among the defenders: what he aims at first, how he holds a mouth
//   yard: too heavy for the stairs: always posted in the yard, below the Commander if he is on a wall
//   weight: how strong a front with him in it looks to a warlord (js/siegeDirector.js)
// What each can do beyond the numbers is in js/sim/garrisonOrks.js.

const SHIELD = 'defender_shieldbearer', BOW = 'defender_longbowman', HALBERD = 'defender_halberdier';

export const ORK_DEFENDERS = {
  defender_ork_night_goblin: {
    name: 'Night Goblin', short: 'Night', role: 'Cheap, best in a mob', cost: 20, like: SHIELD, weight: 0.6,
    hp: 110, dmg: 8, range: 26, atkDur: 0.85, ranged: false, cleave: 1,
    mob: { radius: 60, count: 3, dmgMul: 1.3, kinds: ['defender_ork_night_goblin', 'defender_ork_forest_goblin'] },
    blurb: 'The cheapest body you can put on a wall. Three or more goblins together hit 1.3x harder. Weak alone.',
  },
  defender_ork_forest_goblin: {
    name: 'Forest Goblin', short: 'Forest', role: 'Poisoned arrows', cost: 40, like: BOW, weight: 0.8,
    hp: 85, dmg: 8, range: 185, atkDur: 1.15, ranged: true, proj: 'arrow', arrowArc: 0.34,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 },
    poison: { dps: 4, dur: 4 },
    blurb: 'A weaker bow than a Longbowman, but each arrow poisons: 4 damage a second for 4 seconds, and armour does not help. A new hit starts the 4 seconds again.',
  },
  defender_ork_boyz: {
    name: 'Orc Boyz', short: 'Boyz', role: 'Hold the line', cost: 45, like: SHIELD, weight: 1.2,
    hp: 215, dmg: 15, range: 30, atkDur: 1.1, ranged: false, cleave: 1,
    armor: { arrow: 0.3, melee: 0 },
    mob: { radius: 64, count: 3, dmgMul: 1.25, kinds: ['defender_ork_boyz'] },
    blurb: 'Your line. Their shields stop 30% of arrow damage, and three or more Boyz together hit 1.25x harder.',
  },
  defender_ork_savage: {
    name: 'Savage Ork', short: 'Savage', role: 'Faster when hurt', cost: 60, like: SHIELD, weight: 1.2,
    hp: 190, dmg: 18, range: 30, atkDur: 0.95, ranged: false, cleave: 1,
    berserk: { maxRate: 1.8 },
    blurb: 'Strikes faster the more he bleeds, up to 1.8x. No armour: send him at men, and keep him away from bowmen.',
  },
  defender_ork_black: {
    name: 'Black Ork', short: 'Black', role: 'Armoured, breaks engines', cost: 95, like: HALBERD, weight: 1.8,
    hp: 300, dmg: 28, range: 34, atkDur: 1.5, ranged: false, cleave: 2, antiSiege: 1.8,
    armor: { arrow: 0.45, melee: 0.2 },
    blurb: 'Plate armour: 45% less from arrows, 20% less from blades. His great axe hits two at once and does 1.8x to ladders, towers and rams.',
  },
  defender_ork_shaman: {
    name: 'Ork Shaman', short: 'Shaman', role: 'Whips others into a frenzy', cost: 85, weight: 1,
    hp: 100, dmg: 20, range: 175, atkDur: 2.2, ranged: true, proj: 'greenbolt', arrowArc: 0.42, splash: 34,
    chant: { cd: 8, radius: 105, dur: 5, rate: 1.3 },
    blurb: 'His green bolts burst among the enemy and ignore armour. Every 8 seconds he chants: defenders within 105px strike 30% faster for 5 seconds.',
  },
  defender_ork_troll: {
    name: 'Troll', short: 'Troll', role: 'Heals himself', cost: 180, like: HALBERD, weight: 3, yard: true,
    hp: 480, dmg: 34, range: 38, atkDur: 1.9, ranged: false, cleave: 3, antiSiege: 1.6, regen: 9, marchSpeed: 62,
    blurb: 'Grows back 9 health a second and hits three enemies with each blow. Too heavy for the stairs: he always stands in the yard.',
  },
  defender_ork_giant: {
    name: 'Giant', short: 'Giant', role: 'Stomps whole crowds', cost: 340, like: HALBERD, weight: 5, yard: true,
    hp: 1200, dmg: 60, range: 48, atkDur: 2.7, ranged: false, cleave: 1, antiSiege: 1.8, marchSpeed: 46,
    stomp: 62, reachUp: 72, topple: { len: 110, width: 30, dmg: 70 },
    blurb: 'Every blow shakes the ground and hurts all enemies round it. Plucks climbers off a wall beside him. When he dies he falls on the enemy. Always stands in the yard.',
  },
  defender_ork_mason: {
    name: 'Scrap Mason', short: 'Mason', role: 'Nails walls shut', cost: 140, weight: 0.6,
    hp: 235, dmg: 9, range: 26, atkDur: 1.2, ranged: false, cleave: 1,
    marchSpeed: 80, repair: true, repairRange: 130, repairAmount: 11.6, rebuildStep: 38, keepRepairAmount: 7,
    blurb: 'Works wherever no enemy is near, and behind the Warboss while he holds a breach, like a Castle Mason. Closes a breach a little faster, mends walls, gates and the Keep a little slower, and is harder to kill.',
  },
};
export const ORK_DEFENDER_ORDER = Object.keys(ORK_DEFENDERS);
ORK_DEFENDER_ORDER.forEach((id, i) => Object.assign(ORK_DEFENDERS[id], { id, hotkey: String(i + 1) }));

/** The ork a garrison ork is drawn, sized and heard as ('defender_ork_boyz' -> 'ork_boyz'); others as they are. */
export const orkOf = (type) => (type && type.startsWith('defender_ork_') ? type.slice(9) : type);
export const isGarrisonOrk = (type) => !!type && type.startsWith('defender_ork_');

/** Who stands where a castle's own opening garrison has a human (castle.garrison). */
export const ORK_FOR = {
  defender_shieldbearer: 'defender_ork_boyz', defender_longbowman: 'defender_ork_forest_goblin',
  defender_crossbowman: 'defender_ork_shaman', defender_halberdier: 'defender_ork_black', defender_mason: 'defender_ork_mason',
};
