// js/main.js
// Boot, DOM screens (title / pause / end), keyboard input, fixed-timestep loop,
// canvas scaling and the read-only debug hook.

import {
  CASTLE_LIST, WORLD_W, WORLD_H,
  isWalkableForDefender, resolveDefenderMovement, getTowerBonusAt,
  getZoneAt, getZoneById, isPointInZone,
} from './castles.js';
import {
  createGame, stepGame, stepGameSeconds, tryStation, buildSnapshot, devDamageSegment, spawnSiege, devDestroySiege, damageInvader,
  spawnInvader, invaderSolidAt, engineSolidAt, wallStandPoint, nearestSegmentTo, attachAudio, layer1Walkable, setBattleRule,
} from './game.js';
import { geometryViolations, createIdleTracker, createCombatTracker, createTeleportTracker } from './audit.js';
import { engineOnBreach } from './sim/state.js';
import { VIEW, renderWorld, renderTitleBackdrop } from './render.js';
import { initHud, setHudVisible, updateHud } from './hud.js';
import { ORK_UNIT_TYPES } from './orkArt.js';
import { UNDEAD_UNIT_TYPES } from './undeadMeta.js';
import { LILY_UNIT_TYPES } from './lilyMeta.js';
import { DWARF_UNIT_TYPES } from './dwarfMeta.js';
import { RAT_UNIT_TYPES } from './ratMeta.js';
import { SUNLESS_UNIT_TYPES } from './sunlessMeta.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { GROVE_UNIT_TYPES } from './groveMeta.js';
import { NOON_UNIT_TYPES } from './noonMeta.js';
import { TOMB_UNIT_TYPES } from './tombMeta.js';
import { LILY_TYPES, DWARF_TYPES, RAT_TYPES, SUNLESS_TYPES, DROWNED_TYPES, GROVE_TYPES, NOON_TYPES, TOMB_TYPES } from './config.js';
import { drawAnyPortrait, bakeAnyCastleBase } from './artStyle.js';
import { audio } from './audio.js';
import { matchLog } from './matchLog.js';
import { createResScale, RES_LEVELS } from './resScale.js';
import {
  FIXED_DT, MAX_FRAME_DT, DEFENDER_ORDER, DEFENDERS, INVADERS, SIEGE, ORK_SIEGE, ORK_TYPES, UNDEAD_SIEGE, UNDEAD_TYPES, LILY_SIEGE, DWARF_SIEGE,
  DIFFICULTIES, DIRECTORS, MATCH_SECONDS, getDifficulty, BATTLE_RULES, RANGED_CUTS, BODY_GAP_RANGE, realSeconds,
  GAME_SPEEDS,
} from './config.js';
import { fmtClock, fmtGold } from './utils.js';

// ---------------------------------------------------------------- dom
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const frameEl = document.getElementById('frame');
const titleScreen = document.getElementById('titleScreen');
const pauseScreen = document.getElementById('pauseScreen');
const endScreen = document.getElementById('endScreen');
const codexModal = document.getElementById('codexModal');
const castleRow = document.getElementById('castleRow');
const diffRow = document.getElementById('diffRow');
const directorRow = document.getElementById('directorRow');
const pauseLegend = document.getElementById('pauseLegend');
const codexTabs = document.getElementById('codexTabs');
const codexBody = document.getElementById('codexBody');
const btnStart = document.getElementById('btnStart');
const btnCodex = document.getElementById('btnCodex');
const btnCodexPause = document.getElementById('btnCodexPause');
const btnCloseCodex = document.getElementById('btnCloseCodex');
const btnResume = document.getElementById('btnResume');
const matchIdRow = document.getElementById('matchIdRow');
const matchIdText = document.getElementById('matchIdText');
const btnCopyMatchId = document.getElementById('btnCopyMatchId');
const btnRestartPause = document.getElementById('btnRestartPause');
const btnMenuPause = document.getElementById('btnMenuPause');
const btnRematch = document.getElementById('btnRematch');
const btnMenuEnd = document.getElementById('btnMenuEnd');
const endTitle = document.getElementById('endTitle');
const endSub = document.getElementById('endSub');
const endMeta = document.getElementById('endMeta');
const endStats = document.getElementById('endStats');

// ---------------------------------------------------------------- state
let screen = 'title';                 // title | playing | paused | ended
let game = null;
let selectedCastle = 'stonekeep';
let selectedDiff = 'siege';
let selectedDirector = 'random';
let gameSpeed = 1;
// Pause-menu world pace: 1 = 100% = the game's normal speed (config WORLD_SPEED).
let selectedWorldPace = 1;
const VALID_PACES = [1.2, 1.15, 1.1, 1.05, 1, 0.95, 0.9, 0.85, 0.8];
let hoverUnitType = null;
let codexOpen = false;
let codexPausedMatch = false;
let activeCodexTab = 'garrison';
// 0× freezes the battle while still letting you recruit and give orders
const SPEEDS = GAME_SPEEDS;
// ms of each frame the world may take stepping (the rest is drawing): ~50 fps at any speed
const STEP_BUDGET_MS = 12;
const thumbs = {};
let viewScale = 1;

const LS_CASTLE = 'kr_castle';
const LS_DIFF = 'kr_difficulty';
const LS_DIRECTOR = 'kr_director';
const LS_PACE = 'kr_world_pace_v2'; // v2: 1 = 100% = normal speed
const LS_RULES = 'kr_battle_rules';
const LS_VIEW = 'kr_view';
let battleRules = { ...BATTLE_RULES };

// ---------------------------------------------------------------- canvas sizing
function resize() {
  const rect = frameEl.getBoundingClientRect();
  // the screen's resolution, times the share the adaptive scaler allows (1 = full)
  const dpr = (window.devicePixelRatio || 1) * resScale.scale;
  const w = Math.max(320, Math.round(rect.width * dpr));
  const h = Math.max(180, Math.round(rect.height * dpr));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  viewScale = cv.width / WORLD_W;
  frameEl.style.setProperty('--s', (rect.width / WORLD_W).toFixed(4));
}
window.addEventListener('resize', resize);

// ---------------------------------------------------------------- title UI
function legendItems() {
  const items = [
    ['WASD', 'Move Commander (courtyard, stairs, ramparts, towers)'],
    ['AURA', "Permanent aura: +20% attack speed, +20% gold from kills"],
  ];
  DEFENDER_ORDER.forEach((type) => {
    const c = DEFENDERS[type];
    items.push([c.hotkey, `${c.name} — ${c.cost}g`]);
  });
  items.push(
    ['Shift', 'Show Ranges'], ['[ ]', 'Game Speed'], ['C', 'Codex'],
    ['M', 'Mute'], ['N', 'That sounded wrong'], ['P', 'Pause'], ['R', 'Restart'], ['G', 'Debug overlay'],
  );
  return items;
}

function makePortraitEl(type, size = 40) {
  const cvP = document.createElement('canvas');
  cvP.className = 'codex-portrait';
  cvP.dataset.type = type;
  cvP.dataset.size = String(size);
  paintCodexPortrait(cvP, type, size);
  return cvP;
}

