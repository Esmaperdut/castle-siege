// js/hud.js
// Responsive DOM + SVG HUD synced to the fixed-timestep game state with minimal
// DOM writes (dirty-checked cache). Renders crisp unit portraits onto mini
// canvases inside recruit cards, plus a 4:00 Warlord surge timeline, speed
// controls, tooltips, surge banner, toast, and debug telemetry panel.

import { drawAnyPortrait } from './artStyle.js';
import { DEFENDERS, DEFENDER_ORDER, FINAL_WAVE_SECONDS, MATCH_SECONDS, ROUT_THRESHOLD, MORALE, realSeconds, GAME_SPEEDS } from './config.js';
import { fmtClock, fmtGold, clamp } from './utils.js';

const ROLE_SHORT = {
  defender_shieldbearer: 'TANK',
  defender_longbowman: 'RANGED',
  defender_crossbowman: 'PIERCE',
  defender_halberdier: 'OIL·AOE',
  defender_mason: 'REPAIR',
};

const SVG_KEEP = `<svg class="hud-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V9h4V5h4v4h2V5h4v4h4v12H3zm7-6v6h4v-6h-4z" fill="#c9c2b2" stroke="#3a352c" stroke-width="1.4"/></svg>`;
const SVG_COIN = `<svg class="hud-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#e8b53d" stroke="#8a6420" stroke-width="2"/><circle cx="9.5" cy="9.5" r="2.6" fill="#fff0b8"/></svg>`;
const SVG_SHIELD = `<svg class="hud-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 4v6c0 5.2-3.4 8.8-8 10-4.6-1.2-8-4.8-8-10V6l8-4z" fill="#6fa8dc" stroke="#1d2b3d" stroke-width="1.8"/></svg>`;
const SVG_BANNER = `<svg class="hud-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 6-3 13H8L5 8l7-6z" fill="#f0ca72" stroke="#2a1f10" stroke-width="1.6"/><circle cx="12" cy="11" r="2.8" fill="#fff3cf"/></svg>`;

let rootEl = null;
let refs = null;
let prev = {};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function paintPortraitCanvas(cv, type, size = 34) {
  cv.dataset.type = type;
  cv.dataset.size = String(size);
  const dpr = 2;
  cv.width = size * dpr;
  cv.height = size * dpr;
  const cx = cv.getContext('2d');
  cx.scale(dpr, dpr);
  cx.fillStyle = '#241c12';
  cx.beginPath();
  cx.arc(size / 2, size / 2, size / 2 - 0.5, 0, Math.PI * 2);
  cx.fill();
  drawAnyPortrait(cx, type, size / 2, size / 2, size - 3);
  cx.strokeStyle = 'rgba(240, 202, 114, 0.55)';
  cx.lineWidth = 1.2;
  cx.beginPath();
  cx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
  cx.stroke();
}

