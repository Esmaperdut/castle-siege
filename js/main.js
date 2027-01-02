// js/main.js
// Boot, DOM screens (title / pause / end), keyboard input, fixed-timestep loop,
// canvas scaling and the read-only debug hook.

import {
  CASTLE_LIST, WORLD_W, WORLD_H,
  isWalkableForDefender, resolveDefenderMovement, getTowerBonusAt,
  getZoneAt, getZoneById, isPointInZone,
} from './castles.js';
import {
  createGame, stepGame, stepGameSeconds, tryStation, setCommanderTarget, clearCommanderRoute, buildSnapshot, devDamageSegment, spawnSiege, devDestroySiege, damageInvader,
  spawnInvader, invaderSolidAt, engineSolidAt, wallStandPoint, nearestSegmentTo, attachAudio, layer1Walkable, setBattleRule,
} from './game.js';
import { detectMobileMode, detectTabletMode, createMobileController, computeCastleView, getCameraBounds } from './mobileInput.js';
import { geometryViolations, createIdleTracker, createCombatTracker, createTeleportTracker } from './audit.js';
import { engineOnBreach } from './sim/state.js';
import { renderWorld, renderTitleBackdrop } from './render.js';
import { initHud, setHudVisible, updateHud, paintPortraitCanvas } from './hud.js';
import { initWarRoom, showCastle, showDiff, showDirector, showGarrison } from './warRoom.js';
import { LILY_TYPES, DWARF_TYPES, RAT_TYPES, SUNLESS_TYPES, DROWNED_TYPES, GROVE_TYPES, NOON_TYPES, PIT_TYPES, LANTERN_TYPES, TOMB_TYPES } from './config.js';
import { audio } from './audio.js';
import { WARLORD_FACE } from './hudThemes.js';
import { matchLog } from './matchLog.js';
import { createResScale, RES_LEVELS } from './resScale.js';
import {
  FIXED_DT, MAX_FRAME_DT, DEFENDERS, INVADERS, SIEGE, ORK_SIEGE, ORK_TYPES, UNDEAD_SIEGE, UNDEAD_TYPES, LILY_SIEGE, DWARF_SIEGE, TOMB_SIEGE, DROWNED_SIEGE, GROVE_SIEGE,
  DIFFICULTIES, DIRECTORS, FINAL_WAVE_SECONDS, getDifficulty, getDirector, BATTLE_RULES, RANGED_CUTS, BODY_GAP_RANGE, realSeconds,
  GAME_SPEEDS, GARRISONS, garrisonOf,
} from './config.js';
import { fmtClock, fmtGold } from './utils.js';

// ---------------------------------------------------------------- dom
const cv = document.getElementById('cv');
const cvWrap = document.getElementById('cvWrap');
const btnZoomReset = document.getElementById('btnZoomReset');
const rotatePrompt = document.getElementById('rotatePrompt');
const btnPlayPortrait = document.getElementById('btnPlayPortrait');
const ctx = cv.getContext('2d', { alpha: false }); // the terrain covers it all: nothing to blend with the page
const frameEl = document.getElementById('frame');
const titleScreen = document.getElementById('titleScreen');
const pauseScreen = document.getElementById('pauseScreen');
const endScreen = document.getElementById('endScreen');
const codexModal = document.getElementById('codexModal');
const pauseSiege = document.getElementById('pauseSiege');
const pauseTabs = document.getElementById('pauseTabs');
const btnSettings = document.getElementById('btnSettings');
const pauseLegend = document.getElementById('pauseLegend');
const codexTabs = document.getElementById('codexTabs');
const codexBody = document.getElementById('codexBody');
const btnStart = document.getElementById('btnStart');
const btnCodex = document.getElementById('btnCodex');
const btnCodexPause = document.getElementById('btnCodexPause');
const btnCloseCodex = document.getElementById('btnCloseCodex');
const btnResume = document.getElementById('btnResume');
const matchIdRows = document.querySelectorAll('.match-id'); // in the pause panel and on the final screen
const btnRestartPause = document.getElementById('btnRestartPause');
const btnMenuPause = document.getElementById('btnMenuPause');
const btnRematch = document.getElementById('btnRematch');
const btnMenuEnd = document.getElementById('btnMenuEnd');
const endTitle = document.getElementById('endTitle');
const endSub = document.getElementById('endSub');
const endMeta = document.getElementById('endMeta');
const endStats = document.getElementById('endStats');
const endSlain = document.getElementById('endSlain');
const endGold = document.getElementById('endGold');
const endSlainTitle = document.getElementById('endSlainTitle');

// ---------------------------------------------------------------- state
let screen = 'title';                 // title | playing | paused | ended
let game = null;
let selectedCastle = 'stonekeep';
let selectedDiff = 'siege';
let selectedDirector = 'random';
let selectedRace = 'human';           // who the player defends with (config GARRISONS)
let gameSpeed = 1;
// Pause-menu world pace: 1 = 100% = the game's normal speed (config WORLD_SPEED).
let selectedWorldPace = 1;
const VALID_PACES = [1.2, 1.15, 1.1, 1.05, 1, 0.95, 0.9, 0.85, 0.8];
let hoverUnitType = null;
let showRangesToggle = false;
let isMobile = detectMobileMode();
let isTablet = detectTabletMode();
let portraitAllowed = false;
let mobile = null;
const LS_MOB_OPTS = 'kr_mobile_opts';
let mobileOpts = { surgeSlow: true, dockLayout: 'auto', showFps: false };
let surgeSlowActive = false;
let surgeSlowPhase = '';
let surgeSlowT = 0;
let surgeSlowTarget = 0.5;
let surgeWarnRef = null;
let preSurgeSpeed = 1;
let codexOpen = false;
let settingsOpen = false;               // the pause menu's settings, opened from the start screen
let codexPausedMatch = false;
let activeCodexTab = 'garrison';
// 0× freezes the battle while still letting you recruit and give orders
const SPEEDS = GAME_SPEEDS;
// ms of each frame the world may take stepping (the rest is drawing): ~50 fps at any speed
const STEP_BUDGET_MS = 12;
const thumbs = {};
let viewScale = 1;
let needDraw = true; // the picture has to be drawn again, whether or not the battle has moved

const LS_CASTLE = 'kr_castle';
const LS_DIFF = 'kr_difficulty';
const LS_DIRECTOR = 'kr_director';
const LS_RACE = 'kr_defenders';
const LS_PACE = 'kr_world_pace_v2'; // v2: 1 = 100% = normal speed
const LS_RULES = 'kr_battle_rules';
let battleRules = { ...BATTLE_RULES };

// ---------------------------------------------------------------- canvas sizing
function syncMobileMode() {
  isMobile = detectMobileMode();
  isTablet = detectTabletMode(mobileOpts.dockLayout);
  const root = document.documentElement;
  root.classList.toggle('mobile-ui', isMobile);
  root.classList.toggle('tablet-ui', isTablet);
  root.classList.toggle('in-battle', screen === 'playing' || screen === 'paused');
  if (game) {
    game.mobile = isMobile;
    game.fx.maxParticles = isMobile ? 180 : 420;
    game.fx.density = isMobile ? (resScale.scale < 0.85 ? 0.45 : 0.7) : 1;
  }
  const inPortrait = window.innerHeight > window.innerWidth;
  if (!inPortrait) portraitAllowed = false;
  if (rotatePrompt) {
    show(rotatePrompt, isMobile && !isTablet && inPortrait && screen === 'playing' && !portraitAllowed && !codexOpen);
  }
}