function paintCodexPortrait(cvP, type, size) {
  const dpr = 2;
  cvP.width = size * dpr;
  cvP.height = size * dpr;
  const cx = cvP.getContext('2d');
  cx.scale(dpr, dpr);
  cx.fillStyle = '#241c12';
  cx.beginPath();
  cx.arc(size / 2, size / 2, size / 2 - 0.5, 0, Math.PI * 2);
  cx.fill();
  drawAnyPortrait(cx, type, size / 2, size / 2, size - 4);
  cx.strokeStyle = ORK_UNIT_TYPES[type] ? 'rgba(150, 210, 90, 0.6)' : UNDEAD_UNIT_TYPES[type] ? 'rgba(150, 235, 190, 0.6)' : LILY_UNIT_TYPES[type] ? 'rgba(236, 130, 116, 0.7)' : DWARF_UNIT_TYPES[type] ? 'rgba(232, 160, 92, 0.7)' : RAT_UNIT_TYPES[type] ? 'rgba(196, 136, 204, 0.7)' : SUNLESS_UNIT_TYPES[type] ? 'rgba(238, 75, 147, 0.7)' : DROWNED_UNIT_TYPES[type] ? 'rgba(242, 122, 72, 0.7)' : GROVE_UNIT_TYPES[type] ? 'rgba(141, 171, 76, 0.8)' : NOON_UNIT_TYPES[type] ? 'rgba(201, 77, 49, 0.8)' : TOMB_UNIT_TYPES[type] ? 'rgba(134, 104, 196, 0.85)' : 'rgba(240, 202, 114, 0.55)';
  cx.lineWidth = 1.2;
  cx.beginPath();
  cx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
  cx.stroke();
}

// The later armies' codex tabs (one whose art is ready but that no warlord leads yet carries a note saying so).
const engineCard = (name, desc, stats = '', c = null) => ({ name, badge: c ? `${c.hp} HP · ${c.bounty}g` : 'Siege engine', stats, desc });
const ARMIES = {
  lily: {
    types: LILY_TYPES,
    engines: [
      engineCard('Oak Ladder', 'Pale oak wrapped in red and cream, with gold hooks that catch the parapet.', `2 Man-at-Arms carriers · ${LILY_SIEGE.ladder.capacity} climbers at once`, LILY_SIEGE.ladder),
      engineCard('Pavilion Tower', 'An oak tower hung with striped cloth, a lily shield on every side and four red spires.', `-${Math.round(LILY_SIEGE.tower.arrowResist * 100)}% arrow resist · Men-at-Arms, and Knights of the Lily on harder sieges`, LILY_SIEGE.tower),
      engineCard('Unicorn Ram', 'A striped tent on wheels. Its log ends in a white unicorn\'s head with a golden horn.', `${LILY_SIEGE.ram.segDmg} wall dmg`, LILY_SIEGE.ram),
    ],
  },
  dwarf: {
    types: DWARF_TYPES,
    engines: [
      engineCard('Great Cannon', 'A bronze barrel on two wheels that breaks walls from far away. It does not fire without its crew.', `${SIEGE.cannon.segDmg} wall dmg every ${SIEGE.cannon.cycle}s, ${SIEGE.cannon.dmg} to the men near · 2 crew`, SIEGE.cannon),
      engineCard('Iron Ladder', 'Copper rungs set close together for short legs, and claws that bite the parapet.', `2 Hold Warrior carriers · ${DWARF_SIEGE.ladder.capacity} climbers at once`, DWARF_SIEGE.ladder),
      engineCard('Rolling Hold', 'A tower of riveted iron with four smoking chimneys and a bronze dwarf\'s face over the door.', `-${Math.round(DWARF_SIEGE.tower.arrowResist * 100)}% arrow resist · Hold Warriors, and Hammer Guards on harder sieges`, DWARF_SIEGE.tower),
      engineCard('Forge Ram', 'An iron roof on wheels with a boiler. Its log ends in a bronze dwarf\'s head.', `${DWARF_SIEGE.ram.segDmg} wall dmg`, DWARF_SIEGE.ram),
    ],
  },
  rat: {
    types: RAT_TYPES,
    note: 'The rats that live under your own castle, armed from its kitchens and drains. Morlo the Piper has not called them up yet, so you will not meet them in battle.',
    engines: [
      engineCard('Great Ladle', 'A soup ladle as long as a cart, thrown like a catapult: barrels of glowcaps for the men on the wall, gliders for the men behind it.', 'Only the rats have one'),
      engineCard('Drainpipe Ladder', 'Bent pipes tied together with rags, with dinner forks for hooks.', 'Same size as every other ladder'),
      engineCard('Crooked House', 'A stolen town house on wheels: windows lit, washing out, and the front door for a bridge.', 'Same size as every other tower'),
      engineCard('Rowboat Ram', 'An upturned boat on wheels. Its log ends in a rat\'s head with iron teeth.', 'Same size as every other ram'),
    ],
  },
  sunless: {
    types: SUNLESS_TYPES,
    note: 'Raiders from a land where the sun stopped rising: few men, and each one a serious fight. Queen Hravna has not marched yet, so you will not meet them in battle.',
    engines: [
      engineCard('Black Sun', 'An iron sun on a mast. It does no damage, but night falls on the stretch of wall it faces, and bowmen cannot shoot what they cannot see.', 'Only the Sunless have one'),
      engineCard('Spruce Ladder', 'Two trunks with the branch stubs still on, bone rungs, and harpoon heads for hooks.', 'Same size as every other ladder'),
      engineCard('Stave Tower', 'Black planks, a skirt of shingles, burning windows, and antlers at the corners.', 'Same size as every other tower'),
      engineCard('Fallen Star Ram', 'Poles under pale hides. Its log ends in a burning piece of the sky.', 'Same size as every other ram'),
    ],
  },
  drowned: {
    types: DROWNED_TYPES,
    note: 'Elves whose city sank, and the dragons they found below it. They hit first and hard, and they break easily. Prince Nerion has not come ashore yet, so you will not meet them in battle.',
    engines: [
      engineCard('Great Anchor', 'Throws a ship\'s anchor into the wall and winds the chain, slowly, until that piece of wall comes down.', 'Only the Drowned Court has one'),
      engineCard('Boarding Ladder', 'Two ship\'s spars bound in orange rope, with small anchors for hooks.', 'Same size as every other ladder'),
      engineCard('Stern Tower', 'The back end of a warship on wheels: lit cabin windows, lanterns, and a folded dragon\'s wing at each side.', 'Same size as every other tower'),
      engineCard('Dragonwing Ram', 'Two dragon\'s wings for a roof. Its log ends in a carved dragon\'s head.', 'Same size as every other ram'),
    ],
  },
  grove: {
    types: GROVE_TYPES,
    note: 'Your castle was built where a forest stood, and the forest wants its place back. Half of this army is the wood itself. Lady Rowan has not come for you yet, so you will not meet them in battle.',
    engines: [
      engineCard('Mother Root', 'An old tree in a cart. Its root goes under the field and climbs your wall, and the army walks up it.', 'Only the Walking Wood has one'),
      engineCard('Sapling Ladder', 'Two young trees, still in leaf. Their shoots curl round the stone.', 'Same size as every other ladder'),
      engineCard('Hollow Oak', 'A hollow stump that walks on its roots. Its rings are the deck.', 'Same size as every other tower'),
      engineCard('Acorn Ram', 'Giant leaves for a roof. Its log ends in an acorn as big as a barrel.', 'Same size as every other ram'),
    ],
  },
  noon: {
    types: NOON_TYPES,
    note: 'Lizards cannot make their own heat, and your walls stay warm long after sunset. They want to lie on them. King Hessak has not come for you yet, so you will not meet them in battle.',
    engines: [
      engineCard('Noon Mirror', 'A golden mirror in a cart. It throws a spot of sun at your wall, and what stands in it burns.', 'Only the Long Noon has one'),
      engineCard('Reed Ladder', 'Bundles of reeds. Its hooks are stone lizard feet.', 'Same size as every other ladder'),
      engineCard('Sun Stair', 'A small temple rolled along on logs, with fires at its corners.', 'Same size as every other tower'),
      engineCard('Tortoise Ram', 'The shell of a tortoise as big as a cart. Its head is now a stone one, on a log.', 'Same size as every other ram'),
    ],
  },
  tomb: {
    types: TOMB_TYPES,
    note: 'Their queen owned this hill four thousand years ago, and nobody has told her that she stopped. You are behind with the rent. Queen Tiaret has not come for you yet, so you will not meet them in battle.',
    engines: [
      engineCard('Great Hourglass', 'When its sand has run out it turns over, and all their fallen stand up again.', 'Only the Patient Dynasty has one'),
      engineCard('Cobra Ladder', 'Two painted staves. The snakes on their ends bite the wall and do not let go.', 'Same size as every other ladder'),
      engineCard('Golden Shrine', 'A gilded shrine on a sledge, with a row of cobras for a parapet.', 'Same size as every other tower'),
      engineCard('Coffin Ram', 'A king\'s coffin on wheels. He knocks at the gate with his own face.', 'Same size as every other ram'),
    ],
  },
};
const CODEX_TABS = [
  { id: 'garrison', label: 'Garrison' },
  { id: 'enemies', label: 'Enemies & Siege' },
  { id: 'orks', label: 'Ork Horde' },
  { id: 'undead', label: 'Undead Host' },
  { id: 'lily', label: 'Lily Kingdom' },
  { id: 'dwarf', label: 'Grudge Hold' },
  { id: 'rat', label: 'Undercity' },
  { id: 'sunless', label: 'Sunless' },
  { id: 'drowned', label: 'Drowned Court' },
  { id: 'grove', label: 'Walking Wood' },
  { id: 'noon', label: 'Long Noon' },
  { id: 'tomb', label: 'Patient Dynasty' },
  { id: 'warlords', label: 'Warlords' },
  { id: 'controls', label: 'Controls' },
];

