// js/garrisons.js
// The armies the player can defend with, besides the castle's own men: the same soldiers as among
// the attackers (INVADERS, js/config.js), on the walls instead of at them. The orks' numbers are in
// js/orkGarrison.js, the other armies' here. Attackers are glass cannons; these have a
// garrison's health, and prices set by what they do in a match (tests/garrison-value.mjs).
//
//   like: whose part he plays among the defenders: what he aims at first, how he holds a mouth
//   yard: too heavy (or too mounted) for the stairs: always posted in the yard
//   weight: how strong a front with him in it looks to a warlord (js/siegeDirector.js)
// What each can do beyond the numbers is in js/sim/garrisonOrks.js and js/sim/garrisonHosts.js.
import { ORK_DEFENDERS, ORK_FOR } from './orkGarrison.js';

const SHIELD = 'defender_shieldbearer', BOW = 'defender_longbowman', HALBERD = 'defender_halberdier', XBOW = 'defender_crossbowman', MASON = 'defender_mason';
const RISE = { delay: 4, hpFrac: 0.5 }; // a skeleton's bones: how long they lie, and how much of him gets up (once)

const UNDEAD = {
  defender_undead_zombie: {
    name: 'Plague Zombie', short: 'Zombie', role: 'The slain join you', cost: 30, like: SHIELD, weight: 0.7,
    hp: 150, dmg: 11, range: 26, atkDur: 1.4, ranged: false, cleave: 1, marchSpeed: 56, chaseSpeed: 52,
    infect: { life: 20, maxHp: 250 },
    blurb: 'Slow, soft and cheap. An enemy he kills gets up again on your side for 20 seconds. The great ones, and the dead, do not.',
  },
  defender_undead_skeleton: {
    name: 'Skeleton Spearman', short: 'Spear', role: 'Long reach, gets up once', cost: 45, like: SHIELD, weight: 1,
    hp: 135, dmg: 14, range: 38, atkDur: 1.05, ranged: false, cleave: 1,
    armor: { arrow: 0.25, melee: 0 }, rise: RISE,
    blurb: 'Strikes from behind the man in front. The first time he falls his bones knit again: 4 seconds later he stands at half health.',
  },
  defender_undead_archer: {
    name: 'Barrow Bowman', short: 'Bow', role: 'Arrows that chill', cost: 55, like: BOW, weight: 0.9,
    hp: 85, dmg: 12, range: 190, atkDur: 1.3, ranged: true, proj: 'gravearrow', arrowArc: 0.28,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 }, armor: { arrow: 0.25, melee: 0 }, rise: RISE,
    chill: { dur: 3, mul: 1.3 },
    blurb: 'A weaker bow than a Longbowman, but whoever he hits strikes 30% more slowly for 3 seconds. His bones knit again once.',
  },
  defender_undead_swordsman: {
    name: 'Skeleton Swordsman', short: 'Sword', role: 'Hold the line', cost: 60, like: SHIELD, weight: 1.2,
    hp: 175, dmg: 16, range: 29, atkDur: 0.95, ranged: false, cleave: 1,
    armor: { arrow: 0.4, melee: 0.1 }, rise: RISE,
    blurb: 'Your line. His shield stops 40% of arrow damage and 10% of a blade\'s, and his bones knit again once, at half health.',
  },
  defender_undead_wraith: {
    name: 'Shroud Reaper', short: 'Reaper', role: 'Reaps life', cost: 110, like: HALBERD, weight: 1.8,
    hp: 210, dmg: 24, range: 36, atkDur: 1.4, ranged: false, cleave: 3, ethereal: 0.6, reap: 0.3,
    blurb: 'Arrows pass through him (60% less). His scythe takes three enemies at once and gives him back a third of the harm as health.',
  },
  defender_undead_rider: {
    name: 'Dread Rider', short: 'Rider', role: 'Lance charge, yard only', cost: 140, like: HALBERD, weight: 2.2, yard: true,
    hp: 330, dmg: 30, range: 38, atkDur: 1.3, ranged: false, cleave: 1, antiSiege: 1.4,
    armor: { arrow: 0.4, melee: 0.15 }, pounce: { dist: 60, mul: 2.4 }, marchSpeed: 105, chaseSpeed: 118,
    blurb: 'Rides down whoever gets into the yard: his first blow after a gallop hits 2.4x. Black plate stops 40% of arrow damage. Always stands in the yard.',
  },
  defender_undead_hulk: {
    name: 'Charnel Hulk', short: 'Hulk', role: 'Bursts into zombies, yard only', cost: 270, like: HALBERD, weight: 4, yard: true,
    hp: 900, dmg: 56, range: 42, atkDur: 2, ranged: false, cleave: 2, antiSiege: 1.8, marchSpeed: 50, chaseSpeed: 50,
    burst: { type: 'defender_undead_zombie', count: 3, life: 20 },
    blurb: 'His cleaver takes two at once and breaks engines. When he falls he bursts, and three zombies crawl out to fight for you for 20 seconds. Always stands in the yard.',
  },
  defender_undead_gravedigger: {
    name: 'Gravedigger', short: 'Digger', role: 'Raises bone guards on close', cost: 145, like: MASON, weight: 0.5,
    hp: 150, dmg: 9, range: 28, atkDur: 1.2, ranged: false, cleave: 1, rise: RISE,
    marchSpeed: 84, repair: true, repairRange: 130, repairAmount: 8.5, rebuildStep: 40, keepRepairAmount: 5.5,
    closeRaise: { type: 'defender_undead_skeleton', count: 2, life: 25 },
    blurb: 'Weak stone mender, but seals breaches fast with coffin wood — raising 2 Skeleton Spearmen (25s) whenever he closes a gap — and gets up once if killed.',
  },
};

