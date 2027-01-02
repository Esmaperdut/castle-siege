// js/hud.js
// The battle HUD: four panels in the four corners, so that the middle of every side, where armies
// come in, stays clear. Top left the enemy, top right the castle, bottom left the recruits, bottom
// right the Commander and the game's speed. (Greyhorn Deep is attacked from the north only: there
// the top ones move to the bottom, see .north-only in the CSS.) What the panels are made of depends
// on the race the player defends with (js/hudThemes.js). DOM writes are dirty-checked against the last ones.

import { drawAnyPortrait, drawAnyUnit } from './artStyle.js';
import { wearBlue } from './woodcutArt.js';
import { isHost, onCard } from './garrisons.js';
import { freeSeat } from './sim/rings.js';
import { DEFENDERS, garrisonOf, FINAL_WAVE_SECONDS, MATCH_SECONDS, ROUT_THRESHOLD, MORALE, realSeconds, GAME_SPEEDS } from './config.js';
import { fmtClock, fmtGold, clamp } from './utils.js';
import { WORLD_W } from './castles.js';
import { plateSvg, foeSkin, WARLORD_FACE } from './hudThemes.js';
import { tombWait } from './sim/tomb.js';

const ROLE = {
  defender_shieldbearer: 'Holds the line',
  defender_longbowman: 'Fast arrows',
  defender_crossbowman: 'Pierces armour',
  defender_halberdier: 'Breaks engines',
  defender_mason: 'Repairs walls',
};
const SIDE_WORD = { N: 'north', S: 'south', W: 'west', E: 'east' };

// each panel's size in px of a 1280 px wide frame (the CSS sizes them alike, in em)
const PANELS = { foe: [322, 72], keep: [300, 72], muster: [470, 62], lord: [312, 62] };
const PANELS_HOST = { ...PANELS, muster: [474, 74] }; // (seven to nine to recruit: taller, narrower cards)

const icon = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
const ICONS = {
  coin: icon('M12 2a10 10 0 100 20 10 10 0 000-20zm0 3a7 7 0 110 14 7 7 0 010-14zm-1.2 3v8h2.400V8h-2.400z'),
  men: icon('M12 2a4.5 4.5 0 110 9 4.5 4.5 0 010-9zM4 21c0-5 3.5-8 8-8s8 3 8 8H4z'),
  pause: icon('M6 4h4v16H6zM14 4h4v16h-4z'),
  play: icon('M7 4l13 8-13 8z'),
  sound: icon('M3 9h4l6-5v16l-6-5H3zM16 8c1.5 1 2.3 2.4 2.3 4s-.8 3-2.3 4v-2.200c.5-.5.8-1.1.8-1.800s-.3-1.3-.8-1.800zM16 4c3.3 1.2 5.5 4.3 5.5 8s-2.2 6.8-5.5 8v-2.200c2.1-1 3.5-3.2 3.5-5.800S18.1 7.2 16 6.200z'),
  mute: icon('M3 9h4l6-5v16l-6-5H3zM15.5 9.900l1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.400L20.4 12l2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.100z'),
  book: icon('M4 3h6.500c.8 0 1.5.7 1.5 1.5 0-.8.7-1.5 1.5-1.500H20v16h-6.500c-.8 0-1.5.7-1.5 1.5 0-.8-.7-1.5-1.5-1.500H4zM6 5v12h4.900V5zm7.1 0v12H18V5z'),
  range: icon('M12 2a10 10 0 100 20 10 10 0 000-20zm0 2a8 8 0 110 16 8 8 0 010-16zm0 3a5 5 0 100 10 5 5 0 000-10zm0 2a3 3 0 110 6 3 3 0 010-6zm0 2a1 1 0 100 2 1 1 0 000-2z'),
};

let rootEl = null;
let refs = null;
let prev = {};
let shownGame = null; // the match the panels were last dressed for

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A unit's face on a square canvas (`size` px, drawn at twice that). */
export function paintPortraitCanvas(cv, type, size = 34) {
  cv.dataset.type = type;
  cv.dataset.size = String(size);
  const dpr = 2;
  cv.width = size * dpr;
  cv.height = size * dpr;
  const cx = cv.getContext('2d');
  cx.scale(dpr, dpr);
  drawAnyPortrait(cx, onCard(type), size / 2, size / 2, size);
  if (isHost(type)) wearBlue(cx, cv, type);
}

/**
 * A whole soldier standing on the lower edge of a w x h canvas: every kind is made as tall as the
 * canvas allows and set over its middle, so that a row of different ones lines up. What sticks out
 * thinly (a spear, a banner pole) doesn't count for his height and may be cut.
 */