function renderCodexTab(tabId) {
  activeCodexTab = tabId;
  for (const b of codexTabs.children) b.classList.toggle('active', b.dataset.tab === tabId);
  codexBody.innerHTML = '';

  if (tabId === 'garrison') {
    const grid = document.createElement('div');
    grid.className = 'codex-grid';
    for (const type of DEFENDER_ORDER) {
      const c = DEFENDERS[type];
      const card = document.createElement('div');
      card.className = 'codex-card';
      const info = document.createElement('div');
      info.className = 'codex-info';
      const title = document.createElement('div');
      title.className = 'codex-card-title';
      title.innerHTML = `<span>[${c.hotkey}] ${c.name}</span><span class="codex-badge">${c.cost}g</span>`;
      const stats = document.createElement('div');
      stats.className = 'codex-stats';
      stats.textContent = `HP ${c.hp} · DMG ${c.dmg} · RNG ${c.ranged ? `${c.range}px` : 'Melee'} · ${c.atkDur.toFixed(2)}s`;
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = c.blurb;
      info.append(title, stats, desc);
      card.append(makePortraitEl(type), info);
      grid.appendChild(card);
    }
    codexBody.appendChild(grid);
    return;
  }

  if (tabId === 'enemies') {
    const grid = document.createElement('div');
    grid.className = 'codex-grid';
    const invNotes = {
      invader_raider: 'Fast stormtroopers who hack walls, push rams/ladders, and storm breaches.',
      invader_knight: 'Armored vanguard with heavy steel. Counter with Crossbowmen (3.6x pierce).',
      invader_archer: 'Blocked by intact outer walls; after 15s idle outside, climbs nearby ladders/towers.',
    };
    for (const type of ['invader_raider', 'invader_knight', 'invader_archer']) {
      const c = INVADERS[type];
      const card = document.createElement('div');
      card.className = 'codex-card';
      const info = document.createElement('div');
      info.className = 'codex-info';
      const title = document.createElement('div');
      title.className = 'codex-card-title';
      title.innerHTML = `<span>${c.name}</span><span class="codex-badge">${c.bounty}g bounty</span>`;
      const stats = document.createElement('div');
      stats.className = 'codex-stats';
      stats.textContent = `HP ${c.hp} · DMG ${c.dmg} · SPD ${c.speed} · ${c.chip ? `Wall Chip ${c.chip}` : `RNG ${c.range}px`}`;
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = invNotes[type];
      info.append(title, stats, desc);
      card.append(makePortraitEl(type), info);
      grid.appendChild(card);
    }
    const siegeCards = [
      {
        name: 'Assault Ladder',
        badge: `${SIEGE.ladder.hp} HP · ${SIEGE.ladder.bounty}g`,
        stats: 'Carried by 2 raiders · Shatters to Halberdiers (2.2x)',
        desc: 'Hooks onto intact ramparts; kill both carriers or chop the ladder top down.',
      },
      {
        name: 'Battering Ram',
        badge: `${SIEGE.ram.hp} HP · ${SIEGE.ram.bounty}g`,
        stats: '2-raider crew · Slows to 0.78x / 0.55x uncrewed',
        desc: 'Hammers gates and walls. Snipe its pushing crew with Longbowmen to slow its advance.',
      },
      {
        name: 'Siege Tower',
        badge: `${SIEGE.tower.hp} HP · ${SIEGE.tower.bounty}g`,
        stats: '-50% arrow resist · Dynamic Raiders & 0–4 Knights · Internal climb',
        desc: 'Carries mostly Raiders plus 0–4 Heavy Knights (scaling by Warlord & Difficulty; gold vs crimson pips). They run off one after another, then shield climbers inside!',
      },
    ];
    for (const s of siegeCards) {
      const card = document.createElement('div');
      card.className = 'codex-card';
      const info = document.createElement('div');
      info.className = 'codex-info';
      const title = document.createElement('div');
      title.className = 'codex-card-title';
      title.innerHTML = `<span>${s.name}</span><span class="codex-badge">${s.badge}</span>`;
      const stats = document.createElement('div');
      stats.className = 'codex-stats';
      stats.textContent = s.stats;
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = s.desc;
      info.append(title, stats, desc);
      card.appendChild(info);
      grid.appendChild(card);
    }
    codexBody.appendChild(grid);
    return;
  }

  if (tabId === 'orks' || tabId === 'undead' || ARMIES[tabId]) {
    const undead = tabId === 'undead', army = ARMIES[tabId];
    const cardCls = undead ? 'codex-card undead' : army ? `codex-card ${tabId}` : 'codex-card ork';
    if (army && army.note) {
      const note = document.createElement('p');
      note.className = 'codex-desc codex-note';
      note.textContent = army.note;
      codexBody.appendChild(note);
    }
    const grid = document.createElement('div');
    grid.className = 'codex-grid';
    const fmtStats = (c) => {
      const bits = [`HP ${c.hp}`, `DMG ${c.dmg}`, `SPD ${c.speed}`];
      if (c.proj) bits.push(`RNG ${c.range}px`);
      if (c.chip) bits.push(`Wall ${c.chip}/hit`);
      return bits.join(' · ');
    };
    for (const type of undead ? UNDEAD_TYPES : army ? army.types : ORK_TYPES) {
      const c = INVADERS[type];
      const card = document.createElement('div');
      card.className = cardCls;
      const info = document.createElement('div');
      info.className = 'codex-info';
      const title = document.createElement('div');
      title.className = 'codex-card-title';
      title.innerHTML = `<span>${c.name}</span><span class="codex-badge">${c.bounty}g bounty</span>`;
      const stats = document.createElement('div');
      stats.className = 'codex-stats';
      stats.textContent = fmtStats(c);
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = c.blurb || '';
      info.append(title, stats, desc);
      card.append(makePortraitEl(type), info);
      grid.appendChild(card);
    }
    const undeadEngines = [
      {
        name: 'Bone Ladder',
        badge: `${UNDEAD_SIEGE.ladder.hp} HP · ${UNDEAD_SIEGE.ladder.bounty}g`,
        stats: `2 skeleton carriers · ${UNDEAD_SIEGE.ladder.capacity} climbers at once`,
        desc: 'Dark poles, thick bone rungs, two skeletal hands that grip the parapet. Kill the carriers with blades: shot ones get back up.',
      },
      {
        name: 'Charnel Spire',
        badge: `${UNDEAD_SIEGE.tower.hp} HP · ${UNDEAD_SIEGE.tower.bounty}g`,
        stats: `-${Math.round(UNDEAD_SIEGE.tower.arrowResist * 100)}% arrow resist · Swordsman/Reaper escorts · bone-railed bridge`,
        desc: 'A dark timber tower inside a giant\'s ribcage, lit green from within. Carries skeletons and Shroud Reapers; burns green when it falls.',
      },
      {
        name: 'Ossuary Ram',
        badge: `${UNDEAD_SIEGE.ram.hp} HP · ${UNDEAD_SIEGE.ram.bounty}g`,
        stats: `3 zombie crew · ${UNDEAD_SIEGE.ram.segDmg} wall dmg`,
        desc: 'A coffin on wheels, glowing under its lid, that butts walls with a huge horned skull. Its crew are zombies: keep your men out of their reach.',
      },
    ];
    const orkEngines = [
      {
        name: 'Gobbo Ladder',
        badge: `${ORK_SIEGE.ladder.hp} HP · ${ORK_SIEGE.ladder.bounty}g`,
        stats: `3 Night Goblin carriers · ${ORK_SIEGE.ladder.capacity} climbers at once · fast climb`,
        desc: 'Planks and big bones, with two tusks that bite over the parapet. Flimsier than human ladders, but goblins scurry up three at a time.',
      },
      {
        name: 'Jaw Tower',
        badge: `${ORK_SIEGE.tower.hp} HP · ${ORK_SIEGE.tower.bounty}g`,
        stats: '-30% arrow resist · Savage/Black Ork escorts · drawbridge-jaw',
        desc: 'A giant wooden ork idol on wheels whose drawbridge is a toothed maw. Gorgrak fills it with Black Orks; Skabnatch packs it with goblins.',
      },
      {
        name: 'Boar-Head Ram',
        badge: `${ORK_SIEGE.ram.hp} HP · ${ORK_SIEGE.ram.bounty}g`,
        stats: `3 goblin crew · ${ORK_SIEGE.ram.segDmg} wall dmg · Troll-pushed: faster roll & swing`,
        desc: 'A great boar of stitched hides on log wheels, with an iron head that butts the wall. When a Troll shoves it, kill the Troll first — or scald it with oil.',
      },
    ];
    for (const e of undead ? undeadEngines : army ? army.engines : orkEngines) {
      const card = document.createElement('div');
      card.className = cardCls;
      const info = document.createElement('div');
      info.className = 'codex-info';
      const title = document.createElement('div');
      title.className = 'codex-card-title';
      title.innerHTML = `<span>${e.name}</span><span class="codex-badge">${e.badge}</span>`;
      const stats = document.createElement('div');
      stats.className = 'codex-stats';
      stats.textContent = e.stats;
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = e.desc;
      info.append(title, stats, desc);
      card.appendChild(info);
      grid.appendChild(card);
    }
    codexBody.appendChild(grid);
    return;
  }

  if (tabId === 'warlords') {
    const grid = document.createElement('div');
    grid.className = 'codex-grid';
    for (const d of DIRECTORS) {
      const card = document.createElement('div');
      card.className = d.faction ? `codex-card ${d.faction}` : 'codex-card';
      const info = document.createElement('div');
      info.className = 'codex-info';
      const title = document.createElement('div');
      title.className = 'codex-card-title';
      title.innerHTML = `<span>${d.name}</span><span class="codex-badge">${d.tag}</span>`;
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = d.desc;
      info.append(title, desc);
      if (d.lore) {
        const ul = document.createElement('ul');
        ul.className = 'codex-lore';
        for (const line of d.lore) {
          const li = document.createElement('li');
          li.textContent = line;
          ul.appendChild(li);
        }
        info.appendChild(ul);
      }
      card.appendChild(info);
      grid.appendChild(card);
    }
    codexBody.appendChild(grid);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'legend';
  buildLegend(wrap);
  codexBody.appendChild(wrap);
}

function buildCodexModal() {
  if (!codexTabs || !codexBody) return;
  codexTabs.innerHTML = '';
  for (const t of CODEX_TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'codex-tab';
    btn.dataset.tab = t.id;
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      btn.blur();
      renderCodexTab(t.id);
      audio.uiClick();
    });
    codexTabs.appendChild(btn);
  }
  renderCodexTab('garrison');
}