const DWARF = {
  defender_dwarf_warrior: {
    name: 'Hold Warrior', short: 'Warrior', role: 'Hold the line', cost: 50, like: SHIELD, weight: 1.3,
    hp: 290, dmg: 17, range: 28, atkDur: 1.1, ranged: false, cleave: 1, arrowResist: 0.25, marchSpeed: 64, chaseSpeed: 62,
    blurb: 'Your line: slow on his feet and very hard to kill. His round shield stops 25% of arrow damage.',
  },
  defender_dwarf_berserker: {
    name: 'Oathless Berserker', short: 'Oathless', role: 'Faster when hurt', cost: 65, like: SHIELD, weight: 1.2,
    hp: 190, dmg: 21, range: 29, atkDur: 0.95, ranged: false, cleave: 1, berserk: { maxRate: 2 }, chaseSpeed: 88,
    blurb: 'An axe in each fist and no armour. Strikes faster the more he bleeds, up to twice as fast.',
  },
  defender_dwarf_gunner: {
    name: 'Handgunner', short: 'Gunner', role: 'Shots through armour', cost: 80, like: XBOW, weight: 1.1,
    hp: 150, dmg: 58, range: 172, atkDur: 2.4, ranged: true, proj: 'shot', arrowArc: 0.02, marchSpeed: 64,
    rangeDecay: { fullFrac: 0.4, minMul: 0.8 }, antiEngine: 1.5,
    blurb: 'One heavy shot that no armour stops, then a long reload. 1.5x to siege engines. Shorter reach than a bow.',
  },
  defender_dwarf_miner: {
    name: 'Powder Miner', short: 'Powder', role: 'Kegs over the wall', cost: 90, like: HALBERD, weight: 1.5,
    hp: 190, dmg: 14, range: 30, atkDur: 1.2, ranged: false, cleave: 1, antiSiege: 1.6, marchSpeed: 66, chaseSpeed: 64,
    oil: { kind: 'powder', cd: 8, dmg: 32, radius: 54, triggerCount: 2, triggerRange: 92, beneathRange: 74 },
    blurb: 'Every 8 seconds he drops a small powder keg on whoever crowds below: 32 to all of them, twice that to ladders, towers and rams.',
  },
  defender_dwarf_hammer: {
    name: 'Hammer Guard', short: 'Hammer', role: 'Throws them back', cost: 95, like: HALBERD, weight: 1.8,
    hp: 330, dmg: 36, range: 32, atkDur: 1.45, ranged: false, cleave: 1, antiSiege: 1.8, marchSpeed: 62, chaseSpeed: 60,
    armor: { arrow: 0.3, melee: 0.1 }, shove: { every: 3, push: 30 },
    blurb: 'In plate: 30% less from arrows, 10% less from blades. Every third blow throws its man back; the great ones stand. 1.8x to ladders, towers and rams.',
  },
  defender_dwarf_ancestor: {
    name: 'Stone Ancestor', short: 'Ancestor', role: 'Living stone, yard only', cost: 300, like: HALBERD, weight: 4.5, yard: true,
    hp: 950, dmg: 58, range: 40, atkDur: 2.2, ranged: false, cleave: 2, antiSiege: 2, marchSpeed: 44, chaseSpeed: 42,
    armor: { arrow: 0.6, melee: 0 },
    blurb: 'A statue of the first king. Very slow, hardly feels arrows (60% less), hits two at once and breaks engines with his fists. Always stands in the yard.',
  },
  defender_dwarf_mason: {
    name: 'Hold Mason', short: 'Mason', role: 'The best stone', cost: 170, like: MASON, weight: 0.6,
    hp: 300, dmg: 11, range: 26, atkDur: 1.2, ranged: false, cleave: 1,
    marchSpeed: 64, repair: true, repairRange: 130, repairAmount: 18.5, rebuildStep: 36, keepRepairAmount: 10,
    blurb: 'Slow, tough master mason. Mends stone faster than any other builder (even faster in the Keywarden\'s aura).',
  },
};