function applySmartMobileCamera(forceReset = false) {
  if (!mobile || !game || !isMobile) return;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const sideDockLand = !isTablet && window.innerWidth > window.innerHeight;
  const view = computeCastleView(game.castle, r.width / r.height, sideDockLand);
  if (forceReset || Math.abs(mobile.cam.zoom - (mobile.cam.baseZoom || 1)) < 0.08) {
    mobile.setDefaultCamera(view);
  } else {
    mobile.cam.baseZoom = view.zoom;
    mobile.cam.basePanX = view.panX;
    mobile.cam.basePanY = view.panY;
  }
}

function resize() {
  syncMobileMode();
  if (isMobile && cvWrap) {
    const wr = cvWrap.getBoundingClientRect();
    const sideDockLand = !isTablet && window.innerWidth > window.innerHeight && (screen === 'playing' || screen === 'paused');
    const fitW = sideDockLand ? Math.max(160, wr.width) : Math.max(160, Math.min(wr.width, wr.height * (WORLD_W / WORLD_H)));
    const fitH = sideDockLand ? Math.max(160, wr.height) : fitW * (WORLD_H / WORLD_W);
    cv.style.width = `${Math.round(fitW)}px`;
    cv.style.height = `${Math.round(fitH)}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75) * resScale.scale;
    const w = Math.max(320, Math.round(fitW * dpr));
    const h = Math.max(180, Math.round(fitH * dpr));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      needDraw = true;
    }
    viewScale = cv.width / WORLD_W;
    document.documentElement.style.fontSize = '10px';
    if (game && (screen === 'playing' || screen === 'paused')) applySmartMobileCamera(false);
    return;
  }
  cv.style.width = '';
  cv.style.height = '';
  const rect = frameEl.getBoundingClientRect();
  // the screen's resolution, times the share the adaptive scaler allows (1 = full)
  const dpr = (window.devicePixelRatio || 1) * resScale.scale;
  const w = Math.max(320, Math.round(rect.width * dpr));
  const h = Math.max(180, Math.round(rect.height * dpr));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
    needDraw = true; // (resizing a canvas empties it)
  }
  viewScale = cv.width / WORLD_W;
  // (every size of the menus and the HUD is in rem: 1rem = 10 px of a 1280 px wide frame)
  document.documentElement.style.fontSize = `${(10 * rect.width / WORLD_W).toFixed(3)}px`;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 90));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

// ---------------------------------------------------------------- title UI
function legendItems() {
  const order = garrisonOf(game || { defenderRace: selectedRace }).order;
  if (isMobile) {
    return [
      ['Tap field', 'Walk the Commander there — climbs stairs automatically, snaps to towers, ladders and breaches'],
      ['Drag field', 'Floating thumbstick for direct movement, dodging, and climbing down broken wall rubble'],
      ['Tap recruit', 'Station that defender immediately where the Commander stands'],
      ['Hold recruit', 'Inspect stats and preview range rings or melee patrol zones without spending gold'],
      ['Drag recruit', 'Drop onto a tower or wall — the Commander walks there and stations the unit on arrival'],
      ['Pinch', 'Zoom in up to 2.2× for precision, tap 1× Fit to return'],
      ['⏸ · 1× · 🔊', 'Tap ⏸ to freeze at 0× (reveals ⚙ Menu); hold ⏸ for Menu directly; 1× cycles speed; 🔊 mutes sound'],
    ];
  }
  return [
    ['WASD', 'Move the Commander: yard, stairs, walls and towers. At the broken end of a wall, keep going and he climbs down the rubble'],
    [`1 to ${order.length}`, `Post a ${order.map((t) => DEFENDERS[t].name).join(', ').replace(/, ([^,]*)$/, ' or $1')} where the Commander stands`],
    ['Shift', 'Hold to see how far your soldiers reach'],
    ['[ ]', 'Slower and faster, down to a standstill in which you can still give orders'],
    ['P', 'Pause'], ['C', 'Codex'], ['M', 'Sound on or off'], ['R', 'Start this siege again'],
    ['N', 'Mark a sound that seemed wrong'], ['G', 'Technical details'],
  ];
}

function makePortraitEl(type, size = 52) {
  const c = document.createElement('canvas');
  c.className = 'codex-portrait';
  paintPortraitCanvas(c, type, size);
  return c;
}

// The later armies' codex tabs (one whose art is ready but that no warlord leads yet carries a note saying so).
/** How often a man starts up one of an army's ladders, in the player's seconds. */
const upEvery = (army) => `a man up it every ${realSeconds(army.ladder.climbDur * SIEGE.ladder.next).toFixed(1)} s`;
const engineCard = (name, desc, stats = '', c = null) => ({ name, badge: c ? `${c.hp} HP · ${c.bounty}g` : 'Siege engine', stats, desc });
const ARMIES = {
  lily: {
    types: LILY_TYPES,
    engines: [
      engineCard('Oak Ladder', 'Pale oak wrapped in red and cream, with gold hooks that catch the parapet.', `2 Man-at-Arms carriers · ${upEvery(LILY_SIEGE)}`, LILY_SIEGE.ladder),
      engineCard('Pavilion Tower', 'An oak tower hung with striped cloth, a lily shield on every side and four red spires.', `-${Math.round(LILY_SIEGE.tower.arrowResist * 100)}% arrow resist · Men-at-Arms, and Knights of the Lily on harder sieges`, LILY_SIEGE.tower),
      engineCard('Unicorn Ram', 'A striped tent on wheels. Its log ends in a white unicorn\'s head with a golden horn.', `${LILY_SIEGE.ram.segDmg} wall dmg`, LILY_SIEGE.ram),
    ],
  },
  dwarf: {
    types: DWARF_TYPES,
    engines: [
      engineCard('Great Cannon', 'A bronze barrel on two wheels that breaks walls from far away. It does not fire without its crew.', `${SIEGE.cannon.segDmg} wall dmg every ${SIEGE.cannon.cycle}s, ${SIEGE.cannon.dmg} to the men near · 2 crew`, SIEGE.cannon),
      engineCard('Iron Ladder', 'Copper rungs set close together for short legs, and claws that bite the parapet.', `2 Hold Warrior carriers · ${upEvery(DWARF_SIEGE)}`, DWARF_SIEGE.ladder),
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
    note: 'Elves thrown out of their own kingdom for cruelty, and proud of it. Their black ships come at night, for prisoners. They hit first and hard, and they break easily.',
    engines: [
      engineCard('Great Anchor', 'Corvane\'s. Throws a ship\'s anchor into the wall and winds the chain until that wall comes down. Cut the chain by hand from the wall, or break the engine with bows.', `Wall down in ${SIEGE.anchor.wind}s · cut, throws again in ${SIEGE.anchor.reload}s · -${Math.round(SIEGE.anchor.arrowResist * 100)}% arrow resist`, SIEGE.anchor),
      engineCard('Boarding Ladder', 'Two ship\'s spars bound in purple rope, with small anchors for hooks.', `2 Spite Blade carriers · ${upEvery(DROWNED_SIEGE)}`, DROWNED_SIEGE.ladder),
      engineCard('Stern Tower', 'The back end of a warship on wheels: lit cabin windows, lanterns, and a folded dragon\'s wing at each side. Mistress Velka\'s has a cage on top for the men she took from you.', `-${Math.round(DROWNED_SIEGE.tower.arrowResist * 100)}% arrow resist · Spite Blades, and Headsmen on harder sieges`, DROWNED_SIEGE.tower),
      engineCard('Dragonwing Ram', 'Two dragon\'s wings for a roof. Its log ends in a carved dragon\'s head.', `${DROWNED_SIEGE.ram.segDmg} wall dmg`, DROWNED_SIEGE.ram),
    ],
  },
  grove: {
    types: GROVE_TYPES,
    note: 'Your castle was built where a forest stood, and the forest wants its place back. Half of this army is the wood itself: it grows up your walls, and in your courtyard.',
    engines: [
      engineCard('Moving Wood', 'Old Yew\'s. An army stands in it, and it walks to your wall while your Commander is not on that wall. There it takes root, and they go up.', `Two roots, ${SIEGE.wood.capacity} climbers on each · as strong as many are in it · oil does it double harm`, { hp: `${SIEGE.wood.each} a man`, bounty: SIEGE.wood.bounty }),
      engineCard('Mother Root', 'An old tree in a cart. It stands far off; its root goes under the field and climbs your wall, and they walk up it. Cut the root by hand from the wall, or break the tree with bows.', `${SIEGE.root.capacity} climbers at once · cut, starts again in ${SIEGE.root.again}s · -${Math.round(SIEGE.root.arrowResist * 100)}% arrow resist`, SIEGE.root),
      engineCard('Sapling Ladder', 'Two young trees, still in leaf. Their shoots curl round the stone.', `2 Leaf Guard carriers · ${upEvery(GROVE_SIEGE)}`, GROVE_SIEGE.ladder),
      engineCard('Hollow Oak', 'A hollow stump that walks on its roots. Its rings are the deck.', `-${Math.round(GROVE_SIEGE.tower.arrowResist * 100)}% arrow resist · Leaf Guards`, GROVE_SIEGE.tower),
      engineCard('Acorn Ram', 'Giant leaves for a roof. Its log ends in an acorn as big as a barrel.', `${GROVE_SIEGE.ram.segDmg} wall dmg`, GROVE_SIEGE.ram),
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
  pit: {
    types: PIT_TYPES,
    note: 'Hell is full. The Brimstone Host is looking for somewhere with thick walls and a view, and has seen yours. Duke Asmorel has not come for you yet, so you will not meet them in battle.',
    engines: [],
  },
  lantern: {
    types: LANTERN_TYPES,
    note: 'Your castle stands where the Emperor\'s favourite painting shows a hill with a plum tree. The Emperor does not change paintings. General Asagiri has not come for you yet, so you will not meet them in battle.',
    engines: [],
  },
  tomb: {
    types: TOMB_TYPES,
    engines: [
      engineCard('Great Hourglass', 'Nebamun\'s. When its sand has run out it turns over, and all their fallen stand up again, each only once.', `Turns every ${SIEGE.hourglass.sand}s · stops far out: longbows on a tower`, SIEGE.hourglass),
      { name: 'Great Ramp', badge: 'Cannot be struck', stats: 'Four men side by side · nobody takes it down', desc: 'Senu\'s. A road of mud brick to the top of your wall, built block by block. Nothing breaks it and nobody takes it down: once it is there, hold the top. With each assault he begins another.' },
      engineCard('Cobra Ladder', 'Two painted staves. The snakes on their ends bite the wall and do not let go.', `2 Mummy carriers · ${upEvery(TOMB_SIEGE)}`, TOMB_SIEGE.ladder),
      engineCard('Golden Shrine', 'A gilded shrine on a sledge, with a row of cobras for a parapet.', `-${Math.round(TOMB_SIEGE.tower.arrowResist * 100)}% arrow resist · Mummies, and Lidbearers on harder sieges`, TOMB_SIEGE.tower),
      engineCard('Coffin Ram', 'A king\'s coffin on wheels. He knocks at the gate with his own face.', `${TOMB_SIEGE.ram.segDmg} wall dmg`, TOMB_SIEGE.ram),
    ],
  },
};
const CODEX_TABS = [
  { id: 'garrison', label: 'Your garrison' },
  { id: 'warlords', label: 'Warlords' },
  { id: 'controls', label: 'Controls' },
  { group: 'Armies' },
  { id: 'enemies', label: 'Human Host' },
  { id: 'orks', label: 'Ork Horde' },
  { id: 'undead', label: 'Undead Host' },
  { id: 'lily', label: 'Lily Kingdom' },
  { id: 'dwarf', label: 'Grudge Hold' },
  { id: 'tomb', label: 'Patient Dynasty' },
  { id: 'drowned', label: 'Black Court' },
  { id: 'grove', label: 'Walking Wood' },
  { group: 'Not marching yet' },
  { id: 'rat', label: 'Undercity' },
  { id: 'sunless', label: 'Sunless' },
  { id: 'noon', label: 'Long Noon' },
  { id: 'pit', label: 'Brimstone Host' },
  { id: 'lantern', label: 'Thousand Lanterns' },
];

/** 'HP 54 · DMG 9' as separate figures. */
const figures = (line) => line.split(' · ').map((x) => `<span>${x}</span>`).join('');

function renderCodexTab(tabId) {
  activeCodexTab = tabId;
  for (const b of codexTabs.children) b.classList.toggle('active', b.dataset.tab === tabId);
  codexBody.innerHTML = '';
  codexBody.scrollTop = 0;
  const h = document.createElement('h3');
  h.textContent = CODEX_TABS.find((t) => t.id === tabId).label;
  codexBody.appendChild(h);

  if (tabId === 'garrison') {
    // the race you play first, then the others
    const mine = (game && game.defenderRace) || selectedRace;
    for (const race of Object.values(GARRISONS).sort((a, b) => (b.id === mine) - (a.id === mine))) {
    const h4 = document.createElement('h4');
    h4.className = 'codex-race';
    h4.textContent = race.name;
    codexBody.appendChild(h4);
    if (race.castle) { const p = document.createElement('p'); p.className = 'codex-castle'; p.textContent = `Their castle. ${race.castle.says}`; codexBody.appendChild(p); }
    const grid = document.createElement('div');
    grid.className = 'codex-grid';
    for (const type of race.order) {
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
      stats.innerHTML = figures(c.fly?.roosts ? `HP ${c.hp} · Kills with one blow · Sleeps ${c.fly.sleep}s` : `HP ${c.hp} · DMG ${c.dmg} · RNG ${c.ranged ? `${c.range}px` : 'Melee'} · ${c.atkDur.toFixed(2)}s`);
      const desc = document.createElement('div');
      desc.className = 'codex-desc';
      desc.textContent = c.blurb;
      info.append(title, stats, desc);
      card.append(makePortraitEl(type), info);
      grid.appendChild(card);
    }
    codexBody.appendChild(grid);
    }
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
      stats.innerHTML = figures(`HP ${c.hp} · DMG ${c.dmg} · SPD ${c.speed} · ${c.chip ? `Wall Chip ${c.chip}` : `RNG ${c.range}px`}`);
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
        stats: `Carried by 2 raiders · ${upEvery(SIEGE)} · Shatters to Halberdiers (2.2x)`,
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
      stats.innerHTML = figures(s.stats);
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
      const bits = c.fly?.pass ? ['Kills whoever is on foot', `SPD ${c.fly.speed}`] : [`HP ${c.hp}`, `DMG ${c.dmg}`, `SPD ${c.speed}`];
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
      title.innerHTML = `<span>${c.name}</span><span class="codex-badge">${c.fly?.pass ? 'Nothing hurts him' : `${c.bounty}g bounty`}</span>`;
      const stats = document.createElement('div');
      stats.className = 'codex-stats';
      stats.innerHTML = figures(fmtStats(c));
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
        stats: `2 skeleton carriers · ${upEvery(UNDEAD_SIEGE)}`,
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
        stats: `3 Night Goblin carriers · ${upEvery(ORK_SIEGE)}`,
        desc: 'Planks and big bones, with two tusks that bite over the parapet. Flimsier than human ladders, but goblins scurry up them faster than anybody.',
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
      stats.innerHTML = figures(e.stats);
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
    if (t.group) {
      const g = document.createElement('div');
      g.className = 'side-group';
      g.textContent = t.group;
      codexTabs.appendChild(g);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'side-tab codex-tab';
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

const ENGINES_OF = {
  human: ['Assault Ladder', 'Battering Ram', 'Siege Tower'],
  ork: ['Gobbo Ladder', 'Boar-Head Ram', 'Jaw Tower'],
  undead: ['Bone Ladder', 'Ossuary Ram', 'Charnel Spire'],
  lily: ARMIES.lily.engines.map((e) => e.name),
  dwarf: ARMIES.dwarf.engines.map((e) => e.name),
  tomb: ARMIES.tomb.engines.map((e) => e.name),
  drowned: ARMIES.drowned.engines.map((e) => e.name),
  grove: ARMIES.grove.engines.map((e) => e.name),
};

// a few notes of whoever is picked
const sideTune = (id) => ({ side: id });
const lordTune = (id) => ({ lord: id, army: getDirector(id).faction });

function buildWarRoom() {
  const armies = {};
  for (const [id, names] of Object.entries(ENGINES_OF)) armies[id] = { ladder: names[0], ram: names[1], tower: names[2], cannon: names[0] };
  armies.dwarf = { cannon: ENGINES_OF.dwarf[0], ladder: ENGINES_OF.dwarf[1], tower: ENGINES_OF.dwarf[2], ram: ENGINES_OF.dwarf[3] };
  armies.tomb = { hourglass: ENGINES_OF.tomb[0], ramp: ENGINES_OF.tomb[1], ladder: ENGINES_OF.tomb[2], tower: ENGINES_OF.tomb[3], ram: ENGINES_OF.tomb[4] };
  armies.drowned = { anchor: ENGINES_OF.drowned[0], ladder: ENGINES_OF.drowned[1], tower: ENGINES_OF.drowned[2], ram: ENGINES_OF.drowned[3] };
  armies.grove = { wood: ENGINES_OF.grove[0], root: ENGINES_OF.grove[1], ladder: ENGINES_OF.grove[2], tower: ENGINES_OF.grove[3], ram: ENGINES_OF.grove[4] };
  armies.lily = { ladder: ENGINES_OF.lily[0], tower: ENGINES_OF.lily[1], ram: ENGINES_OF.lily[2] };
  const picked = (select) => (id) => { select(id); audio.unlock(); audio.uiClick(); };
  const heard = (select, who) => (id) => { picked(select)(id); audio.motif(who(id)); };
  initWarRoom({ castles: CASTLE_LIST, difficulties: DIFFICULTIES, directors: DIRECTORS, garrisons: Object.values(GARRISONS), thumbs, armies },
    { garrison: heard(selectRace, sideTune), castle: picked(selectCastle), diff: picked(selectDiff), director: heard(selectDirector, lordTune) });
}

function keepChoice(key, id) {
  document.getElementById('planLine').innerHTML = `<b>${CASTLE_LIST.find((c) => c.id === selectedCastle).name}</b>, held by the <b>${GARRISONS[selectedRace].name}</b> against <b>${getDirector(selectedDirector).name}</b>, ${getDifficulty(selectedDiff).name}`;
  try { localStorage.setItem(key, id); } catch (e) { /* private mode */ }
}

function selectCastle(id) {
  selectedCastle = id;
  audio.setPlace(CASTLE_LIST.find((c) => c.id === id)?.biome);
  showCastle(id);
  keepChoice(LS_CASTLE, id);
}

function selectDiff(id) {
  selectedDiff = id;
  showDiff(id);
  keepChoice(LS_DIFF, id);
}

function selectDirector(id) {
  selectedDirector = id;
  showDirector(id);
  keepChoice(LS_DIRECTOR, id);
}

function selectRace(id) {
  selectedRace = id;
  audio.setSide(id);
  showGarrison(id);
  buildLegend(pauseLegend);
  renderCodexTab(activeCodexTab);
  keepChoice(LS_RACE, id);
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
const RULES_V = 3; // of the saved battle rules
function cleanRules(raw) {
  const r = { ...BATTLE_RULES };
  if (raw && typeof raw === 'object') {
    if (typeof raw.morale === 'boolean') r.morale = raw.morale;
    if (typeof raw.holdOpenings === 'boolean') r.holdOpenings = raw.holdOpenings;
    if (RANGED_CUTS.includes(raw.rangedCut)) r.rangedCut = raw.rangedCut;
    if (Number.isFinite(raw.bountyMul)) r.bountyMul = Math.round(Math.min(1, Math.max(0.5, raw.bountyMul)) * 20) / 20;
    // (saved before v3: the old default of 4 px, which nobody chose)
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

function setMobileOptUi(key, value) {
  mobileOpts[key] = value;
  for (const b of document.querySelectorAll('.pace-btn[data-mob-opt]')) {
    if (b.dataset.mobOpt !== key) continue;
    b.classList.toggle('selected', JSON.parse(b.dataset.val) === value);
  }
  try { localStorage.setItem(LS_MOB_OPTS, JSON.stringify(mobileOpts)); } catch (e) { /* private mode */ }
  if (key === 'dockLayout') {
    resize();
    if (game) applySmartMobileCamera(true);
    hudDirty = true;
    needDraw = true;
  } else if (key === 'showFps') {
    hudDirty = true;
  }
}

function buildMobileOpts() {
  for (const b of document.querySelectorAll('.pace-btn[data-mob-opt]')) {
    b.addEventListener('click', () => {
      b.blur();
      setMobileOptUi(b.dataset.mobOpt, JSON.parse(b.dataset.val));
      audio.unlock();
      audio.uiClick();
    });
  }
  for (const k of Object.keys(mobileOpts)) setMobileOptUi(k, mobileOpts[k]);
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
  if (muted) muted.textContent = s.muted ? 'Muted: press M for sound' : 'Kept for your next sieges.';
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
  el.textContent = 'Sound moment marked';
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
  audio.motif(lordTune(selectedDirector));
  audio.uiClick();
}

// ---------------------------------------------------------------- screens
function show(el, on) {
  el.classList.toggle('hidden', !on);
}

function setGameSpeed(spd) {
  if (!SPEEDS.includes(spd)) return;
  surgeSlowActive = false; // manual player speed change always takes precedence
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
    defenderRace: selectedRace,
    worldPace: selectedWorldPace,
    rules: { ...battleRules },
    seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0,
  };
  game = createGame(opts);
  game.mobile = isMobile;
  game.fx.maxParticles = isMobile ? 180 : 420;
  game.fx.density = isMobile ? 0.7 : 1;
  surgeSlowActive = false;
  surgeSlowPhase = '';
  surgeSlowT = 0;
  surgeWarnRef = null;
  moveBits = 0;
  showRangesToggle = false;
  if (mobile) { mobile.clearAll(); mobile.acquireWakeLock(); mobile.tryLandscapeFullscreen(); }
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
  resize();
  applySmartMobileCamera(true);
  updateHud(game, { speed: gameSpeed, paused: false, hoverUnitType: null, showRanges: false });
  acc = 0;
}

function showPage(id) {
  for (const b of pauseTabs.children) b.classList.toggle('active', b.dataset.page === id);
  for (const p of pauseScreen.querySelectorAll('.page')) p.classList.toggle('hidden', p.dataset.page !== id);
}

function buildPauseTabs() {
  for (const b of pauseTabs.children) b.addEventListener('click', () => { b.blur(); showPage(b.dataset.page); audio.uiClick(); });
}

// from the start screen: the same pages, without a siege to go back to
function openSettings(on) {
  settingsOpen = on;
  pauseScreen.classList.toggle('no-siege', on);
  document.getElementById('pauseTitle').textContent = on ? 'Settings' : 'Paused';
  btnResume.innerHTML = on ? 'Done <kbd>Esc</kbd>' : 'Resume <kbd>P</kbd>';
  if (on) showPage('rules');
  show(pauseScreen, on);
  audio.uiClick();
}

/** The pause menu's first page: how the siege stands and what is known of who leads it. */
function describeSiege(g) {
  const w = g.directorMeta || getDirector(g.directorId);
  const next = g.director.surges.find((s) => !s.launched);
  const left = Math.max(0, (next ? next.at : FINAL_WAVE_SECONDS) - g.time);
  const h = document.createElement('h3');
  h.textContent = `${g.castleName}, ${getDifficulty(g.difficultyId).name}`;
  const grid = document.createElement('div');
  grid.className = 'stats-grid';
  grid.append(
    statCell(fmtClock(realSeconds(g.time)), 'time held'),
    statCell(left > 0 ? fmtClock(realSeconds(left)) : 'now', next ? `until ${next.name}` : left > 0 ? 'until the final wave' : 'final wave'),
    statCell(`${g.stats.slain}`, 'enemies slain'),
    statCell(`${g.stats.mended || g.stats.defendersLost || 0}`, g.stats.mended ? 'mended in the tomb' : 'defenders lost'),
  );
  const title = document.createElement('h3');
  title.className = 'warlord-title';
  title.append(makePortraitEl(WARLORD_FACE[w.id] || 'invader_knight', 44), `How ${w.name} fights`);
  const ul = document.createElement('ul');
  ul.className = 'dossier-lore';
  for (const l of w.lore || [w.desc]) { const li = document.createElement('li'); li.textContent = l; ul.appendChild(li); }
  pauseSiege.replaceChildren(h, grid, title, ul);
}

function togglePause(force) {
  if (!game) return;
  const wantPaused = force !== undefined ? force : screen === 'playing';
  if (wantPaused && screen === 'playing') {
    screen = 'paused';
    hudDirty = true;
    if (mobile) { mobile.clearAll(); mobile.releaseWakeLock(); }
    syncMobileMode();
    matchLog.mark(game, 'pause');
    showMatchId();
    describeSiege(game);
    showPage('siege');
    show(pauseScreen, true);
    audio.uiClick();
  } else if (!wantPaused && screen === 'paused') {
    screen = 'playing';
    hudDirty = true;
    if (mobile) { mobile.acquireWakeLock(); mobile.tryLandscapeFullscreen(); }
    syncMobileMode();
    show(pauseScreen, false);
    resize();
    acc = 0;
    audio.uiClick();
  }
}

// local play only: the recorded match's id, to hand over a moment for investigation
function showMatchId() {
  const id = matchLog.id;
  for (const row of matchIdRows) {
    show(row, !!id);
    if (id) { row.querySelector('code').textContent = id; row.querySelector('button').textContent = 'Copy'; }
  }
}

function toTitle() {
  matchLog.end(game, 'quit');
  closeCodex(true);
  screen = 'title';
  game = null;
  showRangesToggle = false;
  if (mobile) { mobile.clearAll(); mobile.resetCamera(); mobile.releaseWakeLock(); }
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
  if (mobile) { mobile.clearAll(); mobile.resetCamera(); mobile.releaseWakeLock(); }
  screen = 'ended';
  syncMobileMode();
  const g = game;
  showMatchId();
  matchLog.end(g, result);
  const win = result === 'victory';
  endTitle.textContent = win ? 'The keep holds' : 'The keep has fallen';
  endTitle.classList.toggle('defeat', !win);
  const warlord = g.directorMeta ? ` against ${g.directorMeta.name}` : '';
  endSub.textContent = win
    ? `${g.castleName} endures${warlord}: every invader beaten in ${fmtClock(realSeconds(g.time))}.`
    : `${g.castleName} burns after ${fmtClock(realSeconds(g.time))}${warlord}. The invaders sack the courtyard.`;

  if (endMeta) {
    endMeta.innerHTML = '';
    const diffName = getDifficulty(g.difficultyId).name;
    const chips = [
      ['Warlord', g.directorMeta ? `${g.directorMeta.name} (${g.directorMeta.tag})` : g.directorId],
      ['Fortress', `${g.castleName}, ${garrisonOf(g).name}`],
      ['Difficulty', diffName],
      ['Surges faced', `${g.director.launchedCount}/4`],
    ];
    for (const [k, v] of chips) {
      const chip = document.createElement('span');
      chip.className = 'end-chip';
      chip.innerHTML = `${k} <b>${v}</b>`;
      endMeta.appendChild(chip);
    }
  }

  endStats.replaceChildren(
    statCell(fmtClock(realSeconds(g.time)), 'time held'),
    statCell(`${Math.round((g.keepHp / g.keepMaxHp) * 100)}%`, 'of the keep standing'),
    statCell(`${g.stats.breaches} / ${g.stats.repairs}`, 'breaches / repairs'),
    statCell(`${g.stats.engines}`, 'engines destroyed'),
    statCell(`${g.stats.stationed}`, 'defenders posted', g.stats.mended ? `${g.stats.mended} mended` : `${g.stats.defendersLost || 0} lost`),
    statCell(fmtGold(g.stats.damageDealt), 'damage dealt'),
    statCell(fmtGold(g.stats.goldEarned), 'gold earned'),
  );

  // what one man of each kind brought in, against his price (kills and engines; the aura's extra left out)
  const perMan = (k) => (g.stats.goldBy[k] || 0) / g.stats.served[k];
  endGold.replaceChildren(...Object.keys(g.stats.served).sort((a, b) => perMan(b) / DEFENDERS[b].cost - perMan(a) / DEFENDERS[a].cost).map((k) => {
    const cost = DEFENDERS[k].cost, times = perMan(k) / cost;
    const d = document.createElement('div');
    d.className = 'troop';
    const n = document.createElement('b');
    n.textContent = `${Math.round(perMan(k))}g`;
    const price = document.createElement('span'), worth = document.createElement('span');
    price.textContent = `each, for ${cost}g`;
    worth.textContent = `×${times.toFixed(1)}`;
    worth.className = times >= 1 ? 'good' : 'bad';
    const l = document.createElement('span');
    l.textContent = `${g.stats.served[k]} × ${DEFENDERS[k].name}`;
    d.append(makePortraitEl(k, 44), n, price, worth, l);
    return d;
  }));

  // who fell, and how many of each
  const bt = g.stats.slainByType || {};
  endSlainTitle.textContent = `${g.stats.slain} ${{ ork: 'greenskins slain', undead: 'dead laid to rest', tomb: 'dead laid to rest' }[g.faction] || 'invaders slain'}`;
  endSlain.replaceChildren(...Object.keys(bt).filter((k) => bt[k] && INVADERS[k]).sort((a, b) => bt[b] - bt[a]).map((k) => {
    const d = document.createElement('div');
    d.className = 'troop';
    const n = document.createElement('b');
    n.textContent = String(bt[k]);
    const l = document.createElement('span');
    l.textContent = INVADERS[k].name;
    d.append(makePortraitEl(k, 44), n, l);
    return d;
  }));
  show(endScreen, true);
}

// ---------------------------------------------------------------- input
const keys = new Set();
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const DIGIT_MAP = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [[`Digit${n}`, n - 1], [`Numpad${n}`, n - 1]])),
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

  if (settingsOpen) {
    if (code === 'Escape' || code === 'KeyO' || code === 'Enter') openSettings(false);
    else if (code === 'KeyM') toggleMute();
    return;
  }

  if (screen === 'title') {
    if (code === 'ArrowUp' || code === 'KeyW') cycleCastle(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') cycleCastle(1);
    else if (code === 'ArrowLeft' || code === 'KeyA') cycleDiff(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') cycleDiff(1);
    else if (code === 'KeyO') openSettings(true);
    else if (code === 'KeyQ') cycleDirector(-1);
    else if (code === 'KeyE') cycleDirector(1);
    else if (code === 'KeyG') { const ids = Object.keys(GARRISONS); selectRace(ids[(ids.indexOf(selectedRace) + 1) % ids.length]); audio.uiClick(); audio.motif(sideTune(selectedRace)); }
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
  const recruit = slot !== undefined && garrisonOf(game).order[slot];
  if (recruit) {
    station(recruit);
    hudDirty = true;
  }
}

// every player action that changes the match goes through here or syncInput, recorded for its replay
function station(type) {
  matchLog.act('station', { type });
  return tryStation(game, type);
}

let moveBits = 0; // the commander's movement keys, as last recorded
function syncInput() {
  if (!game) return;
  const i = game.input;
  i.up = keys.has('KeyW') || keys.has('ArrowUp');
  i.down = keys.has('KeyS') || keys.has('ArrowDown');
  i.left = keys.has('KeyA') || keys.has('ArrowLeft');
  i.right = keys.has('KeyD') || keys.has('ArrowRight');
  i.ax = mobile && mobile.stick.active ? mobile.stick.ax : 0;
  i.ay = mobile && mobile.stick.active ? mobile.stick.ay : 0;
  const bits = (i.up ? 1 : 0) | (i.down ? 2 : 0) | (i.left ? 4 : 0) | (i.right ? 8 : 0);
  if (bits !== moveBits) { moveBits = bits; matchLog.act('move', { v: bits }); }
  game.muted = audio.isMuted();
}

// buttons
btnStart.addEventListener('click', () => { btnStart.blur(); startMatch(); });
if (btnCodex) btnCodex.addEventListener('click', () => { btnCodex.blur(); openCodex(); });
if (btnCodexPause) btnCodexPause.addEventListener('click', () => { btnCodexPause.blur(); openCodex(); });
if (btnCloseCodex) btnCloseCodex.addEventListener('click', () => { btnCloseCodex.blur(); closeCodex(); });
btnResume.addEventListener('click', () => { btnResume.blur(); if (settingsOpen) openSettings(false); else togglePause(false); });
btnSettings.addEventListener('click', () => { btnSettings.blur(); openSettings(true); });
for (const row of matchIdRows) {
  const btn = row.querySelector('button'), text = row.querySelector('code');
  btn.addEventListener('click', () => {
    btn.blur();
    const done = () => { btn.textContent = 'Copied'; };
    const byHand = () => { const r = document.createRange(); r.selectNodeContents(text); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); if (document.execCommand('copy')) done(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text.textContent).then(done, byHand);
    else byHand();
  });
}
btnRestartPause.addEventListener('click', () => { btnRestartPause.blur(); startMatch(); });
btnMenuPause.addEventListener('click', () => { btnMenuPause.blur(); toTitle(); });
btnRematch.addEventListener('click', () => { btnRematch.blur(); startMatch(); });
btnMenuEnd.addEventListener('click', () => { btnMenuEnd.blur(); toTitle(); });

// ---------------------------------------------------------------- loop
let last = performance.now();
let acc = 0;
let fpsTimer = 0;
let fpsFrames = 0;   // screen refreshes kept up with (what the adaptive resolution judges by)
let busyMs = 0;      // ms the game's own code took in them
let drawnFrames = 0; // pictures drawn among them
const resScale = createResScale();

let lastHudSync = 0;
let hudDirty = true;
let hudBehind = true; // a picture was drawn since the HUD was last brought up to date
let lastHudGold = -1;
let lastHudPhase = '';

function uiStateObj() {
  return {
    speed: gameSpeed,
    paused: screen === 'paused',
    hoverUnitType,
    showRanges: showRangesToggle || keys.has('ShiftLeft') || keys.has('ShiftRight'),
    showFps: !!mobileOpts.showFps,
    dragPreview: mobile ? mobile.dragPreview : null,
    ripples: mobile ? mobile.ripples : null,
  };
}

// What the last picture showed. The battle moves in fixed steps, and a screen usually refreshes
// more often than that (240 Hz against 60 steps a second at 1x): a refresh with nothing new to
// show keeps the picture it has. Every refresh that does have something new is drawn.
const drawn = { game: null, time: -1, screen: '', hover: null, ranges: false, castle: '', drag: '', stick: '', zoom: 1 };

function pictureChanged(ui) {
  const time = game ? game.time : -1;
  const hasRipples = !!(ui.ripples && ui.ripples.length);
  const dragKey = ui.dragPreview ? `${ui.dragPreview.type}:${ui.dragPreview.cancel ? 'X' : `${Math.round(ui.dragPreview.x)},${Math.round(ui.dragPreview.y)}`}` : '';
  const stickKey = mobile && mobile.stick.active ? `${Math.round(mobile.stick.x)},${Math.round(mobile.stick.y)}` : '';
  const zoomKey = mobile ? `${mobile.cam.zoom.toFixed(2)}:${Math.round(mobile.cam.panX)},${Math.round(mobile.cam.panY)}` : '1';
  if (!needDraw && !hasRipples && drawn.game === game && drawn.time === time && drawn.screen === screen
    && drawn.hover === ui.hoverUnitType && drawn.ranges === ui.showRanges && drawn.castle === selectedCastle
    && drawn.drag === dragKey && drawn.stick === stickKey && drawn.zoom === zoomKey) return false;
  needDraw = false;
  drawn.game = game;
  drawn.time = time;
  drawn.screen = screen;
  drawn.hover = ui.hoverUnitType;
  drawn.ranges = ui.showRanges;
  drawn.castle = selectedCastle;
  drawn.drag = dragKey;
  drawn.stick = stickKey;
  drawn.zoom = zoomKey;
  return true;
}

// Any key or click may change what is shown (recruits, views, menus, the debug overlay), and the
// browser may lose the canvas: draw once more.
const redraw = () => { needDraw = true; };
for (const ev of ['keydown', 'keyup', 'pointerdown', 'click', 'input', 'change', 'focus']) window.addEventListener(ev, redraw, true);
document.addEventListener('visibilitychange', redraw);
cv.addEventListener('contextrestored', redraw);

function drawFloatingThumbstick() {
  if (!mobile || !mobile.stick.active) return;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const sx = (mobile.stick.sx - r.left) * (cv.width / r.width);
  const sy = (mobile.stick.sy - r.top) * (cv.height / r.height);
  const kx = (mobile.stick.x - r.left) * (cv.width / r.width);
  const ky = (mobile.stick.y - r.top) * (cv.height / r.height);
  const pxScale = cv.width / r.width;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(14, 18, 24, 0.30)';
  ctx.strokeStyle = 'rgba(238, 189, 87, 0.65)';
  ctx.lineWidth = 2 * pxScale;
  ctx.beginPath();
  ctx.arc(sx, sy, 32 * pxScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(238, 189, 87, 0.78)';
  ctx.strokeStyle = 'rgba(20, 24, 29, 0.85)';
  ctx.lineWidth = 1.5 * pxScale;
  ctx.beginPath();
  ctx.arc(kx, ky, 14 * pxScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawZoomOverlays(ui) {
  if (!mobile || !game) return;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const pxScale = cv.width / r.width;

  // 1. Subtle "Release to cancel" pill when dragging a recruit card back off the battlefield
  if (ui && ui.dragPreview && ui.dragPreview.cancel) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const lbl = 'Release to cancel';
    ctx.font = `700 ${Math.round(13 * pxScale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(lbl).width + 24 * pxScale;
    const h = 28 * pxScale;
    const cx = cv.width * 0.5, cy = cv.height - 26 * pxScale;
    ctx.fillStyle = 'rgba(18, 23, 30, 0.92)';
    ctx.strokeStyle = '#ef5239';
    ctx.lineWidth = 1.6 * pxScale;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 14 * pxScale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd5cc';
    ctx.fillText(lbl, cx, cy);
    ctx.restore();
  }

  // 2. Viewport-clamped off-screen threat pips when zoomed past default castle framing (tappable to pan straight there)
  const cam = mobile.cam;
  if (cam.zoom <= Math.max(1.04, (cam.baseZoom || 1) + 0.06)) { mobile.setThreatPips([]); return; }
  const b = getCameraBounds(cam, cv.width / Math.max(1, cv.height));
  const x0 = b.x0, x1 = b.x1, y0 = b.y0, y1 = b.y1;
  const halfW = b.visW * 0.5, halfH = b.visH * 0.5;

  const targets = [];
  for (const id of game.breached) {
    const seg = game.segmentById.get(id);
    if (!seg) continue;
    const wx = seg.x + seg.w * 0.5, wy = seg.y + seg.h * 0.5;
    if (wx < x0 || wx > x1 || wy < y0 || wy > y1) targets.push({ wx, wy, tag: 'BREACH' });
  }
  if (game.surgeWarn && game.surgeWarn.sides) {
    const SIDE_PT = { N: [640, 40], S: [640, 680], W: [40, 360], E: [1240, 360] };
    for (const s of game.surgeWarn.sides) {
      const pt = SIDE_PT[s];
      if (!pt) continue;
      if (pt[0] < x0 || pt[0] > x1 || pt[1] < y0 || pt[1] > y1) targets.push({ wx: pt[0], wy: pt[1], tag: 'SURGE' });
    }
  }
  const pips = [];
  if (targets.length) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const pad = 22 * pxScale;
    const pulse = 0.78 + 0.22 * Math.sin(performance.now() * 0.009);
    for (const t of targets) {
      const dx = t.wx - cam.panX, dy = t.wy - cam.panY;
      const ang = Math.atan2(dy, dx);
      const sxFrac = 0.5 + (dx / (halfW * 2));
      const syFrac = 0.5 + (dy / (halfH * 2));
      const cx = Math.max(pad, Math.min(cv.width - pad, sxFrac * cv.width));
      const cy = Math.max(pad, Math.min(cv.height - pad, syFrac * cv.height));
      pips.push({ sx: r.left + (cx / cv.width) * r.width, sy: r.top + (cy / cv.height) * r.height, wx: t.wx, wy: t.wy });

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(180, 34, 20, 0.92)';
      ctx.strokeStyle = '#ffd9c8';
      ctx.lineWidth = 1.8 * pxScale;
      ctx.beginPath();
      ctx.arc(0, 0, 14 * pxScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(ang);
      ctx.fillStyle = '#fff5ee';
      ctx.beginPath();
      ctx.moveTo(7 * pxScale, 0);
      ctx.lineTo(-4 * pxScale, -5.5 * pxScale);
      ctx.lineTo(-1.5 * pxScale, 0);
      ctx.lineTo(-4 * pxScale, 5.5 * pxScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  mobile.setThreatPips(pips);
}

function drawPicture(ui) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height); // (a clear, not a fill: filling the whole canvas costs the graphics card half a picture more)

  if (game && screen !== 'title') {
    const cam = mobile ? mobile.cam : null;
    const va = cv.width / Math.max(1, cv.height);
    const b = cam && isMobile ? getCameraBounds(cam, va) : null;
    if (b && (cam.zoom > 1.01 || Math.abs(va - WORLD_W / WORLD_H) > 0.01)) {
      const sc = cv.width / b.visW;
      ctx.setTransform(sc, 0, 0, sc, cv.width * 0.5 - b.panX * sc, cv.height * 0.5 - b.panY * sc);
      ui = { ...ui, viewBounds: b };
    } else {
      ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
    }
    renderWorld(ctx, game, ui);
    if (screen === 'paused') {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(10, 8, 5, 0.45)';
      ctx.fillRect(0, 0, cv.width, cv.height);
    }
    drawZoomOverlays(ui);
    drawFloatingThumbstick();
  } else {
    ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
    renderTitleBackdrop(ctx, thumbs[selectedCastle] || thumbs.stonekeep);
  }
}

function render(ui, now = performance.now()) {
  if (pictureChanged(ui)) {
    drawPicture(ui);
    drawnFrames++;
    hudBehind = true;
  }
  if (!game || screen === 'title') return;
  // (the debug panel's and FPS counter's readings keep changing while the battle stands still)
  if (hudDirty || ((hudBehind || game.debug || mobileOpts.showFps) && now - lastHudSync >= 66) || game.gold !== lastHudGold || game.phase !== lastHudPhase) {
    updateHud(game, ui);
    lastHudSync = now;
    lastHudGold = game.gold;
    lastHudPhase = game.phase;
    hudDirty = false;
    hudBehind = false;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const began = performance.now();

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
      game.drawnFps = Math.round(drawnFrames / fpsTimer);
      // only a match actually running says anything about how fast this machine draws it
      if (screen !== 'playing' || game.phase !== 'playing' || gameSpeed <= 0 || document.hidden) resScale.hold();
      else if (resScale.sample(fps, fpsTimer, gameSpeed, busyMs / 1000 / fpsTimer)) resize();
      game.resPct = Math.round(resScale.scale * 100);
      game.resMaxPct = Math.round(RES_LEVELS[resScale.limitAt(gameSpeed)] * 100);
    }
    fpsTimer = 0;
    fpsFrames = 0;
    drawnFrames = 0;
    busyMs = 0;
  }
  if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;

  if (screen === 'playing' && game) {
    // Optional touch Surge Slow-Mo ("Adaptive Tactical Beat"):
    // At 1x -> 0.5x for 1.8s; at 2x/3x/5x -> 1x for 1.8s; war-horn haptic double-pulse;
    // then smoothly ramps back to preSurgeSpeed over 0.4s.
    let simSpeed = gameSpeed;
    if (isMobile && mobileOpts.surgeSlow) {
      if (game.surgeWarn && game.surgeWarn !== surgeWarnRef) {
        surgeWarnRef = game.surgeWarn;
        if (navigator.vibrate) try { navigator.vibrate([18, 55, 28]); } catch (e) { /* unsupported */ }
        if (!surgeSlowActive && gameSpeed >= 1) {
          preSurgeSpeed = gameSpeed;
          surgeSlowTarget = gameSpeed > 1 ? 1 : 0.5;
          gameSpeed = surgeSlowTarget;
          simSpeed = surgeSlowTarget;
          surgeSlowActive = true;
          surgeSlowPhase = 'hold';
          surgeSlowT = 1.8;
          hudDirty = true;
        }
      } else if (!game.surgeWarn) {
        surgeWarnRef = null;
      }
      if (surgeSlowActive) {
        surgeSlowT -= dt;
        if (surgeSlowPhase === 'hold') {
          simSpeed = surgeSlowTarget;
          if (surgeSlowT <= 0 || !game.surgeWarn) {
            surgeSlowPhase = 'ramp';
            surgeSlowT = 0.4;
            gameSpeed = preSurgeSpeed;
            hudDirty = true;
          }
        } else if (surgeSlowPhase === 'ramp') {
          if (surgeSlowT <= 0) {
            surgeSlowActive = false;
            surgeSlowPhase = '';
            simSpeed = preSurgeSpeed;
          } else {
            const p = 1 - Math.max(0, surgeSlowT / 0.4);
            const ease = p * p * (3 - 2 * p);
            simSpeed = surgeSlowTarget + (preSurgeSpeed - surgeSlowTarget) * ease;
          }
        }
      }
    }
    syncInput();
    acc += dt * simSpeed;
    const maxSteps = Math.max(3, Math.ceil(2.5 * simSpeed));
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
  busyMs += performance.now() - began;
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
    get game() { needDraw = true; return game; }, // (a test may change it by hand)
    get screen() { return screen; },
    // (recorded like player actions, so a match they touched still replays)
    setGold: (n) => { if (game) { needDraw = true; matchLog.act('dev', { fn: 'setGold', args: [n] }); game.gold = n; } },
    damageSegment: (id, amt) => { if (game) { needDraw = true; matchLog.act('dev', { fn: 'damageSegment', args: [id, amt] }); devDamageSegment(game, id, amt); } },
    skip: (sec) => {
      if (!game) return;
      matchLog.act('dev', { fn: 'skip', args: [sec] });
      game.time += sec;
      game.director.elapsed += sec;
    },
    spawnSiege: (kind, roadId) => { if (!game) return null; needDraw = true; matchLog.act('dev', { fn: 'spawnSiege', args: [kind, roadId] }); return spawnSiege(game, kind, roadId); },
    killSiege: (id) => { if (game) { needDraw = true; matchLog.act('dev', { fn: 'killSiege', args: [id] }); devDestroySiege(game, id); } },
    start: (castleId, diffId, directorId, race) => {
      if (race) selectRace(race);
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
    const r = localStorage.getItem(LS_RACE);
    if (r && GARRISONS[r]) selectedRace = r;
    if (wp !== null) selectedWorldPace = snapWorldPace(wp);
    const br = localStorage.getItem(LS_RULES);
    if (br) battleRules = cleanRules(JSON.parse(br));
    const mo = localStorage.getItem(LS_MOB_OPTS);
    if (mo) {
      const parsed = JSON.parse(mo);
      if (typeof parsed.surgeSlow === 'boolean') mobileOpts.surgeSlow = parsed.surgeSlow;
      if (['auto', 'right', 'bottom'].includes(parsed.dockLayout)) mobileOpts.dockLayout = parsed.dockLayout;
      if (typeof parsed.showFps === 'boolean') mobileOpts.showFps = parsed.showFps;
    }
  } catch (e) { /* private mode or bad JSON */ }

  mobile = createMobileController({
    cv,
    getGame: () => game,
    isPlaying: () => screen === 'playing' && !!game && game.phase === 'playing',
    onUnlockAudio: () => audio.unlock(),
    onTapTarget: (t) => { if (game) { setCommanderTarget(game, t.x, t.y, t.layer); needDraw = true; } },
    onStation: (type) => {
      if (game && screen === 'playing') {
        const ok = station(type);
        hudDirty = true;
        needDraw = true;
        return ok;
      }
      return false;
    },
    onDragPost: (type, target) => {
      if (game && screen === 'playing') {
        const ok = setCommanderTarget(game, target.x, target.y, target.layer, { type });
        hudDirty = true;
        needDraw = true;
        return ok;
      }
      return false;
    },
    onInspect: (type) => { hoverUnitType = type; hudDirty = true; needDraw = true; },
    onRedraw: () => { needDraw = true; },
    onZoomChange: (zoomed) => { if (btnZoomReset) show(btnZoomReset, !!zoomed); },
  });

  if (btnZoomReset) {
    btnZoomReset.addEventListener('click', () => { btnZoomReset.blur(); mobile.resetCamera(); audio.uiClick(); });
  }
  if (btnPlayPortrait) {
    btnPlayPortrait.addEventListener('click', () => {
      btnPlayPortrait.blur();
      portraitAllowed = true;
      syncMobileMode();
      resize();
      audio.unlock();
      audio.uiClick();
    });
  }
  const wrTabs = document.getElementById('wrMobTabs');
  const warRoomPanel = document.querySelector('.war-room');
  if (wrTabs && warRoomPanel) {
    for (const tab of wrTabs.querySelectorAll('.wr-mob-tab')) {
      tab.addEventListener('click', () => {
        tab.blur();
        const id = tab.dataset.mobTab;
        warRoomPanel.dataset.mobTab = id;
        for (const t of wrTabs.querySelectorAll('.wr-mob-tab')) t.classList.toggle('active', t === tab);
        audio.unlock();
        audio.uiClick();
      });
    }
  }

  initHud({
    onStation: (type) => { if (game && screen === 'playing') { station(type); hudDirty = true; } },
    onSetSpeed: (spd) => setGameSpeed(spd),
    onToggleMute: () => toggleMute(),
    onTogglePause: () => togglePause(),
    onOpenCodex: () => openCodex(),
    onHoverUnit: (type) => { hoverUnitType = type; hudDirty = true; },
    onToggleRanges: () => { showRangesToggle = !showRangesToggle; hudDirty = true; needDraw = true; audio.uiClick(); },
    onJumpBreach: () => {
      if (!game || screen !== 'playing' || !game.breached.size) return;
      const c = game.commander;
      let best = null, bd = Infinity;
      for (const id of game.breached) {
        const seg = game.segmentById.get(id);
        if (!seg) continue;
        const pt = seg.entryPoint || { x: seg.x + seg.w * 0.5, y: seg.y + seg.h * 0.5 };
        const d = Math.hypot(pt.x - c.x, pt.y - c.y);
        if (d < bd) { bd = d; best = pt; }
      }
      if (best) {
        setCommanderTarget(game, best.x, best.y, 0);
        mobile.addRipple(best.x, best.y, '#ff6a4a');
        mobile.panTo(best.x, best.y);
        needDraw = true;
        audio.uiClick();
      }
    },
    onBindCard: (btn, type) => mobile.bindRecruitCard(btn, type),
    onBindMiniPlan: (planEl) => mobile.bindMiniPlan(planEl),
    shouldIgnoreCardClick: () => mobile.shouldIgnoreClick(),
  });
  buildWarRoom();
  buildPauseTabs();
  buildPaceToggle();
  buildRulesToggle();
  buildMobileOpts();
  buildSoundControls();
  buildLegend(pauseLegend);
  buildCodexModal();
  selectCastle(selectedCastle);
  selectDiff(selectedDiff);
  selectDirector(selectedDirector);
  selectRace(selectedRace);
  setWorldPace(selectedWorldPace);
  installDebugHook();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  resize();
  requestAnimationFrame(frame);
}

boot();