function buildLegend(el) {
  el.innerHTML = '';
  for (const [key, label] of legendItems()) {
    const span = document.createElement('span');
    span.className = 'key';
    const b = document.createElement('b');
    b.textContent = key;
    span.appendChild(b);
    span.appendChild(document.createTextNode(label));
    el.appendChild(span);
  }
}

function buildCastleCards() {
  castleRow.innerHTML = '';
  for (const c of CASTLE_LIST) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'castle-card';
    card.dataset.id = c.id;

    const canvas = document.createElement('canvas');
    canvas.className = 'thumb';
    canvas.width = 640;
    canvas.height = 360;
    const tctx = canvas.getContext('2d');
    const baked = bakeAnyCastleBase(c, 0.5);
    tctx.drawImage(baked, 0, 0, 640, 360);
    thumbs[c.id] = baked;

    const body = document.createElement('div');
    body.className = 'card-body';

    const name = document.createElement('div');
    name.className = 'card-name';
    name.textContent = c.name;

    const sub = document.createElement('div');
    sub.className = 'card-sub';
    sub.textContent = c.subtitle;

    const desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.textContent = c.description;

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.textContent =
      `${c.segments.length} breachable walls & gates · ${c.dockSlots.length} ladder/tower docks · ` +
      `${c.towers.length} watchtower${c.towers.length > 1 ? 's' : ''} · ${c.stairs.length} staircases`;

    body.append(name, sub, desc, meta);
    card.append(canvas, body);
    card.addEventListener('click', () => {
      selectCastle(c.id);
      audio.unlock();
      audio.uiClick();
    });
    castleRow.appendChild(card);
  }
}

function buildOptionCards(container, list, onPick) {
  container.innerHTML = '';
  for (const item of list) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = item.faction ? `diff-card ${item.faction}` : 'diff-card';
    card.dataset.id = item.id;

    const name = document.createElement('div');
    name.className = 'diff-name';
    name.textContent = item.name;
    const tag = document.createElement('span');
    tag.className = 'diff-tag';
    tag.textContent = item.tag;
    name.appendChild(tag);

    const desc = document.createElement('div');
    desc.className = 'diff-desc';
    desc.textContent = item.desc;

    card.append(name, desc);
    card.addEventListener('click', () => {
      onPick(item.id);
      audio.unlock();
      audio.uiClick();
    });
    container.appendChild(card);
  }
}

function buildDiffCards() {
  buildOptionCards(diffRow, DIFFICULTIES, selectDiff);
}

function buildDirectorCards() {
  if (!directorRow) return;
  directorRow.classList.add('warlord-row');
  buildOptionCards(directorRow, DIRECTORS, selectDirector);
}

function selectCastle(id) {
  selectedCastle = id;
  audio.setPlace(CASTLE_LIST.find((c) => c.id === id)?.biome);
  for (const el of castleRow.children) el.classList.toggle('selected', el.dataset.id === id);
  try { localStorage.setItem(LS_CASTLE, id); } catch (e) { /* private mode */ }
}

