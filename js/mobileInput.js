// js/mobileInput.js
// Unified mobile touch controller for Keep & Rampart:
//   - Quick tap on battlefield -> Smart dual-layer A* Tap-to-Move (snaps to towers, ramparts, ladders, breaches)
//   - Touch & drag on battlefield -> Instant seamless Floating Virtual Thumbstick
//   - Two-finger pinch -> Optional smooth 1.0x–1.8x Tactical Zoom & Pan
//   - Recruit cards -> Quick Tap (instant station), Hold (tooltip + range/zone preview), Drag onto map (Walk & Post)
//   - Castle Mini-Plan tap -> Quick-jump Commander straight to that front

import {
  WORLD_W, WORLD_H, isOnRampartSurface, isOnCourtyardFloor, getKeeps,
} from './castles.js';
import { inGap } from './sim/holdGap.js';
import { floorOf } from './sim/movement.js';
import { onWallTop, struckOnes } from './sim/state.js';
import { clamp, dist, pointInRectPad, nearestPointOnRect } from './utils.js';

export function detectMobileMode() {
  try {
    const q = new URLSearchParams(location.search).get('mobile');
    if (q === '1' || q === 'true') return true;
    if (q === '0' || q === 'false') return false;
    const t = new URLSearchParams(location.search).get('tablet');
    if (t === '1' || t === 'true') return true;
  } catch (e) { /* ignore */ }
  const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const small = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) <= 560;
  return !!(coarse || small);
}

export function detectTabletMode() {
  try {
    const t = new URLSearchParams(location.search).get('tablet');
    if (t === '1' || t === 'true') return true;
    if (t === '0' || t === 'false') return false;
  } catch (e) { /* ignore */ }
  return detectMobileMode() && typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) >= 600;
}

export function haptic(pattern = 10) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ }
}

export const HAPTIC_OK = 12;
export const HAPTIC_ERR = [28, 45, 38];

/** Clamps camera pan so the 1280x720 world always fills the viewport at zoom >= 1. */
export function clampCamera(cam) {
  cam.zoom = clamp(cam.zoom || 1, 1, 1.85);
  if (cam.zoom <= 1.03) {
    cam.zoom = 1;
    cam.panX = WORLD_W * 0.5;
    cam.panY = WORLD_H * 0.5;
    return cam;
  }
  const halfW = (WORLD_W * 0.5) / cam.zoom;
  const halfH = (WORLD_H * 0.5) / cam.zoom;
  cam.panX = clamp(cam.panX, halfW, WORLD_W - halfW);
  cam.panY = clamp(cam.panY, halfH, WORLD_H - halfH);
  return cam;
}

/** Maps browser client coordinates to 1280x720 world coordinates, respecting zoom/pan. */
export function clientToWorld(cv, clientX, clientY, cam) {
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return { x: WORLD_W * 0.5, y: WORLD_H * 0.5, inside: false };
  const nx = (clientX - r.left) / r.width;
  const ny = (clientY - r.top) / r.height;
  const inside = nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1;
  const z = (cam && cam.zoom) || 1;
  const px = (cam && cam.panX) ?? WORLD_W * 0.5;
  const py = (cam && cam.panY) ?? WORLD_H * 0.5;
  const vx = (nx - 0.5) * (WORLD_W / z) + px;
  const vy = (ny - 0.5) * (WORLD_H / z) + py;
  return { x: clamp(vx, 0, WORLD_W), y: clamp(vy, 0, WORLD_H), inside };
}

/** Finds nearest point on a rampart rectangle inset so it is safely walkable on layer 1. */
function clampToRampart(castle, x, y, breached) {
  let best = null, bestD = Infinity;
  for (const r of castle.ramparts || []) {
    const pad = 10;
    const cx = clamp(x, r.x + pad, r.x + r.w - pad);
    const cy = clamp(y, r.y + pad, r.y + r.h - pad);
    if (!isOnRampartSurface(castle, cx, cy, breached, 5)) continue;
    const d = dist(x, y, cx, cy);
    if (d < bestD) { bestD = d; best = { x: cx, y: cy }; }
  }
  if (best) return best;
  // Fallback: sample near rampart segments
  for (const r of castle.ramparts || []) {
    const horiz = r.w >= r.h;
    const len = horiz ? r.w : r.h;
    for (let s = 12; s <= len - 12; s += 16) {
      const px = horiz ? r.x + s : r.x + r.w * 0.5;
      const py = horiz ? r.y + r.h * 0.5 : r.y + s;
      if (!isOnRampartSurface(castle, px, py, breached, 5)) continue;
      const d = dist(x, y, px, py);
      if (d < bestD) { bestD = d; best = { x: px, y: py }; }
    }
  }
  return best;
}

