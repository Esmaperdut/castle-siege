// js/sound/engine.js
// Decides what is heard. The simulation says what happens and where; this:
//  - always plays alarms, and dips the battle under them;
//  - gives everyday sounds a budget per kind, spent on what is nearest the Commander;
//  - pours the rest into a battle roar that swells with the fight and leans to where it is;
//  - remembers what was heard: over a long session everyday sounds step back, alarms never do;
//  - never touches the simulation: it only reads, so matches and replays stay identical.
// Budgets run on real time, so 5x speed sounds busy, not like a machine gun.

import { createMusic, motifOf } from './music.js';
import { lightningAt } from '../stormAmbient.js';
import { SIEGE } from '../config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const db = (d) => Math.pow(10, d / 20);
const W = 1280;
const CX = 640;

// kinds of everyday sound: how many a second are heard one by one (burst = at once, after a lull)
const BUDGET = {
  hits: { rate: 3.6, burst: 3 },
  hack: { rate: 2.4, burst: 2 },
  shots: { rate: 2.6, burst: 3 },
  falls: { rate: 2.4, burst: 3 },
  coins: { rate: 3.5, burst: 3 },
  work: { rate: 1.6, burst: 2 },
  magic: { rate: 3, burst: 3 },
  heavy: { rate: 5, burst: 4 },
  voices: { rate: 0.8, burst: 2 },
  own: { rate: 7, burst: 5 },
};
// and all of them together (the player's own hand apart), served in this order: past about nine
// a second, single blows stop being heard as blows, and belong in the roar
const TOTAL = { rate: 8, burst: 7 };
const ORDER = ['own', 'heavy', 'voices', 'falls', 'hits', 'coins', 'shots', 'magic', 'hack', 'work'];

// name of the event -> what to play. s: sound (or a function of the event's arguments),
// k: kind (none = an alarm, always played), db: level, bed: what an unheard one adds to the roar,
// gap: least seconds between two, duck: dip of the battle [dB, seconds], far: dB lost far away
const FALL = { ork: 'fallOrk', undead: 'fallBones', dwarf: 'fallDwarf', tomb: 'fallTomb' };
const FALL_AS = { grove_twigling: 'fallTwig', grove_sapling: 'chopped', grove_fox: 'fallFox', grove_owl: 'fallOwl', grove_stag: 'fallHorse', lily_maiden: 'fallMaiden', lily_tourney: 'fallHorse', lily_pegasus: 'fallHorse', lily_perrin: 'fallHorse', lily_jehanne: 'fallMaiden', dwarf_copter: 'copterCrash', tomb_chariot: 'fallHorse', tomb_soulbird: 'fallSoul', tomb_beetle: 'fallShell', drowned_drake: 'fallHorse' };
// the great ones are heard whatever else is going on
const GREAT = { lily_griffin: 'fallGriffin', lily_valmont: 'fallHorse', dwarf_ancestor: 'fallStone', dwarf_king: 'fallKing', undead_lord: 'fallLord', tomb_colossus: 'fallStone', tomb_queen: 'fallQueen', drowned_dragon: 'fallGriffin', drowned_nerion: 'fallGriffin', drowned_sisters: 'fallGriffin' };
const fall = (fac, type = '') => FALL_AS[type] || (/goblin/.test(type) ? 'fallGob' : /troll/.test(type) ? 'fallTroll' : /giant|birch|yew/.test(type) ? null : // (his own fall is an alarm)
   FALL[fac] || 'fallMan');