function selectDiff(id) {
  selectedDiff = id;
  for (const el of diffRow.children) el.classList.toggle('selected', el.dataset.id === id);
  try { localStorage.setItem(LS_DIFF, id); } catch (e) { /* private mode */ }
}

function selectDirector(id) {
  selectedDirector = id;
  if (directorRow) {
    for (const el of directorRow.children) el.classList.toggle('selected', el.dataset.id === id);
  }
  try { localStorage.setItem(LS_DIRECTOR, id); } catch (e) { /* private mode */ }
}

function snapWorldPace(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 1;
  let best = 1;
  let bestDiff = Infinity;
  for (const p of VALID_PACES) {
    const d = Math.abs(p - n);
    if (d < bestDiff) { bestDiff = d; best = p; }
  }
  return best;
}

function setWorldPace(pace) {
  selectedWorldPace = snapWorldPace(pace);
  for (const b of document.querySelectorAll('.pace-btn[data-pace]')) {
    b.classList.toggle('selected', Math.abs(Number(b.dataset.pace) - selectedWorldPace) < 0.01);
  }
  if (game) { game.worldPace = selectedWorldPace; matchLog.act('pace', { v: selectedWorldPace }); }
  hudDirty = true;
  try { localStorage.setItem(LS_PACE, String(selectedWorldPace)); } catch (e) { /* private mode */ }
}

// ---------------------------------------------------------------- battle rules (pause menu)
const RULES_V = 2; // of the saved battle rules
function cleanRules(raw) {
  const r = { ...BATTLE_RULES };
  if (raw && typeof raw === 'object') {
    if (typeof raw.morale === 'boolean') r.morale = raw.morale;
    if (typeof raw.holdOpenings === 'boolean') r.holdOpenings = raw.holdOpenings;
    if (RANGED_CUTS.includes(raw.rangedCut)) r.rangedCut = raw.rangedCut;
    if (Number.isFinite(raw.bountyMul)) r.bountyMul = Math.round(Math.min(1, Math.max(0.5, raw.bountyMul)) * 20) / 20;
    // (saved before v2: the old default of 2 px, which nobody chose)
    if (raw.v === RULES_V && Number.isFinite(raw.bodyGap)) r.bodyGap = Math.round(Math.min(BODY_GAP_RANGE[1], Math.max(BODY_GAP_RANGE[0], raw.bodyGap)));
  }
  return r;
}

function setBattleRuleUi(key, value) {
  battleRules[key] = value;
  if (key === 'bountyMul') {
    const pct = Math.round(value * 100);
    const slider = document.getElementById('ruleBounty');
    if (slider && Number(slider.value) !== pct) slider.value = String(pct);
    const lbl = document.getElementById('ruleBountyVal');
    if (lbl) lbl.textContent = `${pct}%`;
  }
  if (key === 'bodyGap') {
    const slider = document.getElementById('ruleBodyGap');
    if (slider && Number(slider.value) !== value) slider.value = String(value);
    const lbl = document.getElementById('ruleBodyGapVal');
    if (lbl) lbl.textContent = `${value} px`;
  }
  for (const b of document.querySelectorAll('.pace-btn[data-rule]')) {
    if (b.dataset.rule !== key) continue;
    b.classList.toggle('selected', JSON.parse(b.dataset.val) === value);
  }
  if (game) { setBattleRule(game, key, value); matchLog.act('rule', { key, value }); }
  hudDirty = true;
  try { localStorage.setItem(LS_RULES, JSON.stringify({ ...battleRules, v: RULES_V })); } catch (e) { /* private mode */ }
}

function buildRulesToggle() {
  for (const b of document.querySelectorAll('.pace-btn[data-rule]')) {
    b.addEventListener('click', () => {
      b.blur();
      setBattleRuleUi(b.dataset.rule, JSON.parse(b.dataset.val));
      audio.unlock();
      audio.uiClick();
    });
  }
  const slider = document.getElementById('ruleBounty');
  if (slider) {
    slider.addEventListener('input', () => setBattleRuleUi('bountyMul', Number(slider.value) / 100));
    slider.addEventListener('change', () => { slider.blur(); audio.unlock(); audio.uiClick(); });
  }
  const gapSlider = document.getElementById('ruleBodyGap');
  if (gapSlider) {
    gapSlider.addEventListener('input', () => setBattleRuleUi('bodyGap', Number(gapSlider.value)));
    gapSlider.addEventListener('change', () => { gapSlider.blur(); audio.unlock(); audio.uiClick(); });
  }
  for (const k of Object.keys(battleRules)) setBattleRuleUi(k, battleRules[k]);
}

// ---------------------------------------------------------------- picture (pause menu): looks only, no part of a match
function setView(key, value) {
  VIEW[key] = value;
  for (const b of document.querySelectorAll(`.pace-btn[data-view="${key}"]`)) b.classList.toggle('selected', JSON.parse(b.dataset.val) === value);
  try { localStorage.setItem(LS_VIEW, JSON.stringify(VIEW)); } catch (e) { /* private mode */ }
}

function buildViewToggles() {
  for (const b of document.querySelectorAll('.pace-btn[data-view]')) {
    b.addEventListener('click', () => {
      b.blur();
      setView(b.dataset.view, JSON.parse(b.dataset.val));
      audio.unlock();
      audio.uiClick();
    });
  }
  for (const k of Object.keys(VIEW)) setView(k, VIEW[k]);
}

// ---------------------------------------------------------------- sound (pause menu)
function syncSoundUi() {
  const s = audio.settings;
  for (const el of document.querySelectorAll('input[data-sound]')) {
    const pct = Math.round(s[el.dataset.sound] * 100);
    if (Number(el.value) !== pct) el.value = String(pct);
    const lbl = document.getElementById(`${el.id}Val`);
    if (lbl) lbl.textContent = `${pct}%`;
  }
  for (const b of document.querySelectorAll('.pace-btn[data-night]')) b.classList.toggle('selected', JSON.parse(b.dataset.night) === s.night);
  const muted = document.getElementById('soundMuted');
  if (muted) muted.textContent = s.muted ? 'MUTED — press M' : 'Kept for your next sieges';
}

function buildSoundControls() {
  // what each slider changes is played as it is let go
  const SAMPLE = { master: 'uiClick', battle: 'orkSmash', alerts: 'wallSaved' }; // music and scenery are playing already
  for (const el of document.querySelectorAll('input[data-sound]')) {
    el.addEventListener('input', () => { audio.set({ [el.dataset.sound]: Number(el.value) / 100 }); syncSoundUi(); });
    el.addEventListener('change', () => { el.blur(); audio.unlock(); audio.sample(SAMPLE[el.dataset.sound]); });
  }
  for (const b of document.querySelectorAll('.pace-btn[data-night]')) {
    b.addEventListener('click', () => { b.blur(); audio.set({ night: JSON.parse(b.dataset.night) }); syncSoundUi(); audio.uiClick(); });
  }
  syncSoundUi();
}

function toggleMute() {
  const muted = audio.toggleMute();
  if (game) game.muted = muted;
  hudDirty = true;
  syncSoundUi();
  if (!muted) audio.uiClick();
}