/**
 * Smart tap-target resolver: turns any tap on the 1280x720 battlefield into an exact,
 * walkable Commander target on the right elevation layer (0 = courtyard, 1 = ramparts/towers).
 */
export function resolveTapTarget(g, wx, wy) {
  const c = g.castle;

  // 1. Docked wall-top siege engine (ladder, siege tower, root) -> chop its rampart top!
  let bestSiege = null, bestSiegeD = 40;
  for (const s of struckOnes(g)) {
    if (s.state !== 'docked' || s.remove || !onWallTop(s) || s.rampartX === undefined) continue;
    const d = Math.min(dist(wx, wy, s.rampartX, s.rampartY), dist(wx, wy, s.x, s.y));
    if (d < bestSiegeD) { bestSiegeD = d; bestSiege = s; }
  }
  if (bestSiege) {
    return { x: bestSiege.rampartX, y: bestSiege.rampartY, layer: 1, kind: 'siege', label: 'Chop engine' };
  }

  // 2. Watchtower -> snap cleanly to tower deck center (grants range bonus & plants Lady Marshal banners)
  let bestTower = null, bestTowerD = Infinity;
  for (const tw of c.towers || []) {
    const d = dist(wx, wy, tw.x, tw.y);
    if (d <= tw.r + 14 && d < bestTowerD && isOnRampartSurface(c, tw.x, tw.y, g.breached, 5)) {
      bestTowerD = d;
      bestTower = tw;
    }
  }
  if (bestTower) {
    return { x: bestTower.x, y: bestTower.y, layer: 1, kind: 'tower', label: bestTower.name };
  }

  // 3. Breached wall segment -> snap into breach gap (layer 0) to hold gap for masons
  if (g.breached && g.breached.size) {
    const cmdFloor = floorOf(g, g.commander);
    for (const seg of c.segments) {
      if (!g.breached.has(seg.id)) continue;
      if (inGap(seg, wx, wy, 20)) {
        const gx = seg.x + seg.w * 0.5;
        const gy = seg.y + seg.h * 0.5;
        if (isOnCourtyardFloor(cmdFloor, gx, gy, 8)) return { x: gx, y: gy, layer: 0, kind: 'breach', label: 'Hold breach' };
        if (seg.entryPoint && isOnCourtyardFloor(cmdFloor, seg.entryPoint.x, seg.entryPoint.y, 8)) {
          return { x: seg.entryPoint.x, y: seg.entryPoint.y, layer: 0, kind: 'breach', label: 'Hold breach' };
        }
      }
    }
  }

  // 4. Intact rampart surface (with slight edge forgiveness)
  if (isOnRampartSurface(c, wx, wy, g.breached, 3)) {
    return { x: wx, y: wy, layer: 1, kind: 'rampart' };
  }
  for (const r of c.ramparts || []) {
    if (pointInRectPad(wx, wy, r, 12)) {
      const pt = nearestPointOnRect(wx, wy, { x: r.x + 10, y: r.y + 10, w: Math.max(1, r.w - 20), h: Math.max(1, r.h - 20) });
      if (isOnRampartSurface(c, pt.x, pt.y, g.breached, 5)) {
        return { x: pt.x, y: pt.y, layer: 1, kind: 'rampart' };
      }
    }
  }

  // 5. Courtyard floor
  if (isOnCourtyardFloor(c, wx, wy, 6)) {
    return { x: wx, y: wy, layer: 0, kind: 'yard' };
  }

  // 6. Tapped on a Keep -> go to its muster door
  for (const k of getKeeps(c)) {
    if (pointInRectPad(wx, wy, k, 8)) {
      return { x: k.door.x, y: k.door.y, layer: 0, kind: 'yard' };
    }
  }

  // 7. Tapped outside the castle (e.g., on approaching invaders or a ram) -> run to nearest wall/breach facing them!
  let bestSeg = null, bestSegD = Infinity;
  for (const seg of c.segments) {
    const d = dist(wx, wy, seg.x + seg.w * 0.5, seg.y + seg.h * 0.5);
    if (d < bestSegD) { bestSegD = d; bestSeg = seg; }
  }
  if (bestSeg) {
    if (g.breached && g.breached.has(bestSeg.id)) {
      const pt = bestSeg.entryPoint || { x: bestSeg.x + bestSeg.w * 0.5, y: bestSeg.y + bestSeg.h * 0.5 };
      if (isOnCourtyardFloor(c, pt.x, pt.y, 8)) return { x: pt.x, y: pt.y, layer: 0, kind: 'breach', label: 'Hold breach' };
    } else {
      const rPt = clampToRampart(c, wx, wy, g.breached);
      if (rPt) return { x: rPt.x, y: rPt.y, layer: 1, kind: 'rampart' };
    }
  }

  const fallback = clampToRampart(c, wx, wy, g.breached);
  return fallback ? { x: fallback.x, y: fallback.y, layer: 1, kind: 'rampart' } : null;
}