const LILY = {
  defender_lily_peasant: {
    name: 'Peasant Mob', short: 'Peasant', role: 'Cheap, best in a crowd', cost: 20, like: SHIELD, weight: 0.5,
    hp: 105, dmg: 8, range: 28, atkDur: 0.95, ranged: false, cleave: 1,
    mob: { radius: 60, count: 4, dmgMul: 1.35, kinds: ['defender_lily_peasant'] },
    blurb: 'The cheapest body you can put on a wall. Four or more of them together hit 1.35x harder. Weak alone.',
  },
  defender_lily_footman: {
    name: 'Man-at-Arms', short: 'At-Arms', role: 'Hold the line', cost: 40, like: SHIELD, weight: 1.1,
    hp: 220, dmg: 17, range: 30, atkDur: 1, ranged: false, cleave: 1, arrowResist: 0.35,
    blurb: 'Your line: a big lily shield that stops 35% of arrow damage, and a mace.',
  },
  defender_lily_bowman: {
    name: 'Village Bowman', short: 'Bowman', role: 'Cheap arrows', cost: 45, like: BOW, weight: 0.9,
    hp: 100, dmg: 14, range: 200, atkDur: 1.15, ranged: true, proj: 'arrow', arrowArc: 0.28,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 },
    blurb: 'A cheaper, frailer Longbowman with nearly the same reach.',
  },
  defender_lily_knight: {
    name: 'Knight of the Lily', short: 'Knight', role: 'Armoured heavy foot', cost: 85, like: HALBERD, weight: 1.7,
    hp: 320, dmg: 35, range: 33, atkDur: 1.35, ranged: false, cleave: 1, antiSiege: 1.6,
    armor: { arrow: 0.3, melee: 0.15 },
    blurb: 'Great helm and longsword: 30% less from arrows, 15% less from blades. 1.6x to ladders, towers and rams.',
  },
  defender_lily_maiden: {
    name: 'Maiden of the Lake', short: 'Maiden', role: 'Wards & mends those round her', cost: 60, weight: 1,
    hp: 110, dmg: 0, range: 105, atkDur: 2, ranged: true, cleave: 1,
    bless: { every: 8, radius: 105, ward: 50, heal: 12 },
    blurb: 'Unarmed. Every 8 seconds she raises her chalice: each soldier within 105px gains a 50-HP gold ward and heals 12 HP.',
  },
  defender_lily_tourney: {
    name: 'Tourney Knight', short: 'Tourney', role: 'Lance charge, yard only', cost: 135, like: HALBERD, weight: 2.1, yard: true,
    hp: 310, dmg: 36, range: 38, atkDur: 1.3, ranged: false, cleave: 1, antiSiege: 1.4,
    armor: { arrow: 0.2, melee: 0.15 }, pounce: { dist: 60, mul: 2.4 }, marchSpeed: 105, chaseSpeed: 118,
    blurb: 'A knight on a dressed warhorse. His first blow after a gallop hits 2.4x. Always stands in the yard.',
  },
  defender_lily_mason: {
    name: 'Cathedral Mason', short: 'Mason', role: 'Fast Keep & timber mender', cost: 150, like: MASON, weight: 0.5,
    hp: 200, dmg: 7, range: 26, atkDur: 1.2, ranged: false, cleave: 1,
    marchSpeed: 88, repair: true, repairRange: 130, repairAmount: 11, rebuildStep: 36, keepRepairAmount: 14,
    blurb: 'Works wherever no enemy is near. Modest outer-stone repair, but closes timber fast and mends the Keep nearly twice as fast as a Castle Mason.',
  },
};