// N: "that sounded wrong". Keeps the moment and what was just heard, in the match log and in this
// browser (tests/sound-lab.html lists them). Nothing in the match changes.
const LS_MOMENTS = 'kr_sound_moments';
let markTimer = 0;
function markSound() {
  const heard = audio.recent();
  if (!game || !heard) return;
  const { master, battle, alerts, music, scenery, muted } = audio.settings;
  matchLog.mark(game, 'sound', { ...heard, volumes: { master, battle, alerts, music, scenery, muted } });
  try {
    const list = JSON.parse(localStorage.getItem(LS_MOMENTS) || '[]');
    list.push({ id: matchLog.id, castle: game.castle.id, director: game.directorId, t: Math.round(game.time * 10) / 10, mood: heard.mood, sounds: heard.sounds.map((x) => [x.ago, x.sound]) });
    localStorage.setItem(LS_MOMENTS, JSON.stringify(list.slice(-30)));
  } catch (e) { /* private mode */ }
  const el = document.getElementById('soundMark');
  el.textContent = 'SOUND MOMENT MARKED';
  show(el, true);
  clearTimeout(markTimer);
  markTimer = setTimeout(() => show(el, false), 1400);
}

function buildPaceToggle() {
  for (const b of document.querySelectorAll('.pace-btn[data-pace]')) {
    b.addEventListener('click', () => {
      b.blur();
      setWorldPace(Number(b.dataset.pace));
      audio.unlock();
      audio.uiClick();
    });
  }
}

function cycleCastle(dir) {
  const ids = CASTLE_LIST.map((c) => c.id);
  const i = ids.indexOf(selectedCastle);
  selectCastle(ids[(i + dir + ids.length) % ids.length]);
  audio.uiClick();
}

function cycleDiff(dir) {
  const ids = DIFFICULTIES.map((d) => d.id);
  const i = ids.indexOf(selectedDiff);
  selectDiff(ids[(i + dir + ids.length) % ids.length]);
  audio.uiClick();
}

function cycleDirector(dir) {
  const ids = DIRECTORS.map((d) => d.id);
  const i = ids.indexOf(selectedDirector);
  selectDirector(ids[(i + dir + ids.length) % ids.length]);
  audio.uiClick();
}

// ---------------------------------------------------------------- screens
function show(el, on) {
  el.classList.toggle('hidden', !on);
}

function setGameSpeed(spd) {
  if (!SPEEDS.includes(spd)) return;
  gameSpeed = spd;
  hudDirty = true;
  audio.uiClick();
}

function stepGameSpeed(dir) {
  const i = SPEEDS.indexOf(gameSpeed);
  const next = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + dir))];
  if (next !== gameSpeed) setGameSpeed(next);
}

function openCodex(tabId) {
  if (codexOpen) return;
  codexOpen = true;
  if (screen === 'playing') {
    codexPausedMatch = true;
    screen = 'paused';
  } else {
    codexPausedMatch = false;
  }
  if (tabId) renderCodexTab(tabId);
  show(codexModal, true);
  audio.uiClick();
}

function closeCodex(silent = false) {
  if (!codexOpen) return;
  codexOpen = false;
  show(codexModal, false);
  if (codexPausedMatch && game) {
    screen = 'playing';
    acc = 0;
  }
  codexPausedMatch = false;
  if (!silent) audio.uiClick();
}

function startMatch() {
  audio.unlock();
  closeCodex(true);
  gameSpeed = 1;
  resScale.startMatch(gameSpeed);
  resize();
  hoverUnitType = null;
  const opts = {
    castleId: selectedCastle,
    difficultyId: selectedDiff,
    directorId: selectedDirector,
    worldPace: selectedWorldPace,
    rules: { ...battleRules },
    seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0,
  };
  game = createGame(opts);
  moveBits = 0;
  matchLog.start(game, opts, FIXED_DT);
  attachAudio(game, audio);
  game.muted = audio.isMuted();
  game.onEnd = () => { /* resolved in the loop */ };
  screen = 'playing';
  hudDirty = true;
  show(titleScreen, false);
  show(pauseScreen, false);
  show(endScreen, false);
  setHudVisible(true);
  updateHud(game, { speed: gameSpeed, paused: false, hoverUnitType: null });
  acc = 0;
}

function togglePause(force) {
  if (!game) return;
  const wantPaused = force !== undefined ? force : screen === 'playing';
  if (wantPaused && screen === 'playing') {
    screen = 'paused';
    hudDirty = true;
    matchLog.mark(game, 'pause');
    showMatchId();
    show(pauseScreen, true);
    audio.uiClick();
  } else if (!wantPaused && screen === 'paused') {
    screen = 'playing';
    hudDirty = true;
    show(pauseScreen, false);
    acc = 0;
    audio.uiClick();
  }
}

// local play only: the recorded match's id, to hand over a moment for investigation
function showMatchId() {
  if (!matchIdRow) return;
  const id = matchLog.id;
  show(matchIdRow, !!id);
  if (id) { matchIdText.textContent = id; btnCopyMatchId.textContent = 'COPY'; }
}

function toTitle() {
  matchLog.end(game, 'quit');
  closeCodex(true);
  screen = 'title';
  game = null;
  resize();
  hoverUnitType = null;
  setHudVisible(false);
  show(titleScreen, true);
  show(pauseScreen, false);
  show(endScreen, false);
  audio.uiClick();
}

function statCell(value, label, sub = '') {
  const div = document.createElement('div');
  div.className = 'stat';
  const v = document.createElement('div');
  v.className = 'v';
  v.textContent = value;
  const k = document.createElement('div');
  k.className = 'k';
  k.textContent = label;
  div.append(v, k);
  if (sub) {
    const s = document.createElement('div');
    s.className = 'sub';
    s.textContent = sub;
    div.appendChild(s);
  }
  return div;
}

function onMatchEnd(result) {
  closeCodex(true);
  hoverUnitType = null;
  screen = 'ended';
  const g = game;
  matchLog.end(g, result);
  const win = result === 'victory';
  endTitle.textContent = win ? 'THE KEEP HOLDS' : 'THE KEEP HAS FALLEN';
  endTitle.classList.toggle('defeat', !win);
  const warlord = g.directorMeta ? ` vs. ${g.directorMeta.name}` : '';
  endSub.textContent = win
    ? `${g.castleName} endures${warlord} — all invaders defeated in ${fmtClock(realSeconds(g.time))}.`
    : `${g.castleName} burns after ${fmtClock(realSeconds(g.time))}${warlord}. The invaders sack the courtyard.`;

  if (endMeta) {
    endMeta.innerHTML = '';
    const diffName = getDifficulty(g.difficultyId).name;
    const chips = [
      ['WARLORD', g.directorMeta ? `${g.directorMeta.name} (${g.directorMeta.tag})` : g.directorId],
      ['FORTRESS', g.castleName],
      ['DIFFICULTY', diffName],
      ['SURGES FACED', `${g.director.launchedCount}/4`],
    ];
    for (const [k, v] of chips) {
      const chip = document.createElement('span');
      chip.className = 'end-chip';
      chip.innerHTML = `${k} <b>${v}</b>`;
      endMeta.appendChild(chip);
    }
  }

  const bt = g.stats.slainByType || {};
  const SHORT = {
    invader_raider: 'R', invader_knight: 'K', invader_archer: 'A',
    ork_night_goblin: 'NG', ork_forest_goblin: 'FG', ork_savage: 'Sav', ork_black: 'Blk',
    ork_troll: 'Trl', ork_giant: 'Gnt', ork_shaman: 'Sha',
    ork_cave_goblin: 'CG', ork_wolf_rider: 'Wlf', ork_boyz: 'Boy',
    undead_skeleton: 'Spr', undead_swordsman: 'Swd', undead_archer: 'Bow', undead_zombie: 'Zom',
    undead_rider: 'Rdr', undead_wraith: 'Rpr', undead_hulk: 'Hlk',
    lily_peasant: 'Psn', lily_footman: 'Man', lily_bowman: 'Bow', lily_knight: 'Knt', lily_maiden: 'Mdn',
    lily_tourney: 'Lnc', lily_pegasus: 'Peg', lily_griffin: 'Grf',
    dwarf_warrior: 'War', dwarf_gunner: 'Gun', dwarf_hammer: 'Ham', dwarf_berserker: 'Brs', dwarf_miner: 'Tun',
    dwarf_crew: 'Crw', dwarf_copter: 'Cop', dwarf_ancestor: 'Anc', dwarf_king: 'King',
  };
  const army = { ork: ORK_TYPES, undead: UNDEAD_TYPES, lily: LILY_TYPES, dwarf: DWARF_TYPES }[g.faction];
  const slainSub = army
    ? army.filter((k) => bt[k]).map((k) => `${bt[k]}${SHORT[k]}`).join(' · ') || 'none'
    : `${bt.invader_raider || 0}R · ${bt.invader_knight || 0}K · ${bt.invader_archer || 0}A`;
  endStats.innerHTML = '';
  endStats.append(
    statCell(fmtClock(realSeconds(g.time)), 'Time Held'),
    statCell(`${g.stats.slain}`, g.faction === 'ork' ? 'Greenskins Slain' : g.faction === 'undead' ? 'Dead Laid to Rest' : 'Invaders Slain', slainSub),
    statCell(`${g.stats.engines}`, 'Engines Destroyed'),
    statCell(`${fmtGold(g.stats.damageDealt)}`, 'Damage Dealt'),
    statCell(`${g.stats.stationed}`, 'Defenders Deployed', `${g.stats.defendersLost || 0} lost`),
    statCell(`${g.stats.breaches} / ${g.stats.repairs}`, 'Breaches / Repairs'),
    statCell(fmtGold(g.stats.goldEarned) + 'g', 'Bounty Earned'),
    statCell(`${Math.round((g.keepHp / g.keepMaxHp) * 100)}%`, 'Keep Integrity'),
  );
  show(endScreen, true);
}