// one of yours: always with the ring of his shield; big ones, small ones and beasts in their own way
const loss = (type = '') => (/goblin|twigling/.test(type) ? 'fallOursGob' : /troll|giant|hulk|wyrm|birch/.test(type) ? 'fallOursBig' : /ancestor|colossus/.test(type) ? 'fallOursStone' : /tourney|chariot|drake|_fox|_owl/.test(type) ? 'fallOursHorse' : /maiden|dancer/.test(type) ? 'fallOursMaiden' : 'fallOurs');
// each warlord's throat: how far the voice (an ork's, or a man's) is lowered or raised
const THROAT = { gorgrak: 0.74, ulka: 0.96, grubnak: 1.2, skabnatch: 1.36, valmont: 0.96, perrin: 1.12, hargrim: 0.74, skarn: 0.86, senu: 1.08, nerion: 1.16, corvane: 0.8, velka: 0.94, rowan: 1.1, yew: 1, hern: 0.88 };
const MANLY = new Set(['valmont', 'perrin', 'hargrim', 'skarn', 'senu', 'nerion', 'corvane', 'hern']);
const SPEAKS = { jehanne: 'barkMere', brunna: 'barkSteam', tallow: 'barkLullaby', tiaret: 'barkReed', tiaretRage: 'barkReedRage', nebamun: 'barkSand', rowan: 'barkLeaf', yew: 'barkYew' }; // no voice of their own: a harp and a choir, a steam whistle, a reed pipe, running sand, a lute under leaves, old wood
const MOOD = { rage: 'Rage', glee: 'Glee' };
const speak = (mood, who) => (who === 'vaelith' ? `barkDead${MOOD[mood] || 'Say'}` : SPEAKS[who] ? SPEAKS[who + (mood === 'grumble' ? 'Rage' : MOOD[mood] || '')] || SPEAKS[who] : !THROAT[who] ? null : MANLY.has(who) ? `barkMan${MOOD[mood] || 'Say'}` : mood === 'scared' ? 'shriek' : `bark${MOOD[mood] || 'Say'}`);
// each trade shouts as it answers when recruited
const PITCH = { defender_shieldbearer: 0.92, defender_longbowman: 1.08, defender_crossbowman: 1.02, defender_halberdier: 0.86, defender_mason: 0.96 };
const PITCH_LIKE = [[/goblin|ork_mason/, 1.5], [/ork_black/, 0.84], [/troll|giant|hulk/, 0.68], [/_dwarf_/, 0.78], [/_tomb_/, 0.7], [/_drowned_/, 1.06], [/twigling/, 1.4], [/birch/, 0.6], [/_grove_/, 1.08], [/peasant|lily_bowman/, 1.12]];
const pitchOf = (type = '') => PITCH[type] || (PITCH_LIKE.find(([like]) => like.test(type)) || [])[1] || 1;
// (the other garrisons': js/sound/garrisonSounds.js, recruit_ork_boyz and so on)
const RECRUIT = {
  defender_shieldbearer: 'recruitShield', defender_longbowman: 'recruitBow', defender_crossbowman: 'recruitCrossbow',
  defender_halberdier: 'recruitHalberd', defender_mason: 'recruitMason',
};
const HOST = { ork: 'Ork', undead: 'Undead', lily: 'Lily', dwarf: 'Dwarf', tomb: 'Tomb' };
const SIDE = { ...HOST, drowned: 'Drowned', grove: 'Grove' }; // (... and whose own the player's side has: js/sound/garrisonSounds.js)
const call = (when) => (sides, faction) => when + (HOST[faction] || 'Human');
export const CUES = {
  clang: { s: (heavy) => (heavy ? 'clangHeavy' : 'clang'), k: 'hits', bed: ['melee', 1] },
  axeHit: { s: (kind) => (kind === 'gate' ? 'hackWood' : 'hackStone'), k: 'hack', bed: ['hack', 1] },
  bowTwang: { s: () => 'bow', k: 'shots', bed: ['melee', 0.25], foe: -3 },
  crossbowSnap: { s: () => 'crossbow', k: 'shots', bed: ['melee', 0.25] },
  unitDeath: { s: fall, k: 'falls', bed: ['roar', 2] },
  coin: { s: (aura) => (aura ? 'coinAura' : 'coin'), k: 'coins', far: 3, combo: true },
  hammerTap: { s: () => 'hammer', k: 'work' },
  oilHiss: { s: () => 'oilPour', k: 'magic' },
  oilSplash: { s: () => 'oilSplash', k: 'magic' },
  shamanZap: { s: () => 'zap', k: 'magic', gap: 0.5 },
  greenBurst: { s: () => 'burst', k: 'magic', gap: 0.5 },
  shamanChant: { s: () => 'chant', k: 'voices', gap: 6 },
  orkRoar: { s: (big) => (big ? 'roarBig' : 'roar'), k: 'voices', bed: ['roar', 12], far: 2, underCall: true },
  bark: { s: speak, k: 'voices', gap: 4, far: 0, underCall: true, rate: (mood, who) => THROAT[who] || 1,
    late: (mood, who) => (who === 'tiaret' && (mood === 'rage' || mood === 'grumble') ? 2.2 : 0) }, // (a lady waits till the horns are done)
  gobShriek: { s: () => 'shriek', k: 'voices', gap: 0.5 },
  graveMoan: { s: () => 'moan', k: 'voices', gap: 1 },
  boneRattle: { s: () => 'rattle', k: 'voices', gap: 0.4 },
  riseOurs: { s: () => 'riseOurs', k: 'own', gap: 0.8, far: 4 }, // one of your dead gets up again
  hollowToll: { s: () => 'warnUndead', k: 'voices', gap: 4, far: 0, underCall: true },
  orkSmash: { s: () => 'smash', k: 'heavy', bed: ['melee', 3] },
  ramImpact: { s: (kind) => (kind === 'gate' ? 'ramGate' : 'ramWall'), k: 'heavy', far: 5 },
  giantStomp: { s: () => 'stomp', k: 'heavy', far: 4 },
  // the Lily Kingdom's flyers: heard as they take wing, from where they will land; then as they land
  takeWing: { s: (type) => (type === 'lily_griffin' || type === 'drowned_dragon' ? 'griffinCry' : type === 'grove_owl' ? 'owlWing' : 'takeWing'), k: 'heavy', gap: 0.35, far: 4 },
  landing: { s: (type) => (type === 'lily_griffin' ? 'griffinLand' : 'landWing'), k: 'heavy', gap: 0.2, far: 5 },
  owlStrikes: { s: () => 'landWing', k: 'heavy', gap: 0.12, far: 4 }, // an Owl Rider of yours comes down on somebody
  shotDown: { s: (type) => (type === 'dwarf_copter' ? 'engineBreak' : type === 'tomb_soulbird' ? null : 'stomp'), k: 'heavy', db: -5, gap: 0.2, far: 5 },
  blessing: { s: () => 'blessing', k: 'magic', gap: 1.5 },
  crowdRuns: { s: () => 'crowdRuns', k: 'voices', gap: 7, far: 5 },
  // the Grudge Hold's powder
  cannonShot: { s: () => 'cannonShot', k: 'heavy', far: 4 },
  blast: { s: () => 'blast', k: 'heavy', far: 4 },
  bombBurst: { s: () => 'bombBurst', k: 'heavy', gap: 0.12, far: 6 },
  gunShot: { s: () => 'gunShot', k: 'shots', bed: ['melee', 0.4] },
  kegFuse: { s: () => 'kegFuse', k: 'heavy', gap: 0.5, far: 6 },
  // the Patient Dynasty: who gets up again, what is carried, dug and built
  embalm: { s: () => 'embalm', k: 'magic', gap: 0.5 },
  soulHome: { s: () => 'soulHome', k: 'magic', gap: 0.5 },
  soulTaken: { s: () => 'soulTaken', k: 'own', gap: 1.2, far: 4 }, // (yours to answer: shoot it down on its way)
  digIn: { s: () => 'digIn', k: 'heavy', gap: 0.6, far: 5 },
  digOut: { s: () => 'digOut', k: 'heavy', gap: 0.4, far: 4 },
  chariot: { s: () => 'chariotHit', k: 'own', gap: 0.5, far: 5 }, // (a whole line of yours at once, or of theirs)
  blockLaid: { s: () => 'blockLaid', k: 'work', gap: 0.2, far: 4 },
  ladderHook: { s: () => 'ladderHook', k: 'heavy' },
  bridgeDrop: { s: () => 'bridgeDrop', k: 'heavy', far: 3 },
  engineDown: { s: (kind) => (kind === 'ladder' ? 'ladderBreak' : kind === 'cannon' ? 'cannonBreak' : kind === 'hourglass' ? 'glassBreak' : 'engineBreak'), k: 'heavy', far: 3 },
  stoneCrumble: { s: () => 'crumble', k: 'heavy' },
  gateShut: { s: () => 'gateShut', k: 'heavy', gap: 0.5 },
  gateOpen: { s: () => 'gateOpen', k: 'heavy', gap: 0.5 },
  keepHit: { s: () => 'keepHit', k: 'heavy', gap: 0.8, far: 2 },
  // the player's own hand
  commanderHit: { s: () => 'clangHero', k: 'own', far: 0 },
  commanderCleave: { s: () => 'cleaveHero', k: 'own', far: 0 }, // the Warboss's blow went through a second one: under the blow itself
  marshalWard: { s: () => 'marshalWard', k: 'own', gap: 12, far: 0 }, // the Lady Marshal's ring: now and then, barely
  commanderHurt: { s: () => 'commanderHurt', k: 'own', gap: 0.45, far: 0 },
  recruit: { s: (type = '') => RECRUIT[type] || type.replace('defender', 'recruit'), k: 'own', far: 2 },
  error: { s: () => 'no', k: 'own', gap: 0.35, far: 0 },
  uiClick: { s: () => 'ui', k: 'own', gap: 0.04, far: 0, ui: true },
  // alarms
  defenderDeath: { s: loss, gap: 0.25, far: 5 },
  greatFall: { s: (fac, type) => GREAT[type], db: (fac, type) => (type === 'tomb_colossus' ? 3 : 0), duck: [-8, 1.8], far: 2 },
  // the great moment of a warlord of the later armies: his whole meter, spent at once
  warlordPower: { s: (who) => `power${who[0].toUpperCase()}${who.slice(1)}`, gap: 2, duck: [-7, 1.6], far: 0 },
  // Mother Tallow's bell: eleven strokes to count, a little louder each; the twelfth is midnight
  tollStroke: { s: () => 'tollStroke', gap: 4, far: 0, db: (n = 6) => (n - 8) * 0.6 },
  // her ring of lights: a note for each, higher the fuller the ring; and one you kept dark
  candleLit: { s: () => 'candleLit', gap: 0.5, far: 9, rate: (n, of) => Math.pow(2, SCALE[Math.min(SCALE.length - 1, Math.floor(n / of * SCALE.length))] / 12) },
  candleDark: { s: () => 'candleDark', gap: 0.5, far: 4 },
  midnight: { s: () => 'midnight', gap: 5, duck: [-9, 2.4], far: 0, onBeat: true },
  // the Collector: he calls at a gate; what you said to him
  rentCalled: { s: () => 'rentCalled', duck: [-6, 1.4], far: 2 },
  rentLast: { s: () => 'rentLast', duck: [-7, 1.4], far: 1 }, // his gong again: four seconds left
  rentPaid: { s: () => 'rentPaid', duck: [-5, 1], far: 0 },
  rentRefused: { s: () => 'rentRefused', duck: [-10, 1.8], far: 0 },
  // Velka's prisoners: a man in chains, one lost in the cage, and all of them out of it
  manChained: { s: () => 'manChained', k: 'own', gap: 0.3, far: 1 },
  mercy: { s: () => 'mercy', k: 'own', gap: 0.12, far: 2 },
  captiveSlain: { s: () => 'captiveSlain', k: 'own', gap: 0.5, far: 1 },
  cageFreed: { s: () => 'cageFreed', duck: [-6, 1.4], far: 1 },
  // the Walking Wood: an acorn in your courtyard, the tree that wakes there and the one that falls; roots, hedges
  leafGrows: { s: () => 'leafGrows', k: 'own', gap: 0.16, far: 3 },
  rootsDown: { s: () => 'rootsDown', k: 'heavy', gap: 0.5, far: 3 },
  acornFalls: { s: () => 'acornFalls', gap: 0.4, duck: [-6, 1.2], far: 1 },
  treeWakes: { s: () => 'treeWakes', gap: 0.5, duck: [-8, 1.8], far: 1 },
  treeFalls: { s: () => 'treeFalls', duck: [-6, 1.2], far: 2 },
  woodWalks: { s: () => 'woodWalks', k: 'heavy', gap: 1.6, far: 4 },
  huntCalled: { s: () => 'huntCalled', gap: 2, duck: [-7, 1.6], far: 0 },
  stagRuns: { s: () => 'stagRuns', gap: 0.8, duck: [-5, 1], far: 1 },
  rootCrawls: { s: () => 'rootCrawls', k: 'heavy', gap: 2, far: 3 },
  rootClimbs: { s: () => 'rootClimbs', gap: 1, duck: [-6, 1.2], far: 2 },
  hedgeGrows: { s: () => 'hedgeGrows', k: 'work', gap: 0.5, far: 4 },
  // the Great Anchor: thrown, in the wall, winding, and its chain cut
  anchorThrown: { s: () => 'anchorThrown', k: 'heavy', far: 4 },
  anchorBites: { s: () => 'anchorBites', gap: 0.5, duck: [-7, 1.2], far: 2 },
  chainWinds: { s: () => 'chainWinds', k: 'heavy', gap: 0.5, far: 4 },
  chainCut: { s: () => 'chainCut', k: 'own', gap: 0.5, far: 1 },
  // the Great Hourglass is set down (its turning is Nebamun's great moment); the ramp has reached the top
  glassSet: { s: () => 'glassSet', gap: 3, duck: [-8, 1.5], far: 2 },
  // its last sand, counted (watch() below); and an hour in which nobody had died
  sandLow: { s: () => 'sandLow', gap: 0.25, duck: [-6, 0.45], far: 2, db: (n) => (n === 8 ? 2.5 : (7 - n) * 0.5), rate: (n) => Math.pow(2, (n > 4 ? 0 : n > 1 ? 3 : 5) / 12) },
  glassEmpty: { s: () => 'glassEmpty', gap: 3, duck: [-4, 0.8], far: 0 },
  // a ramp: where it will be, and that it is nearly up
  rampPlanned: { s: () => 'rampPlanned', gap: 3, duck: [-6, 1.2], far: 1 },
  rampNear: { s: () => 'rampNear', gap: 8, duck: [-7, 1.4], far: 1 },
  glassTurns: { s: () => 'glassTurns', gap: 3, far: 2 },
  rampDone: { s: () => 'rampDone', gap: 3, far: 2 },
  giantFall: { s: () => 'giantFall', duck: [-6, 1.2], far: 2 },
  caveIn: { s: () => 'caveIn', duck: [-6, 1], far: 2, stops: 'rumble' },
  // a wall down; another one soon after it (event() below); a whole tower, always
  breach: { s: () => 'breach', duck: [-12, 1.6], far: 2 },
  breachMore: { s: () => 'breachMore', gap: 0.2, duck: [-5, 0.7], far: 4 },
  towerFall: { s: () => 'towerFall', duck: [-12, 2.6], far: 1 },
  towerMarked: { s: () => 'towerMarked', gap: 3, duck: [-6, 1.4], far: 2 },
  gapHeld: { s: () => 'gapHeld', k: 'own', gap: 6, far: 0 },
  gapShut: { s: () => 'gapShut', duck: [-6, 0.8], far: 2 },
  tunnelDig: { s: () => 'tunnel', gap: 0.5, duck: [-5, 1], far: 3 },
  caveInStart: { s: () => 'rumble', duck: [-6, 1.2], far: 2, hold: true },
  caveInStopped: { s: () => 'wallSaved', far: 2, stops: 'rumble' },
  finalAssault: { s: () => 'finalCall', gap: 5, duck: [-8, 2.6], far: 0 },
  engineSeen: { s: (kind) => (kind === 'tower' ? 'towerComes' : kind === 'cannon' || kind === 'anchor' ? 'cannonComes' : 'ramComes'), gap: 3, far: 4 },
  breachClosed: { s: () => 'breachClosed', duck: [-4, 0.8], far: 2 },
  callHere: { s: () => 'callHere', far: 5, rate: pitchOf },
  callNo: { s: () => 'callNo', far: 5, rate: pitchOf },
  callWhoa: { s: () => 'callWhoa', far: 5, rate: pitchOf },
  callGlad: { s: () => 'callGlad', far: 5, rate: pitchOf },
  wallCritical: { s: () => 'wallCritical', gap: 3, duck: [-6, 0.9], far: 2 },
  wallGroans: { s: () => 'wallGroans', gap: 0.6, far: 5 },
  wallSaved: { s: () => 'wallSaved', gap: 3, far: 2 },
  heartbeat: { s: () => 'heartbeat', far: 0 },
  commanderDown: { s: () => 'commanderDown', duck: [-12, 1.8], far: 0 },
  commanderBack: { s: () => 'commanderBack', duck: [-4, 0.6], far: 0 },
  keepFallen: { s: () => 'keepFallen', duck: [-12, 2.4], far: 0 },
  surgeWarn: { s: call('warn'), gap: 1, duck: [-7, 1.4], far: 0, sides: true },
  surgeLaunch: { s: call('go'), gap: 1, duck: [-8, 1.8], far: 0, sides: true, onBeat: true },
  rout: { s: () => 'rout', duck: [-8, 1.6], far: 0 },
  victory: { s: () => 'victory', duck: [-18, 5], far: 0, hold: true },
  defeat: { s: () => 'defeat', duck: [-18, 5], far: 0, hold: true },
};