const _figCache = new Map();
export function paintFigureCanvas(cv, type, w, h) {
  const k = 2, R = 150;
  let cached = _figCache.get(type);
  if (!cached) {
    const big = document.createElement('canvas');
    big.width = big.height = R * 2;
    const bx = big.getContext('2d', { willReadFrequently: true });
    drawAnyUnit(bx, onCard(type), R, R * 1.72, { state: 'idle', phase: 0, facing: 1, time: 0.6, scale: 1.7, seed: 3 });
    const p = bx.getImageData(0, 0, R * 2, R * 2).data, rows = [], solid = (x, y) => p[(y * R * 2 + x) * 4 + 3] > 200;
    for (let y = 0; y < R * 2; y++) { let n = 0; for (let x = 0; x < R * 2; x++) if (solid(x, y)) n++; rows.push(n); }
    const wide = Math.max(...rows) * 0.2, top = rows.findIndex((n) => n > wide), foot = R * 2 - 1 - [...rows].reverse().findIndex((n) => n > 0);
    let sum = 0, all = 0, x0 = R * 2, x1 = 0;
    for (let y = top; y <= foot; y++) for (let x = 0; x < R * 2; x++) if (solid(x, y)) { sum += x; all++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    cached = { big, mid: sum / (all || 1), top, foot, halfW: Math.max(sum / (all || 1) - x0, x1 - sum / (all || 1)) || 1 };
    _figCache.set(type, cached);
  }
  const { big, mid, top, foot, halfW } = cached;
  const s = Math.min((h - 1) / (foot - top + 1), w / (2 * halfW) * 1.25);
  cv.width = w * k;
  cv.height = h * k;
  const cx = cv.getContext('2d');
  cx.imageSmoothingQuality = 'high';
  cx.scale(k, k);
  cx.drawImage(big, w / 2 - mid * s, h - 0.5 - (foot + 1) * s, R * 2 * s, R * 2 * s);
  if (isHost(type)) wearBlue(cx, cv, type);
}

function button(cls, html, title, onClick) {
  const b = el('button', cls);
  b.type = 'button';
  b.innerHTML = html;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.addEventListener('click', () => { b.blur(); onClick(); });
  return b;
}

export function initHud(callbacks = {}) {
  rootEl = document.getElementById('hud');
  if (!rootEl) return;
  rootEl.innerHTML = '';
  prev = {};
  shownGame = null;
  const none = () => {};
  const {
    onStation = none, onSetSpeed = none, onToggleMute = none, onTogglePause = none,
    onOpenCodex = none, onHoverUnit = none, onToggleRanges = none, onJumpBreach = none,
    onBindCard = none, onBindMiniPlan = none, shouldIgnoreCardClick = () => false,
  } = callbacks;

  const panels = {};
  const panel = (id) => {
    const p = el('section', `hud-panel hud-${id}`);
    const plate = el('div', 'plate-box');
    p.appendChild(plate);
    panels[id] = { el: p, plate };
    return p;
  };

  // ---------------- top left: the enemy ----------------
  const foe = panel('foe');
  const face = el('div', 'foe-face');
  face.title = 'Threat: how much of his army is on the field';
  const faceCv = el('canvas');
  face.appendChild(faceCv);
  const foeMain = el('div', 'foe-main');
  const foeHead = el('div', 'foe-head');
  const warlordLabel = el('div', 'warlord-label');
  const clockBlock = el('div', 'clock-block');
  const clockSub = el('span', 'clock-sub');
  const clockVal = el('span', 'clock');
  clockBlock.append(clockSub, clockVal);
  foeHead.append(warlordLabel, clockBlock);
  const foeBody = el('div', 'foe-body');
  const timelineNext = el('div', 'timeline-next');
  const timelineTrack = el('div', 'timeline-track');
  const timelineFill = el('div', 'timeline-fill');
  timelineTrack.appendChild(timelineFill);
  const timelineNodes = [];
  for (let i = 0; i < 4; i++) {
    const node = el('span', 'timeline-node');
    timelineTrack.appendChild(node);
    timelineNodes.push(node);
  }
  const personaRow = el('div', 'persona-row hidden');
  const personaLabel = el('span', 'persona-label');
  const personaBar = el('div', 'bar persona-bar');
  const personaFill = el('div', 'persona-fill');
  personaBar.appendChild(personaFill);
  personaRow.append(personaLabel, personaBar);
  const barkEl = el('div', 'hud-bark hidden');
  foeBody.append(timelineNext, timelineTrack, personaRow, barkEl);
  foeMain.append(foeHead, foeBody);
  foe.append(face, foeMain);

  // ---------------- top right: the castle ----------------
  const keep = panel('keep');
  const plan = el('div', 'castle-plan');
  plan.title = 'Your walls: green whole, amber worn, red about to fall, flashing where they are open';
  onBindMiniPlan(plan);
  const keepMain = el('div', 'keep-main');
  const row = (label, cls) => {
    const r = el('div', 'vital-row');
    const bar = el('div', `bar ${cls}`), fill = el('div', 'bar-fill');
    bar.appendChild(fill);
    const val = el('span', 'vital-val');
    r.append(el('span', 'vital-lbl', label), bar, val);
    return { r, fill, val };
  };
  const keepRow = row('Keep', 'keep-bar');
  const wallRow = row('Walls', 'wall-bar');
  const menRow = el('div', 'vital-row men-row');
  menRow.insertAdjacentHTML('beforeend', ICONS.men);
  const defCountVal = el('span', 'men-count');
  const moraleBox = el('div', 'morale-box hidden');
  moraleBox.title = 'Morale: one step per wall section and yard where your defenders outnumber the attackers, minus open breaches. Lower morale: defenders take more damage (up to +40%).';
  const moraleBar = el('div', 'morale-bar');
  const moraleFill = el('div', 'morale-fill');
  const moraleSegs = el('div', 'morale-segs');
  moraleBar.append(moraleFill, moraleSegs);
  const moraleVal = el('span', 'vital-val morale-val');
  moraleBox.append(el('span', 'vital-lbl', 'Morale'), moraleBar, moraleVal);
  const breachChip = el('button', 'breach-chip hidden');
  breachChip.type = 'button';
  breachChip.title = 'Tap to send the Commander to an open breach';
  breachChip.addEventListener('click', () => { breachChip.blur(); onJumpBreach(); });
  menRow.append(defCountVal, moraleBox, breachChip);
  const toastEl = el('div', 'hud-toast hidden');
  toastEl.id = 'hudToast';
  const toastTitle = el('div', 'toast-title');
  const toastSub = el('div', 'toast-sub');
  toastEl.append(toastTitle, toastSub);
  keepMain.append(keepRow.r, wallRow.r, menRow, toastEl);
  keep.append(plan, keepMain);

  // ---------------- bottom left: gold and recruits ----------------
  const muster = panel('muster');
  const mobSiege = el('div', 'mob-siege');
  const mobSiegeTop = el('div', 'mob-siege-top');
  const mobFace = el('div', 'mob-foe-face');
  const mobFaceCv = el('canvas');
  mobFace.appendChild(mobFaceCv);
  const mobClock = el('span', 'mob-clock', '5:00');
  const purse = el('div', 'purse');
  purse.innerHTML = ICONS.coin;
  const goldVal = el('span', 'gold-val', '0');
  purse.appendChild(goldVal);
  mobSiegeTop.append(mobFace, mobClock, purse);
  const mobTlTrack = el('div', 'mob-tl-track');
  const mobTlFill = el('div', 'mob-tl-fill');
  mobTlTrack.appendChild(mobTlFill);
  const mobTlNodes = [];
  for (let i = 0; i < 4; i++) {
    const node = el('span', 'mob-tl-node');
    mobTlTrack.appendChild(node);
    mobTlNodes.push(node);
  }
  const mobPersonaRow = el('div', 'mob-persona-row hidden');
  const mobPersonaLbl = el('span', 'mob-persona-lbl');
  const mobPersonaBar = el('div', 'bar mob-persona-bar');
  const mobPersonaFill = el('div', 'persona-fill');
  mobPersonaBar.appendChild(mobPersonaFill);
  mobPersonaRow.append(mobPersonaLbl, mobPersonaBar);
  const mobDown = el('div', 'mob-down hidden');
  mobSiege.append(mobSiegeTop, mobTlTrack, mobPersonaRow, mobDown);
  muster.appendChild(mobSiege);

  const recruitGrid = el('div', 'recruit-grid');
  muster.appendChild(recruitGrid);
  const cards = {};
  const buildCards = (order) => {
    for (const c of Object.values(cards)) c.btn.remove();
    for (const k of Object.keys(cards)) delete cards[k];
    order.forEach((type) => {
    const cfg = DEFENDERS[type];
    const btn = el('button', 'recruit-card affordable');
    btn.type = 'button';
    btn.dataset.type = type;
    const progEl = el('div', 'recruit-progress');
    const portrait = el('canvas', 'recruit-portrait');
    paintPortraitCanvas(portrait, type, 40);
    const side = el('div', 'recruit-side');
    side.append(el('span', 'recruit-key', cfg.hotkey), el('span', 'recruit-cost', String(cfg.cost)));
    btn.append(progEl, portrait, side, el('span', 'recruit-name', cfg.short || cfg.name.replace('Castle ', '')));
    btn.setAttribute('aria-label', `${cfg.name}, ${cfg.cost} gold, key ${cfg.hotkey}`);
    btn.addEventListener('click', () => { if (shouldIgnoreCardClick()) return; btn.blur(); onStation(type); });
    btn.addEventListener('mouseenter', () => { if (!document.documentElement.classList.contains('mobile-ui')) onHoverUnit(type); });
    btn.addEventListener('mouseleave', () => { if (!document.documentElement.classList.contains('mobile-ui')) onHoverUnit(null); });
    onBindCard(btn, type);
    recruitGrid.appendChild(btn);
    cards[type] = { btn, progEl };
    });
  };
  let lastLiveSpeed = 1;
  const mobTools = el('div', 'mob-tools');
  // Freeze (quick tap = 0x freeze/unfreeze; long-press >= 320ms = open Pause/Settings menu directly)
  const mobFreezeBtn = el('button', 'mob-tool mob-freeze');
  mobFreezeBtn.type = 'button';
  mobFreezeBtn.innerHTML = ICONS.pause;
  mobFreezeBtn.title = 'Tap to freeze battle (0x); hold for menu';
  mobFreezeBtn.setAttribute('aria-label', 'Freeze battle or hold for menu');
  let freezeHoldTimer = 0;
  let freezeHeld = false;
  mobFreezeBtn.addEventListener('pointerdown', (e) => {
    if (!document.documentElement.classList.contains('mobile-ui')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    freezeHeld = false;
    clearTimeout(freezeHoldTimer);
    freezeHoldTimer = setTimeout(() => {
      freezeHeld = true;
      onTogglePause();
    }, 320);
  });
  const cancelFreezeHold = () => { clearTimeout(freezeHoldTimer); };
  mobFreezeBtn.addEventListener('pointerup', cancelFreezeHold);
  mobFreezeBtn.addEventListener('pointercancel', cancelFreezeHold);
  mobFreezeBtn.addEventListener('pointerleave', cancelFreezeHold);
  mobFreezeBtn.addEventListener('click', () => {
    mobFreezeBtn.blur();
    if (freezeHeld) { freezeHeld = false; return; }
    if (speed === 0) onSetSpeed(lastLiveSpeed || 1);
    else { lastLiveSpeed = speed; onSetSpeed(0); }
  });

  const mobPaceBtn = button('mob-tool mob-pace', '1&times;', 'Cycle battle speed (0.5x / 1x / 2x / 3x / 5x)', () => {
    const cycle = [0.5, 1, 2, 3, 5];
    const next = speed === 0 ? 1 : cycle[(cycle.indexOf(speed) + 1) % cycle.length];
    lastLiveSpeed = next;
    onSetSpeed(next);
  });
  const mobMuteBtn = button('mob-tool mob-mute', ICONS.sound, 'Sound on / off', onToggleMute);
  mobTools.append(mobFreezeBtn, mobPaceBtn, mobMuteBtn);
  muster.appendChild(mobTools);

  // ---------------- bottom right: the Commander, speed, tools ----------------
  const lord = panel('lord');
  const lordFace = el('div', 'lord-face');
  const lordCv = el('canvas');
  const cmdrDownVal = el('span', 'cmdr-down hidden');
  lordFace.append(lordCv, cmdrDownVal);
  const lordMain = el('div', 'lord-main');
  const cmdrRow = row('Life', 'cmdr-bar');
  const auraRow = row('Aura', 'aura-bar');
  lordMain.append(cmdrRow.r, auraRow.r);
  const tools = el('div', 'hud-tools');
  const speedCtl = el('div', 'speed-ctl');
  let speed = 1; // as last shown
  const step = (dir) => {
    const i = GAME_SPEEDS.indexOf(speed), n = GAME_SPEEDS[clamp((i < 0 ? GAME_SPEEDS.indexOf(1) : i) + dir, 0, GAME_SPEEDS.length - 1)];
    if (n !== speed) onSetSpeed(n);
  };
  const slower = button('tool-btn spd-slower', '&minus;', 'Slower [ (down to 0x: the battle stands still, you can still give orders)', () => step(-1));
  const speedVal = button('spd-val', '1&times;', 'Back to normal speed', () => { if (speed !== 1) onSetSpeed(1); });
  const faster = button('tool-btn spd-faster', '+', 'Faster ]', () => step(1));
  speedCtl.append(slower, speedVal, faster);
  const sysRow = el('div', 'sys-row');
  const pauseBtn = button('tool-btn', ICONS.pause, 'Pause and settings [P]', onTogglePause);
  pauseBtn.id = 'btnHudPause';
  const muteBtn = button('tool-btn', ICONS.sound, 'Sound on / off [M]', onToggleMute);
  muteBtn.id = 'btnHudMute';
  const codexBtn = button('tool-btn', ICONS.book, 'Field codex [C]', onOpenCodex);
  codexBtn.id = 'btnHudCodex';
  sysRow.append(pauseBtn, muteBtn, codexBtn);
  tools.append(speedCtl, sysRow);
  lord.append(lordFace, lordMain, tools);

  // ---------------- over the recruits: what a soldier does, why an order failed ----------------
  const tooltip = el('div', 'hud-tooltip hidden');
  tooltip.id = 'hudTooltip';
  const ttHead = el('div', 'tt-head');
  const ttName = el('span', 'tt-name');
  const ttRole = el('span', 'tt-role');
  ttHead.append(ttName, ttRole);
  const ttStats = el('div', 'tt-stats');
  const ttDesc = el('div', 'tt-desc');
  tooltip.append(ttHead, ttStats, ttDesc);
  const refusal = el('div', 'hud-refusal hidden');
  // (the Patient Dynasty's) over the Commander: the fallen being mended under the Keep
  const tomb = el('div', 'tomb-strip hidden');
  tomb.title = 'The tomb under the Keep mends your fallen one at a time, the dearer the longer. Then each walks back to his post';
  const tombMen = el('div', 'tomb-men'), tombWaitVal = el('span', 'tomb-wait');
  tomb.append(el('span', 'tomb-name', 'TOMB'), tombMen, tombWaitVal);

  const debugEl = el('div', 'hud-debug hidden');
  debugEl.id = 'hudDebug';
  const fpsEl = el('div', 'hud-fps hidden');
  fpsEl.id = 'hudFps';
  fpsEl.setAttribute('aria-live', 'off');

  // Mobile temporary surge announcement bubble (only visible during surge warning)
  const mobSurgeBubble = el('div', 'mob-surge-bubble hidden');
  const mobSurgeDot = el('span', 'mob-surge-dot');
  const mobSurgeName = el('b', 'mob-surge-name');
  const mobSurgeSub = el('span', 'mob-surge-sub');
  mobSurgeBubble.append(mobSurgeDot, mobSurgeName, mobSurgeSub);

  // Mobile contextual Menu pill (only visible while battle is frozen at 0x)
  const mobFrozenPill = el('div', 'mob-frozen-pill hidden');
  const mobFrozenLbl = el('span', 'mob-frozen-lbl', '0× FROZEN');
  const mobMenuBtn = button('mob-menu-btn', '&#9881; Menu', 'Open pause and settings menu', onTogglePause);
  mobMenuBtn.id = 'btnMobMenu';
  mobFrozenPill.append(mobFrozenLbl, mobMenuBtn);

  rootEl.append(foe, keep, muster, lord, tooltip, refusal, tomb, mobSurgeBubble, mobFrozenPill, fpsEl, debugEl);

  refs = {
    panels, face, faceCv, lordCv, warlordLabel, clockVal, clockSub, timelineFill, timelineNodes, timelineNext,
    personaRow, personaLabel, personaFill, barkEl,
    plan, keepRow, wallRow, breachChip, defCountVal, purse, goldVal,
    cmdrRow, auraRow, cmdrDownVal, lordFace, lordMain,
    moraleRow: moraleBox, moraleBar, moraleFill, moraleSegs, moraleVal,
    speedVal, slower, faster, showSpeed: (v) => { speed = v; }, muteBtn, pauseBtn, cards, buildCards,
    mobFace, mobFaceCv, mobClock, mobTlFill, mobTlNodes, mobPersonaRow, mobPersonaLbl, mobPersonaFill, mobDown,
    mobFreezeBtn, mobPaceBtn, mobMuteBtn, mobSurgeBubble, mobSurgeName, mobSurgeSub, mobFrozenPill,
    tooltip, ttName, ttRole, ttStats, ttDesc, refusal, toastEl, toastTitle, toastSub, fpsEl, debugEl,
    tomb, tombMen, tombWaitVal,
  };
}

export function setHudVisible(visible) {
  if (!rootEl) return;
  rootEl.classList.toggle('hidden', !visible);
}

/** Puts race `skin`'s colours on `node` (data-host: every race but the castle's own, for what they share). */
function wear(node, skin) {
  node.dataset.race = skin;
  node.toggleAttribute('data-host', skin !== 'human');
}

/** Dresses the panels for the player's race, the enemy army and the castle of match `g`. */
function dress(g) {
  shownGame = g;
  const debugShown = prev.dbgShow;
  prev = { dbgShow: debugShown };
  const race = garrisonOf(g);
  refs.lordMain.title = race.aura || 'Soldiers inside your aura strike 20% faster and earn 20% more gold';
  rootEl.dataset.army = g.faction || 'human'; // (whose colour the enemy's name wears)
  for (const n of [refs.tooltip, refs.refusal]) wear(n, race.id);
  paintPortraitCanvas(refs.lordCv, race.commander, 48);
  if (refs.race !== race.id) { refs.race = race.id; refs.buildCards(race.order); }
  // nobody comes from the south, and they come in all along the top: every panel goes to the bottom
  rootEl.classList.toggle('north-only', g.castle.approachRoads.every((r) => r.side === 'N'));
  for (const [id, [w, h]] of Object.entries(race.id === 'human' ? PANELS : PANELS_HOST)) {
    const skin = id === 'foe' ? foeSkin(g.faction, race.id) : race.id; // (his panel is his own army's)
    wear(refs.panels[id].el, skin);
    refs.panels[id].plate.innerHTML = plateSvg(skin, id, w, h);
  }
  // (a new canvas: Chrome goes on showing the last army's colour behind an old one)
  const faceCv = el('canvas');
  refs.faceCv.replaceWith(faceCv);
  refs.faceCv = faceCv;
  paintPortraitCanvas(refs.faceCv, WARLORD_FACE[g.directorId] || 'invader_knight', 50);

  const mobFaceCv = el('canvas');
  refs.mobFaceCv.replaceWith(mobFaceCv);
  refs.mobFaceCv = mobFaceCv;
  paintPortraitCanvas(refs.mobFaceCv, WARLORD_FACE[g.directorId] || 'invader_knight', 36);

  // the castle's plan: every wall that can be broken, where it stands
  const segs = g.castle.segments, o = g.castle.outerRect, pad = 16;
  const rects = (g.castle.ramparts || []).map((r) => `<rect class="plan-wall" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`).join('');
  const towers = (g.castle.towers || []).map((t) => `<circle class="plan-tower" cx="${t.x}" cy="${t.y}" r="${t.r * 0.9}"/>`).join('');
  const keeps = (g.castle.keeps || [g.castle.keep]).filter(Boolean).map((k) => `<rect class="plan-keep" x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}"/>`).join('');
  // (a corner is its tower, if any, and the bit of wall on both its sides)
  const marks = segs.map((s) => `<path class="plan-seg" d="${(s.corner ? s.corner.foot : [s]).map((r) => `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z`).join('')}"><title>${s.name}</title></path>`).join('');
  refs.plan.innerHTML = `<svg viewBox="${o.x - pad} ${o.y - pad} ${o.w + pad * 2} ${o.h + pad * 2}" aria-hidden="true">${rects}${towers}${keeps}${marks}</svg>`;
  refs.planSegs = [...refs.plan.querySelectorAll('.plan-seg')];
}

// Morale: shown while the Morale rule is on. The fill is the applied morale (it eases one step per
// MORALE.stepS seconds in the sim); the segment of the target step lights up.
function updateMorale(g) {
  const on = !!(g.rules && g.rules.morale && g.moraleMax);
  setHidden('moraleOff', refs.moraleRow, !on);
  if (!on) return;
  const max = g.moraleMax;
  const segs = refs.moraleSegs;
  if (segs.children.length !== max) {
    segs.textContent = '';
    for (let i = 0; i < max; i++) segs.appendChild(document.createElement('span'));
    prev.moraleTarget = null;
  }
  const target = Math.round(g.morale);
  if (prev.moraleTarget !== target) {
    prev.moraleTarget = target;
    for (let i = 0; i < max; i++) segs.children[i].classList.toggle('target', i === target - 1);
  }
  const shown = clamp(g.moraleShown ?? g.morale, 0, max);
  setStyle('moraleW', refs.moraleFill, 'width', `${((shown / max) * 100).toFixed(1)}%`);
  setClass('moraleCls', refs.moraleBar, `morale-bar${shown / max < 0.34 ? ' low' : ''}${target === 0 ? ' zero' : ''}`);
  const dmgUp = Math.round(MORALE.dmg * (1 - shown / max) * 100);
  setText('moraleVal', refs.moraleVal, dmgUp ? `+${dmgUp}% hurt` : `${target}/${max}`);
}

const IN_TOMB = 6; // faces shown: the rest is a number
function updateTomb(g) {
  const line = g.tomb.line;
  setHidden('tombOff', refs.tomb, !line.length);
  if (!line.length) return;
  const key = line.slice(0, IN_TOMB).map((e) => e.type).join();
  if (prev.tombMen !== key) {
    prev.tombMen = key;
    refs.tombMen.textContent = '';
    line.slice(0, IN_TOMB).forEach((e, i) => {
      const man = el('div', 'tomb-man'), cv = el('canvas');
      paintPortraitCanvas(cv, e.type, 26);
      man.appendChild(cv);
      if (!i) man.appendChild(refs.tombBar = el('div', 'tomb-bar'));
      refs.tombMen.appendChild(man);
    });
    prev.tombBar = null;
  }
  setStyle('tombBar', refs.tombBar, 'transform', `scaleX(${clamp(g.tomb.t / line[0].need, 0, 1).toFixed(2)})`);
  setText('tombWait', refs.tombWaitVal, `${line.length > IN_TOMB ? `+${line.length - IN_TOMB} · ` : ''}${Math.ceil(realSeconds(tombWait(g)))}s`);
}

function setText(key, node, val) {
  if (prev[key] !== val) {
    prev[key] = val;
    node.textContent = val;
  }
}

function setStyle(key, node, prop, val) {
  if (prev[key] !== val) {
    prev[key] = val;
    if (prop[0] === '-') node.style.setProperty(prop, val);
    else node.style[prop] = val;
  }
}

function setClass(key, node, cls) {
  if (prev[key] !== cls) {
    prev[key] = cls;
    node.className = cls;
  }
}

function setHidden(key, node, off) {
  if (prev[key] !== off) {
    prev[key] = off;
    node.classList.toggle('hidden', off);
  }
}

const health = (pct) => (pct > 0.5 ? 'good' : pct > 0.25 ? 'worn' : 'bad');
// an order the garrison could not follow: said at the recruits, where the player is looking
const isRefusal = (toast) => /^(NOT ENOUGH GOLD|NO ROOM)/.test(toast.text);

export function updateHud(g, uiState = {}) {
  if (!refs || !g) return;
  if (shownGame !== g) { dress(g); under.key = ''; }
  seeThrough(g);
  updateMorale(g);
  updateTomb(g);

  // ---- the enemy: his name, or the surge about to land
  const warn = g.surgeWarn;
  const badge = g.surgeBadge;
  const name = (g.directorMeta && (g.directorMeta.short || g.directorMeta.name)) || g.directorId;
  const inClearPhase = g.time >= FINAL_WAVE_SECONDS;
  setClass('foeCls', refs.panels.foe.el, `hud-panel hud-foe${warn ? ' alarm' : badge ? ' surging' : ''}`);
  setText('warlord', refs.warlordLabel, warn ? warn.name.toUpperCase() : badge ? badge.name.toUpperCase() : name.toUpperCase().replace(/^(LORD|LADY) /, ''));
  const threatStr = clamp(g.director.threat(), 0, 1).toFixed(2);
  setStyle('threat', refs.face, '--threat', threatStr);
  setStyle('mobThreat', refs.mobFace, '--threat', threatStr);

  // countdown to the final wave (real time at normal speed), then to the surge while one is announced
  const clockStr = warn ? warn.t.toFixed(1) : g.routing ? 'ROUT' : inClearPhase ? `${g.remainingAttackers || 0}` : fmtClock(realSeconds(g.timeLeft));
  setText('clock', refs.clockVal, clockStr);
  setText('mobClock', refs.mobClock, clockStr);
  setText('clockSub', refs.clockSub, warn ? 'lands in' : g.routing ? 'they run' : inClearPhase ? 'left' : 'final wave');
  const urgent = !!warn || inClearPhase || realSeconds(g.timeLeft) <= 30;
  if (prev.urgent !== urgent) {
    prev.urgent = urgent;
    refs.clockVal.classList.toggle('urgent', urgent);
    refs.mobClock.classList.toggle('urgent', urgent);
  }

  const tlPct = `${(clamp(g.time / FINAL_WAVE_SECONDS, 0, 1) * 100).toFixed(2)}%`;
  setStyle('tlFill', refs.timelineFill, 'width', tlPct);
  setStyle('mobTlFill', refs.mobTlFill, 'width', tlPct);
  let nextSurge = null;
  for (let i = 0; i < refs.timelineNodes.length; i++) {
    const node = refs.timelineNodes[i];
    const mNode = refs.mobTlNodes[i];
    const s = g.director.surges[i];
    if (!s) continue;
    const leftPct = `${((s.at / FINAL_WAVE_SECONDS) * 100).toFixed(1)}%`;
    setStyle(`tlLeft${i}`, node, 'left', leftPct);
    setStyle(`mobTlLeft${i}`, mNode, 'left', leftPct);
    const title = `${s.name} (${fmtClock(realSeconds(s.at))} into the siege)`;
    if (prev[`tlTitle${i}`] !== title) { prev[`tlTitle${i}`] = title; node.title = title; }
    const st = s.launched ? 'launched' : s.telegraphed ? 'telegraphed' : 'upcoming';
    setClass(`tlState${i}`, node, `timeline-node ${st}`);
    setClass(`mobTlState${i}`, mNode, `mob-tl-node ${st}`);
    if (!s.launched && !nextSurge) nextSurge = s;
  }
  let next = 'Hold until the final wave';
  if (warn && warn.sides && warn.sides.length) next = warn.sides.length > 3 ? 'From every side' : `From the ${warn.sides.map((s) => SIDE_WORD[s] || s).join(' and ')}`;
  else if (g.routing) next = 'The enemy army is running';
  else if (inClearPhase) next = g.director.spawningComplete && !g.director.spawningComplete() ? 'The final wave is coming in' : `They run when ${ROUT_THRESHOLD} or fewer are left`;
  else if (nextSurge) next = `Next: ${nextSurge.name} in ${fmtClock(realSeconds(Math.max(0, nextSurge.at - g.time)))}`;
  setText('tlNext', refs.timelineNext, next);

  // Mobile temporary surge bubble (appears only during surge telegraph, vanishes once launched)
  setHidden('mobSurgeOff', refs.mobSurgeBubble, !warn);
  if (warn) {
    setText('mobSurgeN', refs.mobSurgeName, warn.name.toUpperCase());
    const sideTxt = warn.sides && warn.sides.length
      ? (warn.sides.length > 3 ? 'All sides' : warn.sides.map((s) => SIDE_WORD[s] || s).join(' & '))
      : '';
    setText('mobSurgeS', refs.mobSurgeSub, `${sideTxt ? `${sideTxt} · ` : ''}${warn.t.toFixed(1)}s`);
  }

  // his own meter (Gorgrak's RAGE, Skabnatch's NERVE...): none for the human ones
  const meter = g.director.personaMeter ? g.director.personaMeter() : null;
  setHidden('personaOff', refs.personaRow, !meter);
  setHidden('mobPersonaOff', refs.mobPersonaRow, !meter);
  if (meter) {
    const mpct = `${Math.round(clamp(meter.pct, 0, 1) * 100)}%`;
    const mcls = meter.hot ? 'persona-fill hot' : 'persona-fill';
    setText('personaLbl', refs.personaLabel, meter.label);
    setStyle('personaW', refs.personaFill, 'width', mpct);
    setClass('personaHot', refs.personaFill, mcls);
    setText('mobPersonaLbl', refs.mobPersonaLbl, meter.label);
    setStyle('mobPersonaW', refs.mobPersonaFill, 'width', mpct);
    setClass('mobPersonaHot', refs.mobPersonaFill, mcls);
  }

  // what he shouts takes his panel's lower lines for a moment
  setHidden('barkOff', refs.barkEl, !g.bark || !!warn);
  if (g.bark && !warn) {
    const b = g.bark;
    if (prev.barkText !== `“${b.text}”`) { // (a long one in smaller letters: never over his name)
      setText('barkText', refs.barkEl, `“${b.text}”`);
      for (let size = 1.4; size > 1; size -= 0.1) {
        refs.barkEl.style.fontSize = `${size}rem`;
        if (refs.barkEl.scrollHeight <= refs.barkEl.clientHeight + 1) break;
      }
    }
    setStyle('barkAlpha', refs.barkEl, 'opacity', Math.min(clamp((b.max - b.t) / 0.12, 0, 1), clamp(b.t / 0.3, 0, 1)).toFixed(2));
  }

  // ---- the castle
  const keepPct = clamp(g.keepHp / g.keepMaxHp, 0, 1);
  setStyle('keepW', refs.keepRow.fill, 'width', `${(keepPct * 100).toFixed(1)}%`);
  setClass('keepCol', refs.keepRow.fill, `bar-fill ${health(keepPct)}`);
  setText('keepHp', refs.keepRow.val, `${Math.ceil(g.keepHp)}`);

  const segs = g.castle.segments;
  let wallSum = 0, wallMax = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], hp = Math.max(0, g.segmentHp[s.id] || 0);
    wallSum += hp;
    wallMax += s.maxHp;
    const cls = `plan-seg ${g.breached.has(s.id) ? 'open' : health(hp / s.maxHp)}`;
    if (prev[`seg${i}`] !== cls) { prev[`seg${i}`] = cls; refs.planSegs[i].setAttribute('class', cls); }
  }
  const wallPct = wallMax > 0 ? wallSum / wallMax : 0;
  setStyle('wallW', refs.wallRow.fill, 'width', `${(wallPct * 100).toFixed(1)}%`);
  setClass('wallCol', refs.wallRow.fill, `bar-fill ${health(wallPct)}`);
  setText('wallPct', refs.wallRow.val, `${Math.round(wallPct * 100)}%`);

  const breaches = g.breached.size;
  setHidden('breachOff', refs.breachChip, !breaches);
  if (breaches) setText('breachTxt', refs.breachChip, `${breaches} breach${breaches > 1 ? 'es' : ''}`);

  let live = 0, inAura = 0;
  for (const d of g.defenders) if (d.state !== 'death') { live++; if (d.buffed) inAura++; }
  setText('defs', refs.defCountVal, `${live}${g.rules && g.rules.morale ? '' : live === 1 ? ' defender' : ' defenders'}`);
  setText('gold', refs.goldVal, fmtGold(g.gold));

  // ---- the Commander
  const c = g.commander;
  const cmdPct = c.dead ? 0 : clamp(c.hp / c.maxHp, 0, 1);
  setStyle('cmdrW', refs.cmdrRow.fill, 'width', `${(cmdPct * 100).toFixed(1)}%`);
  setClass('cmdrCol', refs.cmdrRow.fill, `bar-fill ${cmdPct > 0.35 ? 'lordly' : 'bad'}`);
  setText('cmdrHp', refs.cmdrRow.val, c.dead ? 'down' : `${Math.ceil(c.hp)}`);
  setHidden('cmdrUp', refs.cmdrDownVal, !c.dead);
  setClass('lordCls', refs.lordFace, `lord-face${c.dead ? ' dead' : ''}`);
  if (c.dead) setText('cmdrDownTxt', refs.cmdrDownVal, `${Math.ceil(c.respawnT)}`);
  setText('auraCnt', refs.auraRow.val, `${inAura}/${live}`);
  setStyle('auraW', refs.auraRow.fill, 'width', `${(live ? (inAura / live) * 100 : 0).toFixed(1)}%`);
  setHidden('mobDownOff', refs.mobDown, !c.dead);
  if (c.dead) setText('mobDownTxt', refs.mobDown, `COMMANDER DOWN · ${Math.ceil(c.respawnT)}s`);

  // ---- speed and tools
  const curSpd = uiState.speed ?? 1;
  if (prev.speed !== curSpd) {
    prev.speed = curSpd;
    refs.showSpeed(curSpd);
    refs.speedVal.textContent = `${curSpd}×`;
    refs.speedVal.classList.toggle('changed', curSpd !== 1);
    refs.slower.disabled = curSpd <= GAME_SPEEDS[0];
    refs.faster.disabled = curSpd >= GAME_SPEEDS[GAME_SPEEDS.length - 1];
    refs.mobFreezeBtn.classList.toggle('active', curSpd === 0);
    refs.mobFreezeBtn.innerHTML = curSpd === 0 ? ICONS.play : ICONS.pause;
    refs.mobPaceBtn.textContent = curSpd === 0 ? '0×' : `${curSpd}×`;
    refs.mobPaceBtn.classList.toggle('changed', curSpd !== 1 && curSpd !== 0);
  }
  setHidden('mobFrozenOff', refs.mobFrozenPill, curSpd !== 0 || !!uiState.paused || g.phase !== 'playing');
  const muted = !!g.muted;
  if (prev.muted !== muted) {
    prev.muted = muted;
    refs.muteBtn.classList.toggle('active', muted);
    refs.muteBtn.innerHTML = muted ? ICONS.mute : ICONS.sound;
    refs.mobMuteBtn.classList.toggle('active', muted);
    refs.mobMuteBtn.innerHTML = muted ? ICONS.mute : ICONS.sound;
  }
  const paused = !!uiState.paused;
  if (prev.paused !== paused) {
    prev.paused = paused;
    refs.pauseBtn.classList.toggle('active', paused);
    refs.pauseBtn.innerHTML = paused ? ICONS.play : ICONS.pause;
  }

  // ---- recruits
  const playing = g.phase === 'playing';
  garrisonOf(g).order.forEach((type) => {
    const cfg = DEFENDERS[type];
    const card = refs.cards[type];
    const afford = g.gold >= cfg.cost && (!cfg.fly?.roosts || !!freeSeat(g)); // (no room on the roof: no more owls)
    setClass(`cardCls${type}`, card.btn, `recruit-card ${afford ? 'affordable' : 'unaffordable'}${playing ? '' : ' disabled'}`);
    setStyle(`cardProg${type}`, card.progEl, 'transform', `scaleX(${afford ? 1 : clamp(g.gold / cfg.cost, 0, 1).toFixed(2)})`);
  });

  const hoverType = uiState.hoverUnitType;
  const tip = !!(hoverType && DEFENDERS[hoverType] && playing);
  setHidden('ttOff', refs.tooltip, !tip);
  if (tip && prev.ttType !== hoverType) {
    prev.ttType = hoverType;
    const cfg = DEFENDERS[hoverType];
    refs.ttName.textContent = cfg.name;
    refs.ttRole.textContent = ROLE[hoverType] || cfg.role || '';
    refs.ttStats.innerHTML = [['Health', cfg.hp], ['Damage', cfg.dmg], ['Reach', cfg.ranged ? cfg.range : 'melee'], ['Every', `${cfg.atkDur.toFixed(2)}s`]]
      .map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('');
    refs.ttDesc.textContent = cfg.blurb;
  }

  // ---- what just happened
  const t = g.toast, refused = !!t && isRefusal(t);
  setHidden('toastOff', refs.toastEl, !t || refused);
  setHidden('refusalOff', refs.refusal, !refused || tip);
  if (prev.short !== refused) { prev.short = refused; refs.purse.classList.toggle('short', refused && t.text === 'NOT ENOUGH GOLD'); }
  if (refused) setText('refusal', refs.refusal, t.sub || t.text);
  else if (t) {
    setText('toastTitle', refs.toastTitle, t.text);
    setText('toastSub', refs.toastSub, t.sub || '');
    setStyle('toastCol', refs.toastEl, '--toast', t.color || '#f0ca72');
    setStyle('toastAlpha', refs.toastEl, 'opacity', Math.min(clamp((t.max - t.t) / 0.1, 0, 1), clamp(t.t / 0.3, 0, 1)).toFixed(2));
  }

  // Optional FPS counter (desktop & mobile)
  const showFps = !!uiState.showFps;
  setHidden('fpsOff', refs.fpsEl, !showFps);
  if (showFps) {
    const fps = g.fps || 0;
    const drawn = g.drawnFps ?? fps;
    const res = g.resPct ?? 100;
    const tone = !fps || fps >= 50 ? 'good' : fps >= 35 ? 'warn' : 'bad';
    setClass('fpsCls', refs.fpsEl, `hud-fps ${tone}`);
    let txt = `${fps || '--'} FPS`;
    if (fps && curSpd > 0 && playing && drawn < fps - 4) txt += ` (${drawn} draw)`;
    if (res < 100) txt += ` · ${res}%`;
    setText('fpsTxt', refs.fpsEl, txt);
  }

  // Debug overlay
  if (g.debug) {
    const text = [
      `castle ${g.castleId} · ${g.difficultyId} · ${g.directorId} · ${g.phase} · ${curSpd}x`,
      `cmdr ${g.commander.x.toFixed(0)},${g.commander.y.toFixed(0)} L${g.commander.layer} zone ${g.commander.zoneId || '-'} flips/s ${(g.flipLog.length / 1.2).toFixed(2)}`,
      `defenders ${g.defenders.length} · invaders ${g.invaders.length} · sieges ${g.sieges.length} · shots ${g.projectiles.length}`,
      `keep ${Math.ceil(g.keepHp)}/${g.keepMaxHp} · breaches [${[...g.breached].join(', ')}]`,
      `surges ${g.director.launchedCount}/4 · trickle ${g.director.trickleCount} · pending ${g.director.pending.length}`,
      `fps ${g.fps || 0} (drawn ${g.drawnFps || 0}) · res ${g.resPct ?? 100}% (max ${g.resMaxPct ?? 100}%) · pace ${Math.round((g.worldPace ?? 1) * 100)}% · particles ${g.fx.particles.length} · popups ${g.fx.popups.length}`,
    ].join('\n');
    if (prev.dbgShow !== true) {
      prev.dbgShow = true;
      refs.debugEl.classList.remove('hidden');
    }
    setText('dbgTxt', refs.debugEl, text);
  } else if (prev.dbgShow !== false) {
    prev.dbgShow = false;
    refs.debugEl.classList.add('hidden');
  }
}