// ---------------------------------------------------------------- input
const keys = new Set();
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const DIGIT_MAP = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
  Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4,
};

window.addEventListener('keydown', (e) => {
  if (PREVENT.has(e.code)) e.preventDefault();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  audio.unlock();
  keys.add(e.code);
  if (e.repeat) return;
  handlePress(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  if (screen === 'playing') togglePause(true);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'playing') togglePause(true);
});

function handlePress(code) {
  if (codexOpen) {
    if (code === 'Escape' || code === 'KeyC') closeCodex();
    return;
  }

  if (screen === 'title') {
    if (code === 'ArrowLeft' || code === 'KeyA') cycleCastle(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') cycleCastle(1);
    else if (code === 'ArrowUp' || code === 'KeyW') cycleDiff(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') cycleDiff(1);
    else if (code === 'KeyQ') cycleDirector(-1);
    else if (code === 'KeyE') cycleDirector(1);
    else if (code === 'KeyC') openCodex();
    else if (code === 'Enter' || code === 'Space') startMatch();
    return;
  }

  if (screen === 'ended') {
    if (code === 'KeyR' || code === 'Enter' || code === 'Space') startMatch();
    else if (code === 'Escape') toTitle();
    return;
  }

  // in match (playing or paused)
  if (code === 'KeyC') {
    openCodex();
    return;
  }
  if (code === 'BracketLeft') {
    stepGameSpeed(-1);
    return;
  }
  if (code === 'BracketRight') {
    stepGameSpeed(1);
    return;
  }
  if (code === 'KeyM') {
    toggleMute();
    return;
  }
  if (code === 'KeyN') {
    markSound();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    togglePause();
    return;
  }
  if (code === 'KeyR') {
    startMatch();
    return;
  }
  if (screen !== 'playing' || !game) return;

  if (code === 'KeyG') {
    game.debug = !game.debug;
    audio.uiClick();
    return;
  }
  const slot = DIGIT_MAP[code];
  if (slot !== undefined) {
    station(DEFENDER_ORDER[slot]);
    hudDirty = true;
  }
}

// every player action that changes the match goes through here or syncInput, recorded for its replay
function station(type) {
  matchLog.act('station', { type });
  tryStation(game, type);
}

let moveBits = 0; // the commander's movement keys, as last recorded
function syncInput() {
  if (!game) return;
  const i = game.input;
  i.up = keys.has('KeyW') || keys.has('ArrowUp');
  i.down = keys.has('KeyS') || keys.has('ArrowDown');
  i.left = keys.has('KeyA') || keys.has('ArrowLeft');
  i.right = keys.has('KeyD') || keys.has('ArrowRight');
  const bits = (i.up ? 1 : 0) | (i.down ? 2 : 0) | (i.left ? 4 : 0) | (i.right ? 8 : 0);
  if (bits !== moveBits) { moveBits = bits; matchLog.act('move', { v: bits }); }
  game.muted = audio.isMuted();
}

// buttons
btnStart.addEventListener('click', () => { btnStart.blur(); startMatch(); });
if (btnCodex) btnCodex.addEventListener('click', () => { btnCodex.blur(); openCodex(); });
if (btnCodexPause) btnCodexPause.addEventListener('click', () => { btnCodexPause.blur(); openCodex(); });
if (btnCloseCodex) btnCloseCodex.addEventListener('click', () => { btnCloseCodex.blur(); closeCodex(); });
btnResume.addEventListener('click', () => { btnResume.blur(); togglePause(false); });
if (btnCopyMatchId) btnCopyMatchId.addEventListener('click', () => {
  btnCopyMatchId.blur();
  const id = matchLog.id;
  if (!id) return;
  const done = () => { btnCopyMatchId.textContent = 'COPIED'; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(id).then(done, () => {});
  else { const r = document.createRange(); r.selectNodeContents(matchIdText); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('copy'); done(); }
});
btnRestartPause.addEventListener('click', () => { btnRestartPause.blur(); startMatch(); });
btnMenuPause.addEventListener('click', () => { btnMenuPause.blur(); toTitle(); });
btnRematch.addEventListener('click', () => { btnRematch.blur(); startMatch(); });
btnMenuEnd.addEventListener('click', () => { btnMenuEnd.blur(); toTitle(); });

// ---------------------------------------------------------------- loop
let last = performance.now();
let acc = 0;
let fpsTimer = 0;
let fpsFrames = 0;
const resScale = createResScale();

let lastHudSync = 0;
let hudDirty = true;
let lastHudGold = -1;
let lastHudPhase = '';

function uiStateObj() {
  return {
    speed: gameSpeed,
    paused: screen === 'paused',
    hoverUnitType,
    showRanges: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
}

function render(ui, now = performance.now()) {
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);

  if (game && screen !== 'title') {
    renderWorld(ctx, game, ui);
    if (hudDirty || (now - lastHudSync) >= 66 || game.gold !== lastHudGold || game.phase !== lastHudPhase) {
      updateHud(game, ui);
      lastHudSync = now;
      lastHudGold = game.gold;
      lastHudPhase = game.phase;
      hudDirty = false;
    }
    if (screen === 'paused') {
      ctx.fillStyle = 'rgba(10, 8, 5, 0.45)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  } else {
    renderTitleBackdrop(ctx, thumbs[selectedCastle] || thumbs.stonekeep);
  }
}

function frame(now) {
  requestAnimationFrame(frame);

  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0;

  // fps over real time (a slow frame counts in full, not cut to MAX_FRAME_DT)
  fpsTimer += Math.min(dt, 1);
  fpsFrames++;
  if (fpsTimer >= 0.5) {
    const fps = Math.round(fpsFrames / fpsTimer);
    if (game) {
      game.fps = fps;
      // only a match actually running says anything about how fast this machine draws it
      if (screen !== 'playing' || game.phase !== 'playing' || gameSpeed <= 0 || document.hidden) resScale.hold();
      else if (resScale.sample(fps, fpsTimer, gameSpeed)) resize();
      game.resPct = Math.round(resScale.scale * 100);
      game.resMaxPct = Math.round(RES_LEVELS[resScale.limitAt(gameSpeed)] * 100);
    }
    fpsTimer = 0;
    fpsFrames = 0;
  }
  if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;

  if (screen === 'playing' && game) {
    syncInput();
    acc += dt * gameSpeed;
    const maxSteps = Math.max(3, Math.ceil(2.5 * gameSpeed));
    // The world steps until it has caught up, or until this frame's share of time for it is
    // spent: on a machine that can't run a crowded field at this speed, the game runs as
    // fast as it can and the picture stays smooth, rather than frames stretching longer and
    // longer as each one owes more steps than the last.
    const t0 = performance.now();
    // (always the same fixed step, at any game speed: the world plays out the same however fast it's watched)
    let steps = 0;
    let outOfTime = false;
    while (acc >= FIXED_DT && steps < maxSteps) {
      stepGame(game, FIXED_DT);
      matchLog.tick(game);
      acc -= FIXED_DT;
      steps++;
      if (performance.now() - t0 > STEP_BUDGET_MS) { outOfTime = true; break; }
    }
    if (outOfTime) acc = Math.min(acc, FIXED_DT);
    if (acc > FIXED_DT * maxSteps) acc = 0;
    if (game.phase !== 'playing' && screen === 'playing') onMatchEnd(game.phase);
  } else {
    acc = 0;
  }

  audio.frame(screen === 'title' ? null : game, { paused: screen === 'paused', speed: gameSpeed });
  render(uiStateObj(), now);
}

// ---------------------------------------------------------------- debug hook
function installDebugHook() {
  const KEYS = [
    'castleId', 'castleName', 'difficulty', 'phase', 'time', 'timeLeft', 'gold',
    'commander', 'defenders', 'invaders', 'sieges', 'segmentHp', 'keepHp', 'keepMaxHp',
    'wallIntegrityPct', 'breaches', 'aura', 'surges', 'stats',
  ];
  const snap = () => (game ? buildSnapshot(game) : null);
  const fn = () => snap();
  for (const k of KEYS) {
    Object.defineProperty(fn, k, {
      configurable: true,
      get() {
        const s = snap();
        return s ? s[k] : undefined;
      },
    });
  }
  Object.defineProperty(window, '__GAME_DEBUG__', {
    configurable: true,
    get() { return fn; },
  });

  // Development-only hooks used by the automated Playwright verification pass.
  window.__KR_TEST__ = {
    get game() { return game; },
    get screen() { return screen; },
    // (recorded like player actions, so a match they touched still replays)
    setGold: (n) => { if (game) { matchLog.act('dev', { fn: 'setGold', args: [n] }); game.gold = n; } },
    damageSegment: (id, amt) => { if (game) { matchLog.act('dev', { fn: 'damageSegment', args: [id, amt] }); devDamageSegment(game, id, amt); } },
    skip: (sec) => {
      if (!game) return;
      matchLog.act('dev', { fn: 'skip', args: [sec] });
      game.time += sec;
      game.director.elapsed += sec;
    },
    spawnSiege: (kind, roadId) => { if (!game) return null; matchLog.act('dev', { fn: 'spawnSiege', args: [kind, roadId] }); return spawnSiege(game, kind, roadId); },
    killSiege: (id) => { if (game) { matchLog.act('dev', { fn: 'killSiege', args: [id] }); devDestroySiege(game, id); } },
    start: (castleId, diffId, directorId) => {
      if (castleId) selectCastle(castleId);
      if (diffId) selectDiff(diffId);
      if (directorId) selectDirector(directorId);
      startMatch();
    },
    get speed() { return gameSpeed; },
    setSpeed: (s) => { if (SPEEDS.includes(s)) setGameSpeed(s); else { gameSpeed = s; hudDirty = true; } }, // tests may run any speed
    get worldPace() { return selectedWorldPace; },
    setWorldPace: (p) => setWorldPace(p),
    get hoverUnitType() { return hoverUnitType; },
    setHoverUnit: (t) => { hoverUnitType = t; },
    openCodex: (tab) => openCodex(tab),
    closeCodex: () => closeCodex(true),
    endNow: (res) => { if (game) { game.phase = res || 'victory'; onMatchEnd(game.phase); } },
  };

  // Headless invariant-audit API: lets the test pass run fast-forwarded
  // simulations (createGame + stepGame loops) and sweep them for geometry
  // and AI rule violations without touching the rendered game.
  window.__KR_AUDIT_API__ = {
    createGame,
    stepGame,
    stepGameSeconds, // (g, gameSec): the audits count in game seconds
    buildSnapshot,
    violations: geometryViolations,
    idleTracker: createIdleTracker,
    combatTracker: createCombatTracker,
    teleportTracker: createTeleportTracker,
    spawnSiege,
    spawnInvader: (g, type, roadId, role) => spawnInvader(g, type, roadId, role),
    damageSegment: devDamageSegment,
    destroySiege: devDestroySiege,
    damageInvader,
    solidAt: (g, x, y) => invaderSolidAt(g, x, y),
    engineSolidAt: (g, x, y) => engineSolidAt(g, x, y),
    standPoint: (g, seg, inv) => wallStandPoint(g, seg, inv),
    nearestSeg: (g, x, y) => nearestSegmentTo(g, x, y),
    station: (g, typeKey) => tryStation(g, typeKey),
    isWalkableForDefender,
    resolveDefenderMovement,
    getTowerBonusAt,
    getZoneAt,
    getZoneById,
    isPointInZone,
    layer1Walkable,
    engineOnBreach,
    live: () => game,
    liveViolations: () => (game ? geometryViolations(game) : []),
  };
}

// ---------------------------------------------------------------- boot
function boot() {
  try {
    const c = localStorage.getItem(LS_CASTLE);
    const d = localStorage.getItem(LS_DIFF);
    const w = localStorage.getItem(LS_DIRECTOR);
    const wp = localStorage.getItem(LS_PACE);
    if (c && CASTLE_LIST.some((x) => x.id === c)) selectedCastle = c;
    if (d && DIFFICULTIES.some((x) => x.id === d)) selectedDiff = d;
    if (w && DIRECTORS.some((x) => x.id === w)) selectedDirector = w;
    if (wp !== null) selectedWorldPace = snapWorldPace(wp);
    const br = localStorage.getItem(LS_RULES);
    if (br) battleRules = cleanRules(JSON.parse(br));
    const vw = JSON.parse(localStorage.getItem(LS_VIEW) || '{}');
    for (const k of Object.keys(VIEW)) if (typeof vw[k] === 'boolean') VIEW[k] = vw[k];
  } catch (e) { /* private mode or bad JSON */ }

  initHud({
    onStation: (type) => { if (game && screen === 'playing') { station(type); hudDirty = true; } },
    onSetSpeed: (spd) => setGameSpeed(spd),
    onToggleMute: () => toggleMute(),
    onTogglePause: () => togglePause(),
    onOpenCodex: () => openCodex(),
    onHoverUnit: (type) => { hoverUnitType = type; hudDirty = true; },
  });
  buildCastleCards();
  buildDiffCards();
  buildDirectorCards();
  buildPaceToggle();
  buildRulesToggle();
  buildViewToggles();
  buildSoundControls();
  buildLegend(pauseLegend);
  buildCodexModal();
  selectCastle(selectedCastle);
  selectDiff(selectedDiff);
  selectDirector(selectedDirector);
  setWorldPace(selectedWorldPace);
  installDebugHook();
  resize();
  requestAnimationFrame(frame);
}

boot();