export function initHud(callbacks = {}) {
  rootEl = document.getElementById('hud');
  if (!rootEl) return;
  rootEl.innerHTML = '';
  prev = {};

  const {
    onStation = () => {},
    onSetSpeed = () => {},
    onToggleMute = () => {},
    onTogglePause = () => {},
    onOpenCodex = () => {},
    onHoverUnit = () => {},
  } = callbacks;

  // ---------------- TOP BAR ----------------
  const top = el('div', 'hud-top');

  // Top-left: Warlord + threat meter + surge status pill
  const topLeft = el('div', 'hud-top-left');
  const warlordBox = el('div', 'warlord-box');
  const warlordLabel = el('div', 'warlord-label', 'IRONMAW · THREAT');
  const threatBar = el('div', 'threat-bar');
  const threatFill = el('div', 'threat-fill');
  const ticks = el('div', 'threat-ticks');
  for (let i = 0; i < 4; i++) ticks.appendChild(document.createElement('span'));
  threatBar.append(threatFill, ticks);
  // Warlord personality meter (Gorgrak's RAGE / Skabnatch's NERVE) — hidden for human warlords.
  const personaRow = el('div', 'persona-row hidden');
  const personaLabel = el('span', 'persona-label', 'RAGE');
  const personaBar = el('div', 'persona-bar');
  const personaFill = el('div', 'persona-fill');
  personaBar.appendChild(personaFill);
  personaRow.append(personaLabel, personaBar);
  warlordBox.append(warlordLabel, threatBar, personaRow);
  const surgePill = el('div', 'surge-pill hidden');
  topLeft.append(warlordBox, surgePill);

  // Top-center: Countdown clock + 4:00 surge timeline
  const topCenter = el('div', 'hud-top-center');
  const clockBlock = el('div', 'clock-block');
  const clockVal = el('div', 'clock', fmtClock(realSeconds(FINAL_WAVE_SECONDS)));
  const clockSub = el('div', 'clock-sub', 'FINAL WAVE');
  clockBlock.append(clockVal, clockSub);

  const timelineWrap = el('div', 'timeline-wrap');
  const timelineTrack = el('div', 'timeline-track');
  const timelineFill = el('div', 'timeline-fill');
  timelineTrack.appendChild(timelineFill);
  const timelineNodes = [];
  for (let i = 0; i < 4; i++) {
    const node = el('span', 'timeline-node');
    node.style.left = `${((i + 1) * 20)}%`;
    timelineTrack.appendChild(node);
    timelineNodes.push(node);
  }
  const timelineNext = el('div', 'timeline-next', 'NEXT SURGE · 0:36');
  timelineWrap.append(timelineTrack, timelineNext);
  topCenter.append(clockBlock, timelineWrap);

  // Top-right: Keep / Walls / Gold / Defenders / Commander + Speed / Utility
  const topRight = el('div', 'hud-top-right');
  const vitalsGrid = el('div', 'vitals-grid');

  const row1 = el('div', 'vitals-row');
  row1.insertAdjacentHTML('beforeend', SVG_KEEP);
  const keepLbl = el('span', 'vital-lbl', 'KEEP');
  const keepMeter = el('div', 'meter keep-meter');
  const keepFill = el('div', 'meter-fill');
  keepMeter.appendChild(keepFill);
  const keepHpVal = el('span', 'vital-val', '2500');
  const wallLbl = el('span', 'vital-lbl', 'WALLS');
  const wallPctVal = el('span', 'vital-val', '100%');
  const breachChip = el('span', 'breach-chip hidden', '0 BREACH');
  row1.append(keepLbl, keepMeter, keepHpVal, wallLbl, wallPctVal, breachChip);

  const row2 = el('div', 'vitals-row');
  row2.insertAdjacentHTML('beforeend', SVG_COIN);
  const goldVal = el('span', 'vital-gold', '130g');
  row2.insertAdjacentHTML('beforeend', SVG_SHIELD);
  const defCountVal = el('span', 'vital-val', '0');
  const cmdrLbl = el('span', 'vital-lbl', 'CMDR');
  const cmdrMeter = el('div', 'meter cmdr-meter');
  const cmdrFill = el('div', 'meter-fill');
  cmdrMeter.appendChild(cmdrFill);
  const cmdrDownVal = el('span', 'cmdr-down hidden', 'DOWN');
  row2.append(goldVal, defCountVal, cmdrLbl, cmdrMeter, cmdrDownVal);

  // Morale (battle rule): one segment per step, the target step lit, the fill easing toward it
  const row3 = el('div', 'vitals-row morale-row hidden');
  const moraleLbl = el('span', 'vital-lbl', 'MORALE');
  const moraleBar = el('div', 'morale-bar');
  const moraleFill = el('div', 'morale-fill');
  const moraleSegs = el('div', 'morale-segs');
  moraleBar.append(moraleFill, moraleSegs);
  const moraleVal = el('span', 'vital-val morale-val', '');
  row3.title = 'Morale: one step per wall section and yard where your defenders outnumber the attackers, minus open breaches. Lower morale: defenders take more damage (up to +40%).';
  row3.append(moraleLbl, moraleBar, moraleVal);

  vitalsGrid.append(row1, row2, row3);

  const divider = el('div', 'hud-divider');
  const controls = el('div', 'hud-controls');
  const speedGroup = el('div', 'speed-group');
  const speedBtns = GAME_SPEEDS.map((spd) => {
    const b = el('button', 'spd-btn', `${spd}×`);
    b.type = 'button';
    b.dataset.speed = String(spd);
    b.title = spd === 0
      ? 'Freeze the battle (0×): you can still recruit and give orders (keys [ / ])'
      : `Simulation speed ${spd}× (keys [ / ])`;
    b.addEventListener('click', () => { b.blur(); onSetSpeed(spd); });
    speedGroup.appendChild(b);
    return b;
  });

  const muteBtn = el('button', 'hud-icon-btn', 'SND');
  muteBtn.type = 'button';
  muteBtn.id = 'btnHudMute';
  muteBtn.title = 'Mute / Unmute audio [M]';
  muteBtn.addEventListener('click', () => { muteBtn.blur(); onToggleMute(); });

  const pauseBtn = el('button', 'hud-icon-btn', 'II');
  pauseBtn.type = 'button';
  pauseBtn.id = 'btnHudPause';
  pauseBtn.title = 'Pause / Resume siege [P]';
  pauseBtn.addEventListener('click', () => { pauseBtn.blur(); onTogglePause(); });

  const codexBtn = el('button', 'hud-icon-btn', '?');
  codexBtn.type = 'button';
  codexBtn.id = 'btnHudCodex';
  codexBtn.title = 'Open Field Codex [C]';
  codexBtn.addEventListener('click', () => { codexBtn.blur(); onOpenCodex(); });

  controls.append(speedGroup, muteBtn, pauseBtn, codexBtn);
  topRight.append(vitalsGrid, divider, controls);
  top.append(topLeft, topCenter, topRight);

  // ---------------- BOTTOM BAR ----------------
  const bot = el('div', 'hud-bot');
  const recruitStrip = el('div', 'recruit-strip');
  const cards = {};

  DEFENDER_ORDER.forEach((type) => {
    const cfg = DEFENDERS[type];
    const btn = el('button', 'recruit-card affordable');
    btn.type = 'button';
    btn.dataset.type = type;

    const portrait = el('canvas', 'recruit-portrait');
    paintPortraitCanvas(portrait, type, 34);

    const info = el('div', 'recruit-info');
    const topR = el('div', 'recruit-top');
    const nameEl = el('span', 'recruit-name', cfg.name);
    const keyEl = el('span', 'recruit-key', cfg.hotkey);
    topR.append(nameEl, keyEl);

    const subR = el('div', 'recruit-sub');
    const costEl = el('span', 'recruit-cost', `${cfg.cost}g`);
    const roleEl = el('span', 'recruit-role', ROLE_SHORT[type] || (cfg.ranged ? 'RANGED' : 'MELEE'));
    subR.append(costEl, roleEl);

    const progEl = el('div', 'recruit-progress');
    info.append(topR, subR);
    btn.append(portrait, info, progEl);

    btn.addEventListener('click', () => { btn.blur(); onStation(type); });
    btn.addEventListener('mouseenter', () => onHoverUnit(type));
    btn.addEventListener('mouseleave', () => onHoverUnit(null));

    recruitStrip.appendChild(btn);
    cards[type] = { btn, progEl };
  });

  // Commander aura panel
  const auraCard = el('div', 'aura-card');
  const auraHead = el('div', 'aura-head');
  const auraTitle = el('span', 'aura-title');
  auraTitle.insertAdjacentHTML('beforeend', SVG_BANNER);
  auraTitle.appendChild(document.createTextNode("COMMANDER'S AURA"));
  const auraCount = el('span', 'aura-count', '0/0');
  auraHead.append(auraTitle, auraCount);

  const auraMeter = el('div', 'meter aura-meter');
  const auraFill = el('div', 'meter-fill');
  auraMeter.appendChild(auraFill);
  const auraSub = el('div', 'aura-sub', '+20% ATK · +20% GOLD');
  auraCard.append(auraHead, auraMeter, auraSub);

  // Clean keyboard hints
  const hints = el('div', 'hud-hints');
  const h1 = el('div', 'hint-row');
  h1.innerHTML = '<span><kbd>WASD</kbd> Move</span><span><kbd>1-5</kbd> Station</span><span><kbd>Shift</kbd> Ranges</span>';
  const h2 = el('div', 'hint-row');
  h2.innerHTML = '<span><kbd>[ ]</kbd> Speed</span><span><kbd>C</kbd> Codex</span><span><kbd>P</kbd> Pause</span><span><kbd>M</kbd> Mute</span><span><kbd>G</kbd> Debug</span>';
  hints.append(h1, h2);

  bot.append(recruitStrip, auraCard, hints);

  // ---------------- FLOATING HUD LAYERS ----------------
  const tooltip = el('div', 'hud-tooltip hidden');
  tooltip.id = 'hudTooltip';
  const ttHead = el('div', 'tt-head');
  const ttName = el('span');
  const ttCost = el('span');
  ttHead.append(ttName, ttCost);
  const ttStats = el('div', 'tt-stats');
  const ttDesc = el('div', 'tt-desc');
  tooltip.append(ttHead, ttStats, ttDesc);

  const surgeBanner = el('div', 'hud-surge-banner hidden');
  surgeBanner.id = 'hudSurgeBanner';

  const toastEl = el('div', 'hud-toast hidden');
  toastEl.id = 'hudToast';
  const toastTitle = el('div', 'toast-title');
  const toastSub = el('div', 'toast-sub');
  toastEl.append(toastTitle, toastSub);

  const debugEl = el('div', 'hud-debug hidden');
  debugEl.id = 'hudDebug';

  // Warlord speech bubble (barks)
  const barkEl = el('div', 'hud-bark hidden');
  const barkWho = el('div', 'bark-who');
  const barkText = el('div', 'bark-text');
  barkEl.append(barkWho, barkText);

  rootEl.append(top, bot, tooltip, surgeBanner, toastEl, barkEl, debugEl);

  refs = {
    warlordLabel, threatFill, surgePill,
    personaRow, personaLabel, personaFill, barkEl, barkWho, barkText,
    clockVal, clockSub, timelineFill, timelineNodes, timelineNext,
    keepFill, keepHpVal, wallPctVal, breachChip,
    goldVal, defCountVal, cmdrFill, cmdrDownVal,
    moraleRow: row3, moraleBar, moraleFill, moraleSegs, moraleVal,
    speedBtns, muteBtn, pauseBtn,
    cards, auraCount, auraFill, auraSub,
    tooltip, ttName, ttCost, ttStats, ttDesc,
    surgeBanner, toastEl, toastTitle, toastSub, debugEl,
  };
}