/** A panel lets the field show through while enemies are under it (they come from anywhere). */
let under = { at: 0, key: '', boxes: [] };
function seeThrough(g) {
  if (document.documentElement.classList.contains('mobile-ui')) return;
  const now = performance.now();
  if (now - under.at < 200) return;
  under.at = now;
  const key = `${innerWidth}x${innerHeight}|${g.castleId}|${refs.race}`;
  if (under.key !== key) {
    const f = document.getElementById('cv').getBoundingClientRect(), k = WORLD_W / f.width;
    under = { at: now, key, boxes: Object.values(refs.panels).map(({ el: e }) => { const r = e.getBoundingClientRect(); return { e, x0: (r.left - f.left) * k, y0: (r.top - f.top) * k, x1: (r.right - f.left) * k, y1: (r.bottom - f.top) * k }; }) };
  }
  const F = g.funeral;
  for (const b of under.boxes) {
    const has = (u) => u.x > b.x0 - 8 && u.x < b.x1 + 8 && u.y > b.y0 && u.y < b.y1 + 40;
    const on = b.x1 > b.x0 && (g.invaders.some((u) => u.state !== 'death' && has(u)) || g.sieges.some((s) => s.state !== 'destroyed' && has(s)) || !!(F && F.on && has(F)));
    if (on !== b.e.hasAttribute('data-under')) b.e.toggleAttribute('data-under', on);
  }
}

export function drawHud() { /* no-op backward compatibility stub; DOM HUD is updated via updateHud() */ }

export { MATCH_SECONDS };