// if the recordings did not load
const STANDIN = { fallGob: 'fallOrk', fallTroll: 'fallOrk', riseOurs: 'moan' };
const standIn = (name) => STANDIN[name] || (name.startsWith('fallOurs') ? 'fallOurs' : name.startsWith('recruit_') ? 'recruitShield' : name);
const BED_OF = { ork: 'roarork', undead: 'roardead', tomb: 'roartomb' }; // whose roar is not that of men
const CHEST = { dwarf: 0.84 }; // the roar of men, lowered to a dwarf's chest
const ROARS = { roar: [-5, -9], roardead: [-7, -11], roarork: [-5, -9], roartomb: [-6, -10] }; // how loud at most: theirs, yours
const COUNTED = new Set([8, 6, 4, 3, 2, 1]); // seconds of sand left that are heard
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17]; // coins climb the music's own scale on quick kills: D F G A C
const COMBO_S = 1.5;
const MAX_VOICES = 44;
export const DEFAULTS = { master: 0.8, battle: 1, alerts: 1, music: 1, scenery: 1, night: false, muted: false };

// what is heard far off at each castle now and then: [sound, how often against the others]
const AFAR = { plains: ['bird'], highlands: ['rocks', 'bird', 'rocks'], river: ['splash', 'bird', 'splash'], volcanic: ['lava'], frost: ['ice'], gorge: ['rocks'] };
const MOOD_DB = { title: 1, calm: -4, tension: 0, surge: -4, last: -3 }; // the battle always leads
const MOODS = ['calm', 'tension', 'surge', 'last'];
const SURGE_S = 24;   // how long a surge call keeps the music up by itself
const SETTLE_S = 9;   // quiet needed before the music steps down
const THUNDER_S = 20; // at least this long between two thunders
const WARNING_S = 4;  // the music climbs this long before a surge (some warlords announce it sooner)
const CALL_S = 6;     // soldiers call out at most this often, and
const CLIMB_S = 18;   // about the same stretch of wall only after it was free this long
// a long session: how soon the ear is tired, how soon rested, and what is done about it
const TIRE_S = 3000;  // about this long in battle until fully tired (longer when little happens)
const REST_S = 900;   // and this long on the title screen or in the pause until fresh again
const EASE_DB = -4;   // then the battle loses this much of its highs,
const EASE_LEVEL = -1.5; // and this much altogether
const WORN = { hits: 1, hack: 1, shots: 1, coins: 1, work: 1, falls: 0.7, magic: 0.8 }; // kinds that step back by themselves
const WORN_MAX = 4;   // dB at most, for a sound heard many hundred times
const FORGET_S = 1200; // how slowly the count of what was heard fades
const AGAIN_S = 16;   // a wall that falls, or is about to, within this long of the last one is not a new alarm
const GRIND_S = 36;   // however fierce, a fight keeps the music at its height this long,
const BREATH_S = 40;  // then it steps down for this long (a new surge lifts it at once)
const HORN_S = 150;   // tried again sooner than this, a match opens without its horn
const PAUSE_S = 20;   // a pause longer than this fades to a whisper
const BUILD_S = 1.2;  // at high game speeds what is left is too short for a build-up