// (whoever falls is not lost: the tomb under the Keep mends him, js/sim/tomb.js; so each is dear, and the dearer the longer it takes)
const TOMB = {
  defender_tomb_mummy: {
    name: 'Mummy', short: 'Mummy', role: 'Holds whoever it grips', cost: 20, like: SHIELD, weight: 0.6,
    hp: 105, dmg: 8, range: 25, atkDur: 1.3, ranged: false, cleave: 1, marchSpeed: 60, chaseSpeed: 56, grip: 1.7,
    blurb: 'Weak, but whoever it grips cannot walk on: he has to stay and fight. The great ones tear themselves loose. Out of the tomb again in 3 seconds.',
  },
  defender_tomb_lidbearer: {
    name: 'Lidbearer', short: 'Lid', role: 'Hold the line', cost: 60, like: SHIELD, weight: 1.3,
    hp: 235, dmg: 16, range: 30, atkDur: 1.1, ranged: false, cleave: 1,
    armor: { arrow: 0.45, melee: 0.1 },
    blurb: 'Your line. The lid of his coffin stops 45% of arrow damage and 10% of a blade\'s.',
  },
  defender_tomb_bowman: {
    name: 'Tomb Bowman', short: 'Bow', role: 'Arrows no shield stops', cost: 60, like: BOW, weight: 1.1,
    hp: 105, dmg: 27, range: 205, atkDur: 2.0, ranged: true, proj: 'tombarrow', arrowArc: 0.3,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 },
    blurb: 'Slow, heavy arrows that turn in the air: no shield and no armour stops them. Nearly the reach of a Longbowman.',
  },
  defender_tomb_embalmer: {
    name: 'Embalmer', short: 'Embalmer', role: 'The tomb works faster, yard only', cost: 90, like: SHIELD, weight: 0.9, yard: true,
    hp: 190, dmg: 15, range: 31, atkDur: 1.5, ranged: false, cleave: 1, mends: true,
    blurb: 'While he stands in the yard the tomb mends your fallen half as fast again. A second one adds nothing.',
  },
  defender_tomb_chariot: {
    name: 'Chariot', short: 'Chariot', role: 'Drives through a line, yard only', cost: 190, like: HALBERD, weight: 2.4, yard: true,
    hp: 340, dmg: 26, range: 38, atkDur: 1.3, ranged: false, cleave: 1, antiSiege: 1.3, marchSpeed: 100, chaseSpeed: 112,
    armor: { arrow: 0.25, melee: 0.1 }, drive: { from: 40, to: 110, len: 150, wide: 15, speed: 170, dmg: 42, push: 20, cd: 4.5 },
    blurb: 'With room before it, it drives through everybody on its way and out on the other side: 42 to each. Then it needs a while to turn. Always stands in the yard.',
  },
  defender_tomb_colossus: {
    name: 'Colossus', short: 'Colossus', role: 'Living stone, yard only', cost: 440, like: HALBERD, weight: 5, yard: true,
    hp: 1150, dmg: 66, range: 48, atkDur: 2.3, ranged: false, cleave: 3, antiSiege: 2, marchSpeed: 42, chaseSpeed: 40,
    armor: { arrow: 0.65, melee: 0 },
    blurb: 'Arrows only chip him (65% less), and his obelisk takes three at once. If he falls the tomb needs 55 seconds for him, and everybody else waits. Always stands in the yard.',
  },
  defender_tomb_mason: {
    name: 'Pyramid Mason', short: 'Mason', role: 'Slow and thorough', cost: 170, like: MASON, weight: 0.5,
    hp: 190, dmg: 8, range: 26, atkDur: 1.5, ranged: false, cleave: 1,
    marchSpeed: 76, repair: true, repairRange: 130, repairAmount: 20, rebuildStep: 41, keepRepairAmount: 12,
    blurb: 'Works wherever no enemy is near. Fewer blows than any other builder, and each of them counts for more. His last job took twenty years and is still standing.',
  },
};