/**
 * Installs unified mobile touch handlers on the canvas and HUD.
 * Returns state readers (`stick`, `camera`, `dragPreview`) and lifecycle helpers.
 */
export function createMobileController(opts) {
  const {
    cv,
    getGame,
    isPlaying,
    onUnlockAudio,
    onTapTarget,
    onStation,
    onDragPost,
    onInspect,
    onRedraw,
    onZoomChange,
  } = opts;

  const cam = { zoom: 1, panX: WORLD_W * 0.5, panY: WORLD_H * 0.5 };
  const stick = { active: false, sx: 0, sy: 0, x: 0, y: 0, ax: 0, ay: 0 };
  const ripples = []; // { x, y, t0, color } ground tap feedback ripples
  let dragPreview = null; // { type, x, y, layer, kind, clientX, clientY, cancel }
  let activePointers = new Map();
  let primaryId = null;
  let primaryStart = null; // { sx, sy, t, mode: 'pending' | 'stick' }
  let pinchStart = null;
  let lastThreatPips = []; // screen-space threat pips when zoomed: { sx, sy, wx, wy, layer }

  const STICK_DEADZONE = 13;
  const STICK_MAX_R = 46;

  function addRipple(x, y, color = '#eebd57') {
    ripples.push({ x, y, t0: performance.now(), color });
    if (ripples.length > 6) ripples.shift();
  }

  function panTo(wx, wy) {
    if (cam.zoom <= 1.03) return;
    cam.panX = wx;
    cam.panY = wy;
    clampCamera(cam);
    onRedraw?.();
  }

  function clearStick() {
    stick.active = false;
    stick.ax = 0;
    stick.ay = 0;
  }

  function resetCamera() {
    cam.zoom = 1;
    cam.panX = WORLD_W * 0.5;
    cam.panY = WORLD_H * 0.5;
    onZoomChange?.(cam.zoom);
    onRedraw?.();
  }

  // ---- Battlefield Canvas Touch (Tap-to-Move + Floating Thumbstick + Pinch-Zoom)
  cv.addEventListener('pointerdown', (e) => {
    if (!document.documentElement.classList.contains('mobile-ui')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    onUnlockAudio?.();
    if (!isPlaying()) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      primaryId = e.pointerId;
      primaryStart = { sx: e.clientX, sy: e.clientY, t: performance.now(), mode: 'pending' };
      pinchStart = null;
    } else if (activePointers.size === 2) {
      // Transition cleanly into two-finger pinch-zoom / pan
      clearStick();
      primaryId = null;
      primaryStart = null;
      const pts = [...activePointers.values()];
      pinchStart = {
        dist: Math.max(20, dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y)),
        midX: (pts[0].x + pts[1].x) * 0.5,
        midY: (pts[0].y + pts[1].y) * 0.5,
        zoom: cam.zoom,
        panX: cam.panX,
        panY: cam.panY,
      };
      onRedraw?.();
    }
  }, { passive: false });

  cv.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    e.preventDefault();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchStart && activePointers.size >= 2) {
      const pts = [...activePointers.values()];
      const curD = Math.max(20, dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y));
      const curMidX = (pts[0].x + pts[1].x) * 0.5;
      const curMidY = (pts[0].y + pts[1].y) * 0.5;
      const r = cv.getBoundingClientRect();
      cam.zoom = clamp(pinchStart.zoom * (curD / pinchStart.dist), 1, 1.85);
      const scaleX = (WORLD_W / cam.zoom) / Math.max(1, r.width);
      const scaleY = (WORLD_H / cam.zoom) / Math.max(1, r.height);
      cam.panX = pinchStart.panX - (curMidX - pinchStart.midX) * scaleX;
      cam.panY = pinchStart.panY - (curMidY - pinchStart.midY) * scaleY;
      clampCamera(cam);
      onZoomChange?.(cam.zoom);
      onRedraw?.();
      return;
    }

    if (e.pointerId === primaryId && primaryStart) {
      const dx = e.clientX - primaryStart.sx;
      const dy = e.clientY - primaryStart.sy;
      const d = Math.hypot(dx, dy);
      if (primaryStart.mode === 'pending' && d >= STICK_DEADZONE) {
        primaryStart.mode = 'stick';
        stick.active = true;
        stick.sx = primaryStart.sx;
        stick.sy = primaryStart.sy;
      }
      if (primaryStart.mode === 'stick') {
        const clamped = Math.min(d, STICK_MAX_R);
        const nx = d > 0 ? dx / d : 0;
        const ny = d > 0 ? dy / d : 0;
        const norm = clamp((d - 6) / (STICK_MAX_R - 6), 0, 1);
        stick.x = stick.sx + nx * clamped;
        stick.y = stick.sy + ny * clamped;
        stick.ax = nx * norm;
        stick.ay = ny * norm;
        onRedraw?.();
      }
    }
  }, { passive: false });

  function finishCanvasPointer(e, canceled = false) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);

    if (e.pointerId === primaryId && primaryStart) {
      if (!canceled && primaryStart.mode === 'pending' && isPlaying()) {
        const g = getGame();
        if (g) {
          // Check zoomed off-screen threat pips first: tapping one pans straight to that front!
          const hitPip = cam.zoom > 1.04 && lastThreatPips.find((p) => dist(e.clientX, e.clientY, p.sx, p.sy) <= 28);
          if (hitPip) {
            haptic(10);
            panTo(hitPip.wx, hitPip.wy);
            const target = resolveTapTarget(g, hitPip.wx, hitPip.wy);
            if (target) {
              addRipple(target.x, target.y, '#ff6a4a');
              onTapTarget?.(target);
            }
          } else {
            const w = clientToWorld(cv, e.clientX, e.clientY, cam);
            const target = resolveTapTarget(g, w.x, w.y);
            if (target) {
              haptic(8);
              addRipple(target.x, target.y, target.kind === 'breach' ? '#7dd3fc' : '#eebd57');
              onTapTarget?.(target);
            }
          }
          onRedraw?.();
        }
      }
      clearStick();
      primaryId = null;
      primaryStart = null;
      onRedraw?.();
    }
    if (activePointers.size < 2) pinchStart = null;
  }

  cv.addEventListener('pointerup', (e) => finishCanvasPointer(e, false));
  cv.addEventListener('pointercancel', (e) => finishCanvasPointer(e, true));

  // ---- Recruit Card Gestures: Tap -> Instant Station | Hold -> Inspect | Drag -> Walk & Post
  let cardState = null; // { id, type, el, sx, sy, mode: 'tap'|'inspect'|'drag', timer }
  let suppressNextClickAt = 0;

  function clearCardState() {
    if (!cardState) return;
    clearTimeout(cardState.timer);
    cardState.el?.classList.remove('dragging', 'inspecting');
    cardState = null;
    if (dragPreview) {
      dragPreview = null;
      onRedraw?.();
    }
    onInspect?.(null);
  }

  function bindRecruitCard(btn, type) {
    btn.addEventListener('pointerdown', (e) => {
      if (!document.documentElement.classList.contains('mobile-ui')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      onUnlockAudio?.();
      if (!isPlaying()) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      clearCardState();
      const st = {
        id: e.pointerId,
        type,
        el: btn,
        sx: e.clientX,
        sy: e.clientY,
        mode: 'tap',
        timer: setTimeout(() => {
          if (cardState !== st || st.mode !== 'tap') return;
          st.mode = 'inspect';
          btn.classList.add('inspecting');
          haptic(6);
          onInspect?.(type);
          onRedraw?.();
        }, 230),
      };
      cardState = st;
    }, { passive: false });

    btn.addEventListener('pointermove', (e) => {
      if (!cardState || cardState.id !== e.pointerId) return;
      const g = getGame();
      if (!g) return;
      const moved = Math.hypot(e.clientX - cardState.sx, e.clientY - cardState.sy);
      const r = cv.getBoundingClientRect();
      const overCanvas = e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8;

      if (moved > 18 && overCanvas) {
        if (cardState.mode !== 'drag') {
          clearTimeout(cardState.timer);
          cardState.mode = 'drag';
          cardState.el.classList.remove('inspecting');
          cardState.el.classList.add('dragging');
          onInspect?.(null);
        }
        // Offset target 34px above the finger so the thumb never hides the tower/spot
        const w = clientToWorld(cv, e.clientX, e.clientY - 34, cam);
        const target = resolveTapTarget(g, w.x, w.y);
        if (target) {
          dragPreview = { type: cardState.type, ...target, clientX: e.clientX, clientY: e.clientY - 34, cancel: false };
          onRedraw?.();
        }
      } else if (cardState.mode === 'drag' && !overCanvas) {
        dragPreview = { type: cardState.type, x: 0, y: 0, layer: 0, cancel: true, clientX: e.clientX, clientY: e.clientY };
        onRedraw?.();
      }
    }, { passive: false });

    const endCard = (e, canceled) => {
      if (!cardState || cardState.id !== e.pointerId) return;
      const st = cardState;
      const preview = dragPreview;
      suppressNextClickAt = performance.now();
      clearCardState();
      if (canceled || !isPlaying()) return;
      if (st.mode === 'drag') {
        if (preview && !preview.cancel) {
          const ok = onDragPost?.(st.type, preview);
          if (ok === false) {
            haptic(HAPTIC_ERR);
            st.el?.classList.remove('rejected');
            void st.el?.offsetWidth;
            st.el?.classList.add('rejected');
            setTimeout(() => st.el?.classList.remove('rejected'), 260);
          } else {
            haptic(HAPTIC_OK);
            addRipple(preview.x, preview.y, '#7dd3fc');
          }
          onRedraw?.();
        }
      } else if (st.mode === 'tap') {
        const ok = onStation?.(st.type);
        if (ok) {
          haptic(HAPTIC_OK);
        } else {
          haptic(HAPTIC_ERR);
          st.el?.classList.remove('rejected');
          void st.el?.offsetWidth;
          st.el?.classList.add('rejected');
          setTimeout(() => st.el?.classList.remove('rejected'), 260);
        }
        onRedraw?.();
      }
      // st.mode === 'inspect' -> safe cancel, 0 gold spent
    };

    btn.addEventListener('pointerup', (e) => endCard(e, false));
    btn.addEventListener('pointercancel', (e) => endCard(e, true));
  }

  function shouldIgnoreClick() {
    return performance.now() - suppressNextClickAt < 400;
  }

  // ---- Castle Mini-Plan Quick-Jump
  function bindMiniPlan(planEl) {
    planEl.addEventListener('pointerdown', (e) => {
      if (!document.documentElement.classList.contains('mobile-ui')) return;
      if (!isPlaying()) return;
      const g = getGame();
      const svg = planEl.querySelector('svg');
      if (!g || !svg) return;
      e.preventDefault();
      e.stopPropagation();
      const vb = svg.viewBox.baseVal;
      const r = svg.getBoundingClientRect();
      if (!r.width || !r.height || !vb.width) return;
      const wx = vb.x + ((e.clientX - r.left) / r.width) * vb.width;
      const wy = vb.y + ((e.clientY - r.top) / r.height) * vb.height;
      const target = resolveTapTarget(g, wx, wy);
      if (target) {
        haptic(8);
        onTapTarget?.(target);
        onRedraw?.();
      }
    }, { passive: false });
  }

  // ---- Wake Lock & Landscape Fullscreen helpers
  let wakeLock = null;
  async function acquireWakeLock() {
    try {
      if (navigator.wakeLock && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { /* unsupported or denied */ }
  }
  function releaseWakeLock() {
    try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch (e) { /* ignore */ }
  }
  async function tryLandscapeFullscreen() {
    if (!document.documentElement.classList.contains('mobile-ui')) return;
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch (e) { /* iOS Safari doesn't support requestFullscreen on iPhone */ }
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch (e) { /* ignore */ }
  }

  return {
    cam,
    stick,
    ripples,
    get dragPreview() { return dragPreview; },
    setThreatPips(list) { lastThreatPips = list || []; },
    addRipple,
    panTo,
    clearAll() { clearStick(); clearCardState(); activePointers.clear(); primaryId = null; primaryStart = null; pinchStart = null; lastThreatPips = []; },
    resetCamera,
    bindRecruitCard,
    bindMiniPlan,
    shouldIgnoreClick,
    acquireWakeLock,
    releaseWakeLock,
    tryLandscapeFullscreen,
  };
}