export function setHudVisible(visible) {
  if (!rootEl) return;
  rootEl.classList.toggle('hidden', !visible);
}

// Morale bar: shown while the Morale rule is on. The fill is the applied morale (it eases one
// step per MORALE.stepS seconds in the sim); the segment of the target step lights up.
function updateMorale(g) {
  const on = !!(g.rules && g.rules.morale && g.moraleMax);
  if (prev.moraleOn !== on) {
    prev.moraleOn = on;
    refs.moraleRow.classList.toggle('hidden', !on);
  }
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
  const cls = `morale-bar${shown / max < 0.34 ? ' low' : ''}${target === 0 ? ' zero' : ''}`;
  if (prev.moraleCls !== cls) { prev.moraleCls = cls; refs.moraleBar.className = cls; }
  const dmgUp = Math.round(MORALE.dmg * (1 - shown / max) * 100);
  setText('moraleVal', refs.moraleVal, `${target}/${max}${dmgUp ? ` · +${dmgUp}% DMG` : ''}`);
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
    node.style[prop] = val;
  }
}

export function updateHud(g, uiState = {}) {
  if (!refs || !g) return;

  updateMorale(g);

  // Warlord + threat
  const short = (g.directorMeta && g.directorMeta.short) || (g.directorId === 'vesper' ? 'VESPER' : 'IRONMAW');
  setText('warlord', refs.warlordLabel, `${short} · THREAT`);

  const meter = g.director.personaMeter ? g.director.personaMeter() : null;
  if (meter) {
    if (prev.personaShow !== true) {
      prev.personaShow = true;
      refs.personaRow.classList.remove('hidden');
      refs.personaRow.classList.toggle('nerve', !['RAGE', 'SOULS', 'OUTRAGE', 'GRACE', 'APPLAUSE', 'GRUDGES', 'POWDER', 'GLORY'].includes(meter.label));
      refs.personaRow.classList.toggle('grace', meter.label === 'GRACE' || meter.label === 'APPLAUSE');
      refs.personaRow.classList.toggle('souls', meter.label === 'SOULS');
    }
    setText('personaLbl', refs.personaLabel, meter.label);
    setStyle('personaW', refs.personaFill, 'width', `${Math.round(clamp(meter.pct, 0, 1) * 100)}%`);
    const hot = meter.hot ? 'persona-fill hot' : 'persona-fill';
    if (prev.personaHot !== hot) {
      prev.personaHot = hot;
      refs.personaFill.className = hot;
    }
  } else if (prev.personaShow !== false) {
    prev.personaShow = false;
    refs.personaRow.classList.add('hidden');
  }

  if (g.bark) {
    const b = g.bark;
    const alpha = Math.min(clamp((b.max - b.t) / 0.18, 0, 1), clamp(b.t / 0.5, 0, 1)).toFixed(2);
    if (prev.barkShow !== true) {
      prev.barkShow = true;
      refs.barkEl.classList.remove('hidden');
    }
    setText('barkWho', refs.barkWho, (g.directorMeta && g.directorMeta.name) || 'Warlord');
    setText('barkText', refs.barkText, `“${b.text}”`);
    const cls = `hud-bark mood-${b.mood || 'normal'}${g.faction && g.faction !== 'human' ? ` ${g.faction}` : ''}`;
    if (prev.barkCls !== cls) {
      prev.barkCls = cls;
      refs.barkEl.className = cls;
    }
    setStyle('barkAlpha', refs.barkEl, 'opacity', alpha);
  } else if (prev.barkShow !== false) {
    prev.barkShow = false;
    prev.barkCls = null;
    refs.barkEl.classList.add('hidden');
  }
  const threatPct = `${Math.round(clamp(g.director.threat(), 0, 1) * 100)}%`;
  setStyle('threatW', refs.threatFill, 'width', threatPct);

  // Surge pill & unified incoming banner
  const warn = g.surgeWarn;
  const badge = g.surgeBadge;
  if (warn) {
    const label = `INCOMING · ${warn.name.toUpperCase()} · ${warn.t.toFixed(1)}s`;
    if (prev.pillMode !== 'incoming') {
      prev.pillMode = 'incoming';
      refs.surgePill.className = 'surge-pill incoming';
    }
    setText('pillTxt', refs.surgePill, label);

    const sides = (warn.sides || []).join(' · ');
    const bannerTxt = `${warn.name.toUpperCase()} INCOMING · ${warn.t.toFixed(1)}s` + (sides ? `  [FLANKS: ${sides}]` : '');
    if (prev.bannerOpen !== true) {
      prev.bannerOpen = true;
      refs.surgeBanner.classList.remove('hidden');
    }
    setText('bannerTxt', refs.surgeBanner, bannerTxt);
  } else if (badge) {
    if (prev.pillMode !== 'active') {
      prev.pillMode = 'active';
      refs.surgePill.className = 'surge-pill active';
    }
    setText('pillTxt', refs.surgePill, `SURGE · ${badge.name.toUpperCase()}`);
    if (prev.bannerOpen !== false) {
      prev.bannerOpen = false;
      refs.surgeBanner.classList.add('hidden');
    }
  } else {
    if (prev.pillMode !== 'none') {
      prev.pillMode = 'none';
      refs.surgePill.className = 'surge-pill hidden';
    }
    if (prev.bannerOpen !== false) {
      prev.bannerOpen = false;
      refs.surgeBanner.classList.add('hidden');
    }
  }

  // Countdown clock to the final wave (real time at normal speed: 5:00) -> Clear Field attacker counter
  const inClearPhase = g.time >= FINAL_WAVE_SECONDS;
  setText('clock', refs.clockVal, g.routing ? 'ROUTING!' : inClearPhase ? `${g.remainingAttackers || 0} LEFT` : fmtClock(realSeconds(g.timeLeft))); // real time at normal speed
  setText('clockSub', refs.clockSub, g.routing ? 'VICTORY' : inClearPhase ? `ROUT AT ≤${ROUT_THRESHOLD}` : 'FINAL WAVE');
  const urgent = inClearPhase || realSeconds(g.timeLeft) <= 30;
  if (prev.urgent !== urgent) {
    prev.urgent = urgent;
    refs.clockVal.classList.toggle('urgent', urgent);
  }
  const timePct = `${(clamp(g.time / FINAL_WAVE_SECONDS, 0, 1) * 100).toFixed(2)}%`;
  setStyle('tlFill', refs.timelineFill, 'width', timePct);

  let nextSurge = null;
  for (let i = 0; i < refs.timelineNodes.length; i++) {
    const node = refs.timelineNodes[i];
    const s = g.director.surges[i];
    if (!s) continue;
    const leftPct = `${((s.at / FINAL_WAVE_SECONDS) * 100).toFixed(1)}%`;
    setStyle(`tlLeft${i}`, node, 'left', leftPct);
    const title = `${s.name} (${fmtClock(realSeconds(s.at))} elapsed)`;
    if (prev[`tlTitle${i}`] !== title) {
      prev[`tlTitle${i}`] = title;
      node.title = title;
    }
    const state = s.launched ? 'launched' : s.telegraphed ? 'telegraphed' : 'upcoming';
    if (prev[`tlState${i}`] !== state) {
      prev[`tlState${i}`] = state;
      node.className = `timeline-node ${state}`;
    }
    if (!s.launched && !nextSurge) nextSurge = s;
  }

  let nextTxt = 'HOLD UNTIL THE FINAL WAVE';
  if (g.routing) {
    nextTxt = 'ENEMY ARMY ROUTING!';
  } else if (inClearPhase) {
    nextTxt = (g.director && g.director.spawningComplete && !g.director.spawningComplete())
      ? 'FINAL WAVE DEPLOYING...'
      : `BREAK THE ASSAULT (${g.remainingAttackers || 0} LEFT · ROUT AT ≤${ROUT_THRESHOLD})`;
  } else if (warn) {
    nextTxt = `INBOUND · ${warn.name.toUpperCase()}`;
  } else if (nextSurge) {
    const rem = Math.max(0, nextSurge.at - g.time);
    nextTxt = `${nextSurge.name.toUpperCase()} · ${fmtClock(realSeconds(rem))}`;
  }
  setText('tlNext', refs.timelineNext, nextTxt);

  // Vitals
  const keepPct = clamp(g.keepHp / g.keepMaxHp, 0, 1);
  setStyle('keepW', refs.keepFill, 'width', `${(keepPct * 100).toFixed(1)}%`);
  const keepColor = keepPct > 0.5 ? '#79c96a' : keepPct > 0.25 ? '#e8a838' : '#d9483b';
  setStyle('keepCol', refs.keepFill, 'background', keepColor);
  setText('keepHp', refs.keepHpVal, `${Math.ceil(g.keepHp)}`);

  const wallSum = Object.values(g.segmentHp).reduce((a, v) => a + v, 0);
  const wallMax = g.castle.segments.reduce((a, s) => a + s.maxHp, 0);
  const wallPct = wallMax > 0 ? Math.round((wallSum / wallMax) * 100) : 0;
  setText('wallPct', refs.wallPctVal, `${wallPct}%`);
  const wallCol = wallPct > 50 ? '#f0e8d6' : wallPct > 25 ? '#e8a838' : '#e8735c';
  setStyle('wallCol', refs.wallPctVal, 'color', wallCol);

  const breaches = g.breached.size;
  if (breaches > 0) {
    if (prev.breachShow !== true) {
      prev.breachShow = true;
      refs.breachChip.classList.remove('hidden');
    }
    setText('breachTxt', refs.breachChip, `${breaches} BREACH${breaches > 1 ? 'ES' : ''}`);
  } else if (prev.breachShow !== false) {
    prev.breachShow = false;
    refs.breachChip.classList.add('hidden');
  }

  setText('gold', refs.goldVal, `${fmtGold(g.gold)}g`);
  setText('defs', refs.defCountVal, `${g.defenders.length}`);

  const c = g.commander;
  const cmdPct = c.dead ? 0 : clamp(c.hp / c.maxHp, 0, 1);
  setStyle('cmdrW', refs.cmdrFill, 'width', `${(cmdPct * 100).toFixed(1)}%`);
  setStyle('cmdrCol', refs.cmdrFill, 'background', c.dead ? '#5a4a3a' : '#6fa8dc');
  if (c.dead) {
    if (prev.cmdrDown !== true) {
      prev.cmdrDown = true;
      refs.cmdrDownVal.classList.remove('hidden');
    }
    setText('cmdrDownTxt', refs.cmdrDownVal, `${Math.ceil(c.respawnT)}s`);
  } else if (prev.cmdrDown !== false) {
    prev.cmdrDown = false;
    refs.cmdrDownVal.classList.add('hidden');
  }

  // Controls state
  const curSpd = uiState.speed ?? 1;
  refs.speedBtns.forEach((b) => {
    const active = Number(b.dataset.speed) === curSpd;
    const k = `spd${b.dataset.speed}`;
    if (prev[k] !== active) {
      prev[k] = active;
      b.classList.toggle('active', active);
    }
  });
  const muted = !!g.muted;
  if (prev.muted !== muted) {
    prev.muted = muted;
    refs.muteBtn.classList.toggle('active', muted);
    refs.muteBtn.textContent = muted ? 'OFF' : 'SND';
  }
  const paused = !!uiState.paused;
  if (prev.paused !== paused) {
    prev.paused = paused;
    refs.pauseBtn.classList.toggle('active', paused);
    refs.pauseBtn.textContent = paused ? '▶' : 'II';
  }

  // Recruit cards
  const playing = g.phase === 'playing';
  DEFENDER_ORDER.forEach((type) => {
    const cfg = DEFENDERS[type];
    const card = refs.cards[type];
    const afford = g.gold >= cfg.cost;
    const cls = `recruit-card ${afford ? 'affordable' : 'unaffordable'}${playing ? '' : ' disabled'}`;
    if (prev[`cardCls${type}`] !== cls) {
      prev[`cardCls${type}`] = cls;
      card.btn.className = cls;
    }
    const pct = afford ? '0%' : `${Math.round(clamp(g.gold / cfg.cost, 0, 1) * 100)}%`;
    setStyle(`cardProg${type}`, card.progEl, 'width', pct);
  });

  // Commander Aura panel
  const totalLive = g.defenders.filter((d) => d.state !== 'death').length;
  const buffedCount = g.defenders.filter((d) => d.buffed && d.state !== 'death').length;
  setText('auraCnt', refs.auraCount, `${buffedCount}/${totalLive}`);
  const auraPct = totalLive > 0 ? Math.min(1, buffedCount / totalLive) : 0;
  setStyle('auraW', refs.auraFill, 'width', `${(auraPct * 100).toFixed(1)}%`);

  // Recruit tooltip
  const hoverType = uiState.hoverUnitType;
  if (hoverType && DEFENDERS[hoverType] && g.phase === 'playing') {
    const cfg = DEFENDERS[hoverType];
    if (prev.ttShow !== true) {
      prev.ttShow = true;
      refs.tooltip.classList.remove('hidden');
    }
    if (prev.ttType !== hoverType) {
      prev.ttType = hoverType;
      refs.ttName.textContent = `[${cfg.hotkey}] ${cfg.name}`;
      refs.ttCost.textContent = `${cfg.cost}g`;
      refs.ttStats.textContent = `HP ${cfg.hp} · DMG ${cfg.dmg} · RNG ${cfg.ranged ? `${cfg.range}px` : 'Melee'} · ${cfg.atkDur.toFixed(2)}s`;
      refs.ttDesc.textContent = cfg.blurb;

      const btn = refs.cards[hoverType].btn;
      const rootRect = rootEl.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const frameW = rootRect.width || 1280;
      const btnCenter = (btnRect.left - rootRect.left) + btnRect.width * 0.5;
      const tipW = refs.tooltip.offsetWidth || (frameW * (17.5 / 80));
      const minX = 10;
      const maxX = Math.max(minX, frameW - tipW - 10);
      refs.tooltip.style.left = `${Math.round(clamp(btnCenter - tipW * 0.5, minX, maxX))}px`;
    }
  } else if (prev.ttShow !== false) {
    prev.ttShow = false;
    prev.ttType = null;
    refs.tooltip.classList.add('hidden');
  }

  // Toast
  if (g.toast) {
    const t = g.toast;
    const fadeIn = clamp((t.max - t.t) / 0.14, 0, 1);
    const fadeOut = clamp(t.t / 0.4, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut).toFixed(2);
    if (prev.toastShow !== true) {
      prev.toastShow = true;
      refs.toastEl.classList.remove('hidden');
    }
    const shifted = !!warn;
    if (prev.toastShift !== shifted) {
      prev.toastShift = shifted;
      refs.toastEl.classList.toggle('shifted', shifted);
    }
    setText('toastTitle', refs.toastTitle, t.text);
    setText('toastSub', refs.toastSub, t.sub || '');
    setStyle('toastCol', refs.toastTitle, 'color', t.color || '#f0ca72');
    setStyle('toastBorder', refs.toastEl, 'borderColor', t.color || '#f0ca72');
    setStyle('toastAlpha', refs.toastEl, 'opacity', alpha);
  } else if (prev.toastShow !== false) {
    prev.toastShow = false;
    refs.toastEl.classList.add('hidden');
  }

  // Debug overlay
  if (g.debug) {
    const text = [
      `castle ${g.castleId} · ${g.difficultyId} · ${g.directorId} · ${g.phase} · ${curSpd}x`,
      `cmdr ${g.commander.x.toFixed(0)},${g.commander.y.toFixed(0)} L${g.commander.layer} zone ${g.commander.zoneId || '-'} flips/s ${(g.flipLog.length / 1.2).toFixed(2)}`,
      `defenders ${g.defenders.length} · invaders ${g.invaders.length} · sieges ${g.sieges.length} · shots ${g.projectiles.length}`,
      `keep ${Math.ceil(g.keepHp)}/${g.keepMaxHp} · breaches [${[...g.breached].join(', ')}]`,
      `surges ${g.director.launchedCount}/4 · trickle ${g.director.trickleCount} · pending ${g.director.pending.length}`,
      `fps ${g.fps || 0} · res ${g.resPct ?? 100}% (max ${g.resMaxPct ?? 100}%) · pace ${Math.round((g.worldPace ?? 1) * 100)}% · particles ${g.fx.particles.length} · popups ${g.fx.popups.length}`,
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

export function drawHud() { /* no-op backward compatibility stub; DOM HUD is updated via updateHud() */ }

export { MATCH_SECONDS };