// (quick, and they hit hard, and they have about three quarters of anybody else's health; what finishes the wounded: js/sim/courtGuard.js)
const COURT = {
  defender_drowned_blade: {
    name: 'Spite Blade', short: 'Blade', role: 'Hold the line', cost: 35, like: SHIELD, weight: 1.1,
    hp: 165, dmg: 22, range: 28, atkDur: 0.9, ranged: false, cleave: 1, marchSpeed: 92, chaseSpeed: 90,
    blurb: 'Your line: quick, hits harder than any other line soldier, and one good blow drops him.',
  },
  defender_drowned_spiner: {
    name: 'Barb Bow', short: 'Barb', role: 'Poisoned barbs', cost: 50, like: BOW, weight: 1,
    hp: 95, dmg: 14, range: 195, atkDur: 1.25, ranged: true, proj: 'arrow', arrowArc: 0.1, marchSpeed: 92,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 }, poison: { dps: 6, dur: 4 },
    blurb: 'Each barb poisons: 6 damage a second for 4 seconds, and armour does not help. Leaves a crowd wounded for the Queen to finish.',
  },
  defender_drowned_dancer: {
    name: 'Knife Dancer', short: 'Dancer', role: 'Cuts four at once', cost: 65, weight: 1.4,
    hp: 130, dmg: 18, range: 28, atkDur: 1, ranged: false, cleave: 4, marchSpeed: 100, chaseSpeed: 104,
    blurb: 'Her spin cuts up to four enemies with each turn. No armour at all: arrows stop her.',
  },
  defender_drowned_headsman: {
    name: 'Headsman', short: 'Headsman', role: 'Finishes the wounded', cost: 80, like: HALBERD, weight: 1.8,
    hp: 210, dmg: 44, range: 36, atkDur: 1.7, ranged: false, cleave: 1, antiSiege: 1.8, behead: 1 / 3, marchSpeed: 84,
    blurb: 'Whoever his blow leaves with less than a third of his health, he finishes there and then (not the great ones). For the walls the Queen is not on. 1.8x to ladders, towers and rams.',
  },
  defender_drowned_drake: {
    name: 'Drake Rider', short: 'Drake', role: 'Runs up walls from the yard', cost: 130, like: HALBERD, weight: 2.3, yard: true,
    hp: 300, dmg: 36, range: 44, atkDur: 1.15, ranged: false, cleave: 2, antiSiege: 1.4, marchSpeed: 104, chaseSpeed: 110, climbs: true,
    blurb: 'Stands in the yard. When more enemies hold a wall than are in the yard, and your Commander is not on it, he runs straight up to it. Comes back when it is clear.',
  },
  defender_drowned_wyrm: {
    name: 'Court Dragon', short: 'Dragon', role: 'Poisons the foot of your wall', cost: 280, like: HALBERD, weight: 4, yard: true,
    hp: 700, dmg: 52, range: 50, atkDur: 1.8, ranged: false, cleave: 2, antiSiege: 1.5, marchSpeed: 56, chaseSpeed: 54,
    fly: { sweep: { every: 21, speed: 150, high: 48, reach: 95, least: 3, dps: 10, dur: 6 } }, // (21: half a minute of the player's)
    blurb: 'Every 30 seconds, while your Commander is on a wall, it flies along that wall and poisons everybody at its foot. It never leaves the castle, and bowmen can reach it in the air. Guards the yard in between.',
  },
  defender_drowned_wright: {
    name: 'Thorn Wright', short: 'Wright', role: 'What he mends, bites', cost: 140, like: MASON, weight: 0.5,
    hp: 160, dmg: 9, range: 26, atkDur: 1.2, ranged: false, cleave: 1, thorns: 6,
    marchSpeed: 92, repair: true, repairRange: 130, repairAmount: 12, rebuildStep: 36, keepRepairAmount: 8,
    blurb: 'A gap he closes has iron thorns in it: whoever strikes it takes 6 with every blow, until it is stone again. An ordinary mender otherwise.',
  },
};