/** What the engine reads of a match: called once a frame, never changes anything. */
export function readGame(g) {
  const c = g.commander;
  const segs = [];
  for (const s of g.castle.segments) {
    // a soldier there who could call out, and whether the enemy is up on it
    const by = (u, m) => u.x > s.x - m && u.x < s.x + s.w + m && u.y > s.y - m && u.y < s.y + s.h + m && u.state !== 'death' && !u.remove;
    const man = g.defenders.find((d) => by(d, 70));
    segs.push([s.id, g.breached.has(s.id) ? 0 : g.segmentHp[s.id] / s.maxHp, s.x + s.w / 2, s.y + s.h / 2, man ? man.type : null, g.invaders.some((u) => u.layer === 1 && by(u, 12))]);
  }
  // rams and towers on their way: how close each is to the wall it wants, 0 to 1
  const engines = [];
  for (const e of g.sieges) {
    if ((e.kind !== 'ram' && e.kind !== 'tower' && e.kind !== 'cannon') || e.state !== 'approach' || e.remove || !e.entered) continue;
    const to = g.segmentById.get(e.segId);
    const d = to ? Math.hypot(to.x + to.w / 2 - e.x, to.y + to.h / 2 - e.y) : 400;
    engines.push([e.id, e.kind, e.x, e.y, clamp(1 - (d - 60) / 460, 0, 1)]);
  }
  // knights at the gallop and chariots, theirs and yours, and copters in the air
  const riders = [];
  const chariots = [];
  const copters = [];
  for (const u of g.invaders) {
    if (u.state === 'death' || u.remove || !u.entered) continue;
    if ((u.type === 'lily_tourney' || u.type === 'lily_valmont') && u.state === 'walk') riders.push([u.x, u.y]);
    else if (u.type === 'tomb_chariot' && u.state === 'walk') chariots.push([u.x, u.y]);
    else if (u.type === 'dwarf_copter' && u.air) copters.push([u.x, u.y]);
  }
  for (const d of g.defenders) if (d.state === 'walk' && /_(tourney|rider|chariot)$/.test(d.type)) (/chariot/.test(d.type) ? chariots : riders).push([d.x, d.y]);
  // the Great Hourglass where it stands and the seconds of sand in it (none while it turns); the ramp they are at and how much of it is up
  const h = g.sieges.find((e) => e.kind === 'hourglass' && e.state === 'attack' && !e.remove);
  const glass = h ? [h.x, h.y, h.turnT > 0 ? null : (1 - h.run) * SIEGE.hourglass.sand] : null;
  const r = g.ramps.find((q) => q.state !== 'docked') || g.ramps[g.ramps.length - 1], ramp = r ? [r.x, r.y, r.state === 'docked' ? 1 : r.laid / r.need] : null;
  // Mother Tallow's funeral: where it is while it walks, how near midnight (after it: whether her lights still burn), how full the ring
  const f = g.funeral;
  const lit = f ? f.candles.reduce((n, c) => n + (c.lit != null), 0) : 0;
  const funeral = f ? { at: f.midnight == null ? [[f.x, f.y]] : null, toll: f.midnight == null ? f.toll : lit ? 1 : 0.3, risen: f.midnight != null && lit > 0 } : null;
  const surge = g.director && g.director.surges ? g.director.surges.find((x) => x.telegraphed && !x.launched) : null;
  return { cx: c.x, cy: c.y, engines, riders, chariots, copters, glass, ramp, funeral, surgeIn: surge ? surge.at - g.director.elapsed : null, time: g.time, keep: g.keepMaxHp ? g.keepHp / g.keepMaxHp : 1, segs, over: g.phase !== 'playing' };
}

/**
 * ctx: an AudioContext or OfflineAudioContext. clock: optional { t } in seconds, for rendering a
 * recorded battle offline; live, the context's own clock is used.
 */