// (new, each is worth about two thirds of what he costs; with three golden leaves, well over it: js/sim/rings.js)
const GROVE = {
  defender_grove_guard: {
    name: 'Leaf Guard', short: 'Guard', role: 'Hold the line', cost: 40, like: SHIELD, weight: 1.1,
    hp: 180, dmg: 13, range: 36, atkDur: 1.05, ranged: false, cleave: 1, arrowResist: 0.35,
    blurb: 'Your line. The leaf stops 35% of arrow damage, and his spear strikes first. Two leaves from now he is worth two of him.',
  },
  defender_grove_archer: {
    name: 'Far Bow', short: 'Far Bow', role: 'The longest reach', cost: 50, like: BOW, weight: 1,
    hp: 95, dmg: 14, range: 250, atkDur: 1.3, ranged: true, proj: 'arrow', arrowArc: 0.3,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 },
    blurb: 'No other bowman shoots as far as this one, on either side of the wall. Weak when he is new.',
  },
  defender_grove_twigling: {
    name: 'Twigling', short: 'Twigling', role: 'Cheap, grows fast', cost: 25, like: SHIELD, weight: 0.6,
    hp: 95, dmg: 10, range: 25, atkDur: 0.9, ranged: false, cleave: 1, marchSpeed: 88, chaseSpeed: 86, quick: 2,
    blurb: 'A knot of roots that woke up angry. Gets its golden leaves twice as quickly as anybody else.',
  },
  defender_grove_fox: {
    name: 'Fox Rider', short: 'Fox', role: 'Goes round, yard only', cost: 120, like: HALBERD, weight: 2, yard: true,
    hp: 270, dmg: 30, range: 40, atkDur: 1.1, ranged: false, cleave: 1, marchSpeed: 112, chaseSpeed: 124, flanks: 1.8,
    blurb: 'Goes round the fight in your yard to those behind it, bowmen first. Hits 1.8x whoever is busy with somebody else. Always stands in the yard.',
  },
  defender_grove_owl: {
    name: 'Owl Rider', short: 'Owl', role: 'Kills whoever gets in', cost: 200, like: BOW, weight: 1.6,
    hp: 180, dmg: 240, great: 120, range: 0, atkDur: 1, ranged: false, fly: { roosts: true, high: 34, speed: 330, sleep: 6 },
    blurb: 'Waits on the roof of your Keep. It comes down on whoever gets into the castle and kills him with one blow; big ones only lose 120 health. Then it goes back and sleeps, less with every golden leaf. The roof has room for six at most.',
  },
  defender_grove_birch: {
    name: 'Old Birch', short: 'Birch', role: 'Stands in a gap like a gate', cost: 280, like: HALBERD, weight: 4.5, yard: true,
    hp: 850, dmg: 54, range: 46, atkDur: 2.1, ranged: false, cleave: 2, antiSiege: 1.6, marchSpeed: 38, chaseSpeed: 38, gate: true,
    topple: { back: true, len: 100, width: 34, dmg: 70 },
    blurb: 'Slow. When a wall is down it goes and stands in the gap, and its roots hold whoever comes into it, while a Gardener closes it behind. When it falls, it falls on them. Otherwise it guards the yard.',
  },
  defender_grove_gardener: {
    name: 'Gardener', short: 'Gardener', role: 'Her gaps mend themselves', cost: 140, like: MASON, weight: 0.5,
    hp: 160, dmg: 7, range: 26, atkDur: 1.2, ranged: false, cleave: 1, hedge: 0.005,
    marchSpeed: 86, repair: true, repairRange: 130, repairAmount: 11.5, rebuildStep: 35, keepRepairAmount: 8,
    blurb: 'A gap she closes is a hedge, and it is alive: it mends itself, slowly, with nobody near it, until it is stone again. An ordinary mender otherwise.',
  },
};

const HOSTS = { ork: ORK_DEFENDERS, undead: UNDEAD, dwarf: DWARF, lily: LILY, tomb: TOMB, drowned: COURT, grove: GROVE };
/** The recruits of each army, in the order of the number keys. */
export const HOST_ORDER = {};
/** Every one of them, by id. */
export const HOST_DEFENDERS = {};
const ART = {};
for (const [race, list] of Object.entries(HOSTS)) {
  HOST_ORDER[race] = Object.keys(list);
  HOST_ORDER[race].forEach((id, i) => { HOST_DEFENDERS[id] = Object.assign(list[id], { id, hotkey: String(i + 1) }); ART[id] = id.slice(9); });
}
ART.defender_drowned_aloft = 'drowned_aloft'; // (how the Court Dragon is drawn in the air)
ART.defender_grove_perch = 'grove_perch'; ART.defender_grove_stoop = 'grove_stoop'; // (... and an Owl Rider on the roof, and off it)
/** How his picture on a card is drawn, where that is not as he fights. */
export const onCard = (type) => (type === 'defender_grove_owl' ? 'defender_grove_perch' : type);
/** The attacker he is drawn, sized and heard as ('defender_ork_boyz' -> 'ork_boyz'); others as they are. */
export const artOf = (type) => ART[type] || type;
/** Is it a soldier of one of these armies, in the player's service? */
export const isHost = (type) => ART[type] !== undefined;

/** Who stands where a castle's own opening garrison has one of its own men (castle.garrison). */
export const STAND_IN = {
  ork: ORK_FOR,
  undead: { [SHIELD]: 'defender_undead_swordsman', [BOW]: 'defender_undead_archer', [XBOW]: 'defender_undead_archer', [HALBERD]: 'defender_undead_wraith', [MASON]: 'defender_undead_gravedigger' },
  dwarf: { [SHIELD]: 'defender_dwarf_warrior', [BOW]: 'defender_dwarf_gunner', [XBOW]: 'defender_dwarf_gunner', [HALBERD]: 'defender_dwarf_miner', [MASON]: 'defender_dwarf_mason' },
  lily: { [SHIELD]: 'defender_lily_footman', [BOW]: 'defender_lily_bowman', [XBOW]: 'defender_lily_bowman', [HALBERD]: 'defender_lily_knight', [MASON]: 'defender_lily_mason' },
  drowned: { [SHIELD]: 'defender_drowned_blade', [BOW]: 'defender_drowned_spiner', [XBOW]: 'defender_drowned_spiner', [HALBERD]: 'defender_drowned_headsman', [MASON]: 'defender_drowned_wright' },
  grove: { [SHIELD]: 'defender_grove_guard', [BOW]: 'defender_grove_archer', [XBOW]: 'defender_grove_archer', [HALBERD]: 'defender_grove_guard', [MASON]: 'defender_grove_gardener' },
  tomb: { [SHIELD]: 'defender_tomb_lidbearer', [BOW]: 'defender_tomb_bowman', [XBOW]: 'defender_tomb_bowman', [HALBERD]: 'defender_tomb_mummy', [MASON]: 'defender_tomb_mason' },
};