export function createEngine(ctx, { clock = null, settings = {}, random = Math.random } = {}) {
  const now = () => (clock ? clock.t : ctx.currentTime);
  const cfg = { ...DEFAULTS, ...settings };
  const bank = Object.create(null);
  const last = Object.create(null); // of each sound: the variations heard last
  const lastAt = Object.create(null);
  const purse = {};
  const heard = { asked: 0, played: 0, by: Object.create(null) };
  let ends = []; // when each sound now playing stops
  let queue = [];
  let ref = { x: CX, y: 360 };
  let speed = 1;

  // ------------------------------------------------------------ the mixing desk
  const gain = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const volume = gain(0);
  volume.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  const makeup = gain(1);
  const glue = ctx.createDynamicsCompressor();
  const pauseLp = ctx.createBiquadFilter();
  const soften = ctx.createBiquadFilter();
  const sum = gain(1);
  sum.connect(pauseLp); pauseLp.connect(soften); soften.connect(glue); glue.connect(makeup); makeup.connect(limiter); limiter.connect(volume);
  pauseLp.type = 'lowpass'; pauseLp.frequency.value = 18000; pauseLp.Q.value = 0.5;
  soften.type = 'highshelf'; soften.frequency.value = 5200;
  const set = (p, v) => { p.value = v; };
  set(limiter.threshold, -5); set(limiter.knee, 3); set(limiter.ratio, 20); set(limiter.attack, 0.002); set(limiter.release, 0.12);
  const battle = gain(cfg.battle);
  const ALERT_TRIM = db(-4);
  const alerts = gain(cfg.alerts * ALERT_TRIM);
  const ducker = gain(1);
  const calm = gain(1); // pause: the battle steps back
  const ease = ctx.createBiquadFilter(); // takes the edge off a long session
  ease.type = 'highshelf'; ease.frequency.value = 3200; ease.gain.value = 0;
  const easeLevel = gain(1);
  battle.connect(ease); ease.connect(easeLevel); easeLevel.connect(ducker); ducker.connect(calm); calm.connect(sum);
  alerts.connect(sum);
  // music and the castle's own air: both step back for alarms and in the pause, like the battle
  const MUSIC_TRIM = db(-3);
  const SCENERY_TRIM = db(-8);
  const music = gain(0);
  const hush = gain(1); // lets the music die away between the title, a match and its end
  const musicSend = gain(0.3);
  const musicDucker = gain(1); // dips with the battle, but only half as far for a surge call: its first beat must be felt
  let stage = gain(1); // the piece now playing; a new one gets its own, so that the old can fade by itself
  stage.connect(hush); hush.connect(music); music.connect(musicDucker); musicDucker.connect(calm); music.connect(musicSend);
  const scenery = gain(0);
  scenery.connect(ducker);
  const clicks = gain(1); // menu sounds stay clear while the battle is muffled by the pause
  clicks.connect(soften);
  const room = ctx.createConvolver();
  room.normalize = false;
  const roomOut = gain(0.55);
  room.connect(roomOut); roomOut.connect(sum);
  const battleRoom = gain(1);
  const alertRoom = gain(1);
  battleRoom.connect(room); alertRoom.connect(room); musicSend.connect(room);

  function applySettings(at = now()) {
    // a perceived-volume curve: half way on the slider sounds about half as loud
    volume.gain.setTargetAtTime(cfg.muted ? 0 : 0.9 * Math.pow(cfg.master, 1.7), at, 0.03);
    battle.gain.setTargetAtTime(Math.pow(cfg.battle, 1.7), at, 0.03);
    battleRoom.gain.setTargetAtTime(Math.pow(cfg.battle, 1.7), at, 0.03);
    alerts.gain.setTargetAtTime(ALERT_TRIM * Math.pow(cfg.alerts, 1.7), at, 0.03);
    alertRoom.gain.setTargetAtTime(ALERT_TRIM * Math.pow(cfg.alerts, 1.7), at, 0.03);
    // (night mode raises quiet things: music and air start lower, or they would come up to the alarms)
    music.gain.setTargetAtTime(MUSIC_TRIM * (cfg.night ? 0.45 : 1) * Math.pow(cfg.music, 1.7), at, 0.05);
    scenery.gain.setTargetAtTime(SCENERY_TRIM * (cfg.night ? 0.55 : 1) * Math.pow(cfg.scenery, 1.7), at, 0.05);
    // night: loud and quiet move together and the highs go, so nothing jumps out
    const n = cfg.night;
    set(glue.threshold, n ? -34 : -20); set(glue.knee, 12); set(glue.ratio, n ? 6 : 2.2);
    set(glue.attack, n ? 0.004 : 0.02); set(glue.release, 0.25);
    set(soften.gain, n ? -7 : -1.5);
    makeup.gain.setTargetAtTime(n ? 0.7 : 1, at, 0.03);
  }
  applySettings();

  // ------------------------------------------------------------ the bank
  const beds = {};
  const extra = new Set(); // names only the garrison played now has
  function load({ name, i, data, sr, note: m = 0, own = null }) {
    if (own) extra.add(name);
    if (name === 'courtyard' && sr !== ctx.sampleRate) { // a convolver takes only the context's own rate
      const k = sr / ctx.sampleRate;
      data = data.map((d) => Float32Array.from({ length: Math.floor(d.length / k) - 1 }, (_, n) => {
        const j = Math.floor(n * k);
        return (d[j] + (d[j + 1] - d[j]) * (n * k - j)) * Math.sqrt(k);
      }));
      sr = ctx.sampleRate;
    }
    const b = ctx.createBuffer(data.length, data[0].length, sr);
    data.forEach((d, c) => b.copyToChannel(d, c));
    if (name === 'courtyard') { room.buffer = b; return; }
    if (name.startsWith('amb')) { airs[name.slice(3).toLowerCase()] = b; blow(); return; }
    if (name.startsWith('music.')) { (instruments[name.slice(6)] ||= []).push({ b, m }); return; }
    if (name.startsWith('bed')) { startBed(name.slice(3).toLowerCase(), b); return; }
    (bank[name] ||= [])[i] = b;
  }
  /** Forgets what only the last garrison had. */
  function unload() {
    for (const k of extra) { delete bank[k]; delete instruments[k.slice(6)]; }
    extra.clear();
  }
  function startBed(key, b) {
    const src = ctx.createBufferSource();
    src.buffer = b; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 0.3;
    const g = gain(0);
    const pan = ctx.createStereoPanner();
    src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(battle);
    src.start(now());
    beds[key] = { lp, g, pan, src };
    chest();
  }
  const chest = () => { if (!beds.roar) return; const men = [army, side].filter((x) => !BED_OF[x]); beds.roar.src.playbackRate.value = men.length && men.every((x) => x === men[0]) ? CHEST[men[0]] || 1 : 1; };

  // ------------------------------------------------------------ the castle's own air
  const airs = {};
  let place = null;
  let wind = null; // { place, src, g } now blowing
  let afarAt = 0;
  let thunderAt = -99;
  let flash = 0;
  function blow() {
    if ((wind && wind.place) === place || (place && !airs[place])) return;
    const t = now();
    if (wind) { wind.g.gain.setTargetAtTime(0, t, 0.5); wind.src.stop(t + 3); wind = null; }
    if (!place) return;
    const src = ctx.createBufferSource();
    src.buffer = airs[place]; src.loop = true;
    const g = gain(0);
    src.connect(g); g.connect(scenery);
    g.gain.setTargetAtTime(1, t, 0.8);
    src.start(t);
    wind = { place, src, g };
  }
  function afar(name, vol = 0, delay = 0) {
    const b = pickVariant(name);
    if (!b) return;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = 0.9 + random() * 0.2;
    const g = gain(db(vol));
    const pan = ctx.createStereoPanner();
    pan.pan.value = (random() * 2 - 1) * 0.8;
    const send = gain(0.35);
    src.connect(g); g.connect(pan); pan.connect(scenery); pan.connect(send); send.connect(battleRoom);
    if (!clock) src.onended = () => { pan.disconnect(); send.disconnect(); };
    src.start(now() + delay);
  }
  function scenes(s, t, heat) {
    if (!place) return;
    if (t >= afarAt) {
      const name = AFAR[place][Math.floor(random() * AFAR[place].length)];
      if (afarAt && !(name === 'bird' && heat > 0.1)) afar(name, -8 * random()); // birds keep away from a fight
      afarAt = t + 7 + random() * 16;
    }
    if (place === 'gorge') { // thunder follows the storm's lightning, but not at every strike
      const f = lightningAt(s && s.time !== undefined ? s.time : t);
      if (f > 0.4 && flash <= 0.4 && t - thunderAt > THUNDER_S) { thunderAt = t; afar('thunder', -9 * random(), 0.6 + random() * 1.8); }
      flash = f;
    }
  }

  // ------------------------------------------------------------ the music
  const instruments = {};
  const lastTake = {};
  /** swell: grows from nothing to its full level over the note. */
  function note(name, midi, at, dur, vol, swell = false, out = stage) {
    const set = instruments[name];
    if (!set) return;
    const drum = set[0].m === 0;
    let far = Infinity;
    for (const x of set) far = Math.min(far, Math.abs(x.m - midi));
    const takes = drum ? set : set.filter((x) => Math.abs(x.m - midi) === far);
    let k = Math.floor(random() * takes.length);
    if (takes.length > 1 && takes[k] === lastTake[name]) k = (k + 1) % takes.length; // two takes of a note take turns
    const v = lastTake[name] = takes[k];
    const src = ctx.createBufferSource();
    src.buffer = v.b;
    src.playbackRate.value = drum ? 0.97 + random() * 0.06 : Math.pow(2, (midi - v.m) / 12);
    const len = v.b.duration / src.playbackRate.value;
    vol *= db(MOOD_DB[mood] || 0);
    const g = gain(vol);
    src.connect(g); g.connect(out);
    src.start(at);
    if (swell) { g.gain.setValueAtTime(vol * 0.03, at); g.gain.exponentialRampToValueAtTime(vol, at + dur); }
    if (!drum && dur < len) { // let go of the note: plucked and struck ones ring on a little
      const rel = name === 'lute' || name === 'chime' ? 0.25 : name === 'pad' ? 0.35 : 0.09;
      g.gain.setValueAtTime(vol, at + dur);
      g.gain.setTargetAtTime(0, at + dur, rel);
      src.stop(Math.min(at + len, at + dur + rel * 6));
    }
    if (!clock) src.onended = () => g.disconnect();
  }
  function newStage(t, fade) {
    stage.gain.setTargetAtTime(0, t, fade);
    const old = stage;
    if (!clock) setTimeout(() => old.disconnect(), 6000);
    stage = gain(1);
    stage.connect(hush);
  }
  // ------------------------------------------------------------ the listener's ear
  let tired = 0; // 0 fresh .. 1: kept from match to match
  let easedAt = -9;
  const worn = Object.create(null); // sound -> [times heard, fading with the minutes; when last]
  function wear(name, kind, t) {
    if (!WORN[kind]) return 0;
    const w = worn[name] ||= [0, t];
    w[0] = w[0] * Math.exp((w[1] - t) / FORGET_S) + 1;
    w[1] = t;
    return -Math.min(WORN_MAX, 1.5 * Math.log2(1 + w[0] / 200)) * WORN[kind];
  }
  function listen(t, dt, fighting, heat) {
    tired = clamp(tired + (fighting ? dt * (0.4 + 0.8 * Math.min(1, heat)) / TIRE_S : -dt / REST_S), 0, 1);
    if (t - easedAt < 2) return;
    easedAt = t;
    ease.gain.setTargetAtTime(EASE_DB * tired, t, 1);
    easeLevel.gain.setTargetAtTime(db(EASE_LEVEL * tired), t, 1);
  }

  let tune = null; // the few notes of an army just chosen
  /** who: { lord, army } or { side }: what he will be heard by, over the title theme, which steps back. */
  function motif(who) {
    const t = now();
    if (tune) { const old = tune; old.gain.setTargetAtTime(0, t, 0.08); if (!clock) setTimeout(() => old.disconnect(), 900); }
    tune = gain(1);
    tune.connect(music);
    let end = 0;
    for (const [ins, m, at, dur, vol] of motifOf(who)) { note(ins, m, t + 0.12 + at, dur, vol, false, tune); end = Math.max(end, at + dur); }
    if (!end) return;
    stage.gain.cancelScheduledValues(t); stage.gain.setTargetAtTime(0.18, t, 0.12); stage.gain.setTargetAtTime(1, t + end, 0.6);
  }

  const composer = createMusic({ play: note, random });
  let mood = 'off';
  let lowerSince = 0;
  let surgeAt = -99;
  let warnAt = -99;
  let surgeLeft = null; // game seconds until the announced surge
  let striking = false; // it broke since the last frame
  let won = false;      // the enemy routs: the fanfares have the field
  let warlord = null;
  let vigil = null; // Mother Tallow's funeral, as in readGame()
  let roseAt = -99;     // since when the music has been at its height
  /** Do the walls hold? A castle of many stretches may have a gap or two and still stand. */
  const stands = (s) => s.segs.filter((x) => x[1] <= 0).length <= s.segs.length * 0.15;
  function feel(s, t, heat) {
    if (s.over || won) return 'off';
    let want = 'calm';
    if (s.keep < 0.35 && t - keepHitAt < 12) want = 'last';
    else if (t - surgeAt < SURGE_S || (heat > 0.8 && !(t - roseAt > GRIND_S && t - roseAt < GRIND_S + BREATH_S))) want = 'surge';
    else if (t - warnAt < 6 || surgeLeft !== null || heat > 0.25 || t - keepHitAt < 8 || !stands(s) || t - fellAt < 25) want = 'tension';
    const up = MOODS.indexOf(want) - MOODS.indexOf(mood);
    if (want === 'surge' && (up > 0 || t - surgeAt < 1)) roseAt = t; // (each new surge is fresh)
    if (up >= 0) lowerSince = t;
    if (up < 0 && t - lowerSince <= SETTLE_S) return mood; // rises at once, settles slowly
    if (mood === 'surge' && up < 0 && s.keep > 0.5 && stands(s)) { // it held: someone is glad of it
      composer.held();
      const at = s.segs.find((x) => x[4] && !x[5]);
      if (at) callOut('callGlad', at[4], at[2], at[3], t);
    }
    return want;
  }
  function sing(want, t, well = true) {
    if (want !== mood && (want === 'off' || mood === 'off' || mood === 'title' || want === 'title')) {
      if (mood !== 'off') { singFrom = t + 1.6; composer.tick(t, 'off'); } // the old piece fades first
      hush.gain.cancelScheduledValues(t);
      if (t < singFrom) hush.gain.setTargetAtTime(0, t, 0.3);
      if (want !== 'off') hush.gain.setValueAtTime(1, Math.max(t, singFrom));
    }
    mood = want;
    const playing = want !== 'off' && want !== 'title' && want !== 'last' && t >= singFrom;
    if (striking && playing) { newStage(t, 0.04); composer.strike(t); }
    striking = false;
    if (surgeLeft !== null && playing) {
      const left = surgeLeft / Math.max(0.1, speed);
      if (composer.climbing || (left > BUILD_S && surgeLeft <= WARNING_S && t - warnAt > 0.3)) {
        if (!composer.climbing) newStage(t, 0.35);
        composer.build(t, left);
        return;
      }
    }
    if (want === 'off' || t >= singFrom) composer.tick(t, want, { army, side, warlord, place, well, tired, coming: surgeLeft !== null, vigil });
  }
  let singFrom = 0;

  // ------------------------------------------------------------ playing one sound
  function pickVariant(name) {
    const v = bank[name];
    if (!v) return null;
    const have = v.filter(Boolean);
    if (!have.length) return null;
    // never one of those heard last, up to half of them
    const was = last[name] ||= [];
    const free = have.filter((b) => !was.includes(b));
    const b = free[Math.floor(random() * free.length)];
    was.push(b);
    while (was.length > Math.min(5, have.length / 2)) was.shift();
    return b;
  }
  const held = {};   // long sounds that something may cut short
  const recent = []; // the latest single sounds, for the player's "that sounded wrong"
  const nearness = (e) => (e.x === undefined ? 1 : clamp(1 - (Math.hypot(e.x - ref.x, e.y - ref.y) - 60) / 520, 0, 1));
  const panOf = (x) => clamp((x - CX) / (W / 2), -1, 1) * 0.75;

  function voicePlay(name, e, cue, opt = {}) {
    if (!name) return false; // (a Giant: his own fall is an alarm)
    const b = pickVariant(name + (SIDE[side] || '')) || pickVariant(name) || pickVariant(standIn(name));
    if (!b) return false;
    const t = now();
    ends = ends.filter((x) => x > t);
    if (cue.k && cue.k !== 'own' && ends.length >= MAX_VOICES) return false;
    const near = nearness(e);
    const alarm = !cue.k || cue.k === 'own';
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = (opt.rate || 1) * (cue.combo || alarm ? 1 : Math.pow(2, (random() - 0.5) * 0.18));
    const far = cue.far === undefined ? 11 : cue.far;
    const g = gain(db((typeof cue.db === 'function' ? cue.db(...(e.args || [])) : cue.db || 0) + (opt.db || 0) + wear(name, cue.k, t) - far * (1 - near) + (alarm || cue.combo ? 0 : (random() - 0.5) * 4)));
    let node = src;
    if (!alarm) { // distance takes the edge off, not only the level
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.3; lp.frequency.value = 1500 * Math.pow(9, near);
      node.connect(lp); node = lp;
    }
    node.connect(g);
    const pan = ctx.createStereoPanner();
    pan.pan.value = opt.pan !== undefined ? opt.pan : e.x === undefined ? 0 : panOf(e.x);
    g.connect(pan);
    pan.connect(cue.ui ? clicks : alarm ? alerts : battle);
    if (!cue.ui) {
      const send = gain(alarm ? 0.22 : 0.1 + 0.2 * (1 - near));
      pan.connect(send); send.connect(alarm ? alertRoom : battleRoom);
      if (!clock) src.onended = () => { pan.disconnect(); send.disconnect(); };
    } else if (!clock) src.onended = () => pan.disconnect();
    ends.push(t + b.duration / src.playbackRate.value);
    src.start(t + (e.delay || 0));
    if (cue.hold) held[name] = g;
    recent.push({ t, sound: name, event: e.name || '', x: e.x === undefined ? null : Math.round(e.x), y: e.y === undefined ? null : Math.round(e.y) });
    if (recent.length > 160) recent.splice(0, 80);
    heard.played++;
    heard.by[name] = (heard.by[name] || 0) + 1;
    if (cue.duck) duck(cue.duck[0], cue.duck[1], cue.onBeat);
    return true;
  }

  let duckUntil = 0;
  let duckTo = 1;
  function duck(d, hold, onBeat) {
    const t = now();
    let to = db(cfg.night ? d * 1.7 : d); // night mode lifts what is quiet, so the battle goes lower for an alarm
    if (t < duckUntil && to >= duckTo) { // already lower for something bigger: stay there until both are over
      to = duckTo;
      hold = Math.max(hold, duckUntil - t);
    }
    duckTo = to;
    duckUntil = t + hold;
    const p = ducker.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(to, t, 0.03);
    p.setTargetAtTime(1, t + hold, 0.35);
    const m = musicDucker.gain;
    m.cancelScheduledValues(t);
    m.setTargetAtTime(onBeat ? Math.sqrt(to) : to * 0.8, t, 0.03);
    m.setTargetAtTime(1, t + hold * 0.7, 0.3);
  }

  // ------------------------------------------------------------ what happens in the battle
  const energy = { melee: 0, hack: 0, roar: 0 };
  const lean = { melee: 0, hack: 0, roar: 0 };
  const combo = { n: 0, t: -9 };
  let fellAt = -99;  // when a wall last fell
  let failAt = -99;  // and when one was last about to

  function event(e) {
    if (e.name === 'unitDeath' && GREAT[(e.args || [])[1]]) e = { ...e, name: 'greatFall' };
    if (e.name === 'breach') {
      const more = now() - fellAt < AGAIN_S;
      fellAt = now();
      if ((e.args || [])[0] === 'tower') e = { ...e, name: 'towerFall' };
      else if (more) e = { ...e, name: 'breachMore' };
    }
    const cue = CUES[e.name];
    if (!cue) return;
    heard.asked++;
    if (e.name === 'surgeLaunch') { surgeAt = now(); surgeLeft = null; striking = true; }
    if (e.name === 'finalAssault') surgeAt = now(); // the horns first, the music on its next bar
    if (e.name === 'surgeWarn') { warnAt = now(); surgeLeft = WARNING_S; }
    if (e.name === 'rout') won = true;
    if (cue.k) queue.push(e);
    else fire(e, cue);
  }

  function fire(e, cue) {
    const t = now();
    if (cue.gap && t - (lastAt[e.name] ?? -99) < cue.gap * (cue.k === 'voices' ? 1 + tired : 1)) return false;
    const late = cue.late ? cue.late(...(e.args || [])) : 0;
    if (late) e = { ...e, delay: late };
    else if (cue.underCall && t - Math.max(lastAt.surgeLaunch ?? -9, lastAt.midnight ?? -9) < 1.5) return false; // the surge call already roars or tolls
    if (e.name === 'surgeLaunch' && t - (lastAt.midnight ?? -9) < 1) return false; // her twelfth stroke is the call
    if ((e.name === 'ramImpact' || e.name === 'blast') && t - fellAt < 0.25) return false; // the blow that broke the wall is in the breach's own sound
    const args = e.args || [];
    const opt = {};
    if (cue.sides) { // the call comes from the side it announces
      const s = args[0] || [];
      const x = s.reduce((a, d) => a + (d === 'W' ? -1 : d === 'E' ? 1 : 0), 0) / (s.length || 1);
      opt.pan = x * 0.7;
    }
    if (cue.combo) {
      if (t - combo.t > COMBO_S) combo.n = 0;
      const i = combo.n < SCALE.length ? combo.n : SCALE.length - 1 - (combo.n % 2); // at the top it sways, never sticks
      opt.rate = Math.pow(2, SCALE[i] / 12);
      opt.db = -0.5 * i;
      combo.n++;
      combo.t = t;
    }
    if (cue.rate) opt.rate = cue.rate(...args);
    if (cue.foe && args[0] === 'foe') opt.db = cue.foe;
    if (cue.stops && held[cue.stops]) held[cue.stops].gain.setTargetAtTime(0, t, 0.12);
    if (!voicePlay(cue.s(...args), e, cue, opt)) return false;
    lastAt[e.name] = t;
    return true;
  }

  function flush(t) {
    if (!queue.length) return;
    const by = {};
    for (const e of queue) (by[CUES[e.name].k] ||= []).push(e);
    queue = [];
    const all = purse.all ||= { n: TOTAL.burst, t };
    all.n = Math.min(TOTAL.burst, all.n + (t - all.t) * TOTAL.rate * (1 - 0.25 * tired));
    all.t = t;
    for (const kind of ORDER) {
      if (!by[kind]) continue;
      const b = BUDGET[kind];
      const p = purse[kind] ||= { n: b.burst, t };
      p.n = Math.min(b.burst, p.n + (t - p.t) * b.rate);
      p.t = t;
      const list = by[kind];
      // the budget goes to what is nearest the Commander
      if (list.length > 1) for (const e of list) e._s = nearness(e) + random() * 0.2;
      list.sort((a, c) => (c._s || 0) - (a._s || 0));
      for (const e of list) {
        const cue = CUES[e.name];
        if (p.n >= 1 && (kind === 'own' || all.n >= 1) && fire(e, cue)) {
          p.n -= 1;
          if (kind !== 'own') all.n -= 1;
        }
        if (cue.bed) {
          const [bed, w] = cue.bed;
          energy[bed] += w / Math.max(1, speed);
          const x = e.x === undefined ? 0 : panOf(e.x);
          lean[bed] += (x - lean[bed]) * Math.min(1, 0.12 * w);
        }
      }
    }
  }

  // ------------------------------------------------------------ once a frame
  const walls = new Map(); // segment id -> 'low' once it has been warned about
  let sandWas = 99;     // seconds in the Great Hourglass at the last look
  let rampSaid = false; // that the ramp is nearly up
  let beat = 0;
  let keepWas = 1;
  let keepHitAt = -99;
  let lastFrame = null;
  let bedAt = 0;
  const level = { melee: 0, hack: 0, roar: 0 };
  let army = 'human'; // whose voices the roar is made of,
  let side = 'human'; // and who the player leads

  const climbs = new Map(); // segment id -> when the enemy was last up on it
  let calledAt = -99;
  function callOut(name, man, x, y, t, delay = 0) {
    if (!man || t - calledAt < CALL_S * (1 + tired)) return; // nobody there, or someone has just called
    if (/maiden|ancestor/.test(man)) return; // (she doesn't shout, and he is made of stone)
    if (fire({ name, args: [man], x, y, delay }, CUES[name])) calledAt = t;
  }

  function watch(s, t) {
    for (const [id, hp, x, y, man, climbed] of s.segs) {
      const low = walls.get(id);
      if (climbed) {
        if (t - (climbs.get(id) ?? -99) > CLIMB_S) callOut('callWhoa', man, x, y, t);
        climbs.set(id, t);
      }
      if (hp <= 0) { if (low !== 'down') callOut('callNo', man, x, y, t, 0.9); walls.set(id, 'down'); continue; } // breached: its own alarm has rung
      if (!low && hp < 0.25) {
        walls.set(id, 'low');
        if (t - fellAt < 1.5) continue; // cracked by the one that has just come down: that was heard
        const more = t - failAt < AGAIN_S;
        fire({ name: more ? 'wallGroans' : 'wallCritical', x, y }, more ? CUES.wallGroans : CUES.wallCritical);
        if (!more) { failAt = t; callOut('callHere', man, x, y, t, 0.75); }
      }
      else if (low && hp > 0.6) { walls.delete(id); fire({ name: 'wallSaved', x, y }, CUES.wallSaved); }
    }
    // the last of the sand is counted aloud
    const left = s.glass && s.glass[2] !== null && !s.over ? Math.ceil(s.glass[2]) : null;
    if (left !== null && left < sandWas && COUNTED.has(left)) fire({ name: 'sandLow', args: [left], x: s.glass[0], y: s.glass[1] }, CUES.sandLow);
    sandWas = left ?? 99;
    // the ramp nearly up: said once, and again only after much of it was taken down
    const up = s.ramp ? s.ramp[2] : 0;
    if (!rampSaid && up >= 0.75 && up < 1) fire({ name: 'rampNear', x: s.ramp[0], y: s.ramp[1] }, CUES.rampNear);
    rampSaid = up >= 0.75 || (rampSaid && up > 0.45);
    // the Keep in danger: a heartbeat, only while it is really being hit
    if (s.keep < keepWas - 1e-6) keepHitAt = t;
    keepWas = s.keep;
    if (s.keep < 0.35 && s.keep > 0 && t - keepHitAt < 6 && !s.over && t >= beat) {
      fire({ name: 'heartbeat' }, CUES.heartbeat);
      beat = t + (s.keep < 0.15 ? 1.05 : 1.7);
    }
  }

  // rams and towers: announced as they come into sight, then heard rolling nearer
  const seen = new Map(); // engine id -> where it was
  let wheels = 0;
  let wheelsPan = 0;
  function engines(list, t, dt) {
    let near = 0;
    let pan = 0;
    for (const [id, kind, x, y, close] of list) {
      const was = seen.get(id);
      if (!was) { seen.set(id, { x, y, at: t }); fire({ name: 'engineSeen', args: [kind], x, y }, CUES.engineSeen); continue; }
      if (Math.hypot(x - was.x, y - was.y) > 0.5) { was.x = x; was.y = y; was.at = t; }
      if (t - was.at < 0.6 && 0.2 + 0.8 * close > near) { near = 0.2 + 0.8 * close; pan = panOf(x); }
    }
    wheels += (near - wheels) * (1 - Math.exp(-dt / 0.5));
    if (near) wheelsPan += (pan - wheelsPan) * (1 - Math.exp(-dt / 0.4));
  }

  // the same for a gallop and for copters: how many, how near, where
  const passing = { gallop: { v: 0, pan: 0, full: 5, top: -6 }, chariot: { v: 0, pan: 0, full: 4, top: -8 }, sand: { v: 0, pan: 0, full: 1, top: -5 }, rotor: { v: 0, pan: 0, full: 2, top: -10 }, funeral: { v: 0, pan: 0, full: 1, top: -2 } };
  function pass(key, list, t, dt) {
    const p = passing[key];
    let sum = 0;
    let x = 0;
    for (const [px, py, k = 1] of list || []) { const w = k * (0.2 + 0.8 * nearness({ x: px, y: py })); sum += w; x += w * panOf(px); }
    p.v += (clamp(sum / p.full, 0, 1) - p.v) * (1 - Math.exp(-dt / 0.4));
    if (sum) p.pan += (x / sum - p.pan) * (1 - Math.exp(-dt / 0.3));
  }

  let activeAt = 0;
  let pausedAt = null; // since when, until it has faded
  let openedAt = -999;
  /** s: what readGame() returns, or null. scene: 'title', or a mood to hold (listening page; well: the walls hold; funeral: as in readGame()). */
  function frame(s, { paused = false, speed: sp = 1, scene = 'off', well = true, funeral = null } = {}) {
    const t = now();
    speed = sp || 1;
    if (s) { ref = { x: s.cx, y: s.cy }; }
    flush(t);
    if (s && !paused) watch(s, t);
    const dt = lastFrame === null ? 0.016 : clamp(t - lastFrame, 0, 0.25);
    lastFrame = t;
    if (!paused) {
      activeAt = t;
      engines((s && s.engines) || [], t, dt);
      pass('gallop', s && s.riders, t, dt);
      pass('chariot', s && s.chariots, t, dt);
      const g = s && !s.over && s.glass; // it hisses faintly all the time, and aloud at the end
      pass('sand', g && g[2] !== null ? [[g[0], g[1], g[2] < 8 ? 1.6 - g[2] / 8 : 0.15]] : null, t, dt);
      pass('rotor', s && s.copters, t, dt);
      pass('funeral', s && !s.over && s.funeral && s.funeral.at, t, dt);
      vigil = s ? s.funeral : funeral;
      if (surgeLeft !== null) {
        surgeLeft = s && s.surgeIn != null ? s.surgeIn : surgeLeft - dt * speed;
        if (surgeLeft < -1.5) surgeLeft = null; // it never came
      }
    }
    const share = 1 - Math.exp(-dt / 0.9);
    for (const k in level) {
      // events a second, smoothed: rises with the fight, dies away in a second or two
      const rate = dt > 0 ? energy[k] / dt : 0;
      level[k] += (rate - level[k]) * share;
      energy[k] = 0;
      if (level[k] < 0.02) level[k] = 0;
    }
    const heat = Math.max(level.melee / 18, level.hack / 26);
    if (!paused || !s) scenes(s, t, heat);
    listen(t, dt, s && !s.over && !paused, heat);
    if (pausedAt !== null && paused && t - pausedAt > PAUSE_S) { // forgotten in the pause: away it goes
      calm.gain.setTargetAtTime(0.04, t, 4);
      pausedAt = null;
    }
    sing(!s ? scene : paused ? mood : feel(s, t, heat), t, s ? s.keep > 0.6 && stands(s) : well);
    if (t - bedAt > 0.08) {
      bedAt = t;
      bed('melee', level.melee, 26, -4.5, t);
      bed('hack', level.hack, 30, -8, t);
      if (beds.wheels) {
        const w = beds.wheels;
        w.g.gain.setTargetAtTime(wheels < 0.02 || paused ? 0 : db(-6 - 16 * (1 - wheels)), t, 0.2);
        w.lp.frequency.setTargetAtTime(400 + 1800 * wheels, t, 0.3);
        w.pan.pan.setTargetAtTime(wheelsPan, t, 0.3);
      }
      for (const k in passing) {
        const b = beds[k];
        if (!b) continue;
        const p = passing[k];
        b.g.gain.setTargetAtTime(p.v < 0.01 || paused ? 0 : db(p.top - 3 * tired - 14 * (1 - Math.sqrt(p.v))), t, 0.15);
        b.lp.frequency.setTargetAtTime(700 + 2100 * p.v, t, 0.3);
        b.pan.pan.setTargetAtTime(p.pan, t, 0.2);
      }
      const roar = level.roar + 0.25 * level.melee + 0.1 * level.hack;
      // theirs, and yours below it (men are not heard over an ork host)
      const kind = (who) => (beds[BED_OF[who]] ? BED_OF[who] : 'roar');
      const theirs = kind(army);
      const ours = kind(side);
      for (const k in ROARS) {
        const top = k === theirs ? ROARS[k][0] : k === ours && !(k === 'roar' && theirs === 'roarork') ? ROARS[k][1] : null;
        bed(k, top === null ? 0 : roar, 20, top ?? -5, t, 'roar');
      }
    }
  }
  function bed(key, v, full, top, t, side = key) {
    const b = beds[key];
    if (!b) return;
    const u = clamp(v / full, 0, 1);
    b.g.gain.setTargetAtTime(u < 0.01 ? 0 : db(top - 22 * (1 - Math.sqrt(u))), t, 0.25);
    b.lp.frequency.setTargetAtTime(500 + 2900 * u, t, 0.4); // a bigger fight is also a brighter one
    b.pan.pan.setTargetAtTime(lean[side] * 0.8, t, 0.5);
  }

  return {
    load, unload, motif, event, frame, heard,
    play(name) { event({ name }); if (CUES[name].k) flush(now()); },
    /** One sound of the bank on its own, for the listening page. */
    solo(sound, opt = {}) { return voicePlay(sound, {}, { far: 0, ui: !!opt.dry }, opt); },
    set(patch) { Object.assign(cfg, patch); applySettings(); },
    get settings() { return { ...cfg }; },
    setPaused(on) {
      const t = now();
      pausedAt = on ? t : null;
      pauseLp.frequency.setTargetAtTime(on ? 520 : 18000, t, 0.08);
      calm.gain.cancelScheduledValues(t);
      calm.gain.setTargetAtTime(on ? 0.35 : 1, t, 0.1);
    },
    /** A new match: forget the last one's walls, combos and roar. */
    reset(faction = army) {
      army = faction;
      chest();
      walls.clear(); queue = []; beat = 0; keepWas = 1; keepHitAt = -99; combo.n = 0;
      for (const k in level) { level[k] = 0; energy[k] = 0; lean[k] = 0; }
      for (const k in lastAt) delete lastAt[k];
      surgeAt = warnAt = calledAt = fellAt = failAt = roseAt = -99;
      climbs.clear();
      surgeLeft = null; striking = false; won = false;
      seen.clear(); wheels = 0; for (const k in passing) passing[k].v = 0; vigil = null; sandWas = 99; rampSaid = false;
      for (const k in held) { held[k].gain.setTargetAtTime(0, now(), 0.2); delete held[k]; } // the last fanfare makes way
      composer.begin();
    },
    /** Whose music it is: decides the drums, the scale and the call that announces a surge; own: who the player leads. */
    lead(faction, lord, own = 'human') { army = faction; warlord = lord; side = own; chest(); },
    /** The castle whose air is heard (its biome), or null. */
    setPlace(biome) { place = AFAR[biome] ? biome : null; afarAt = 0; blow(); },
    /** The match opens: a horn, then the wind alone, then the music. */
    open() {
      const t = now();
      const again = t - openedAt < HORN_S;
      openedAt = t;
      sing('off', t);
      const b = again ? null : pickVariant(`opening${SIDE[side] || ''}`) || pickVariant('opening');
      if (!b) return;
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(music);
      src.start(now() + 0.5);
    },
    afar,
    /** A surge beaten off, for the listening page. */
    held() { composer.held(); },
    /** The player was away this many seconds, out of hearing. */
    rested(sec) { tired = clamp(tired - sec / REST_S, 0, 1); for (const k in worn) worn[k][0] *= Math.exp(-sec / FORGET_S); },
    /** As if this much of a long session had passed, 0 to 1. */
    age(u) {
      tired = u; easedAt = -9;
      for (const k in worn) delete worn[k];
      if (u) for (const n of ['clang', 'clangHeavy', 'hackWood', 'hackStone', 'bow', 'crossbow', 'coin', 'coinAura', 'hammer', 'fallMan', 'fallOrk', 'fallGob', 'fallBones']) worn[n] = [1100 * u, now()];
    },
    get tired() { return tired; },
    get mood() { return mood; },
    /** What was heard in the last seconds before now (or before the pause), newest last. */
    recent(sec = 8) {
      return {
        mood, night: cfg.night, speed, tired: +tired.toFixed(2),
        beds: Object.fromEntries([...Object.entries(level), ['wheels', wheels], ...Object.keys(passing).map((k) => [k, passing[k].v])].map(([k, v]) => [k, +v.toFixed(2)])),
        sounds: recent.filter((x) => x.t > activeAt - sec && x.t <= activeAt + 0.1).map(({ t, ...x }) => ({ ago: +(activeAt - t).toFixed(2), ...x })),
      };
    },
    get ready() { return Object.keys(bank).length; },
  };
}
