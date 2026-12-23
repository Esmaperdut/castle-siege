// The viewer's yardstick (tests/viewer-audit.mjs): only what can be SEEN (positions, legs, blows), both sides, no excuses taken from the
// game's own flags. Fed 5 times a second. Every fault is in unit-seconds, plus a list of the first moment of each.
export const RANGED = /archer|bow|forest_goblin|shaman|maiden|necro|gunner|crew/;
export const W = 5; // samples a second
const near = (seg, u) => { const x = Math.max(seg.x, Math.min(u.x, seg.x + seg.w)), y = Math.max(seg.y, Math.min(u.y, seg.y + seg.h)); return { x, y, d: Math.hypot(x - u.x, y - u.y) }; };
export class Eye {
  constructor({ segments, radius, bounds = [20, 20, 1260, 700] }) { this.segs = segments; this.rad = radius; this.b = bounds; this.H = new Map(); this.sec = {}; this.ev = []; this.us = { a: 0, d: 0 }; this.n = 0; }
  hit(kind, u, t, extra = '') { const h = this.H.get(u.id); if (kind !== 'long wait' && h.any !== t) { h.any = t; this.sec.any = (this.sec.any || 0) + 1 / W; } this.sec[kind] = (this.sec[kind] || 0) + 1 / W; if (kind !== 'long wait') { const bk = `${kind} ${u.side} L${u.layer} ${u.dbg || '-'}${u.side === 'd' ? (u.ranged ? ' bow' : /mason/.test(u.type) ? ' mason' : ' soldier') : ''}`; this.by = this.by || {}; this.by[bk] = (this.by[bk] || 0) + 1 / W; } if (t - (h.last[kind] ?? -99) > 8) this.ev.push({ t: +t.toFixed(1), kind, side: u.side, id: u.id, type: u.type, x: u.x | 0, y: u.y | 0, layer: u.layer, dbg: u.dbg, extra }); h.last[kind] = t; }
  feed(t, us, broken, engines = []) {
    const L = us.filter((u) => u.state !== 'death'); const seen = new Set();
    for (const u of L) { seen.add(u.id); let h = this.H.get(u.id); if (!h) this.H.set(u.id, h = { p: [], last: {}, atk: -99, since: t, ax: u.x, ay: u.y, touch: 0 });
      u.h = h; u.r = this.rad(u); u.ranged = RANGED.test(u.type); h.p.push([u.x, u.y, t, u.layer]); if (h.p.length > 100) h.p.shift(); if (u.atk) h.atk = t;
      if (Math.hypot(u.x - h.ax, u.y - h.ay) > 8 || u.climb || u.carry) { h.ax = u.x; h.ay = u.y; h.since = t; }
      const b = this.b; u.on = u.x > b[0] && u.y > b[1] && u.x < b[2] && u.y < b[3]; u.still = t - h.since; if (!u.on) h.p.length = 0; if (u.flees) h.foeT = t; // (what it did off the map nobody saw; one that runs from something, a lit keg, has its reason)
      u.busy = t - h.atk < 4; u.free = u.on && !u.climb && !u.carry;
      if (u.on) this.us[u.side] += 1 / W; }
    for (const id of this.H.keys()) if (!seen.has(id)) this.H.delete(id);
    const grid = new Map(); const key = (x, y, l) => ((x >> 6) + 40) * 4096 + ((y >> 6) + 40) * 4 + l; for (const u of L) { const k = key(u.x, u.y, u.layer); (grid.get(k) || grid.set(k, []).get(k)).push(u); }
    const around = (u, R, f) => { const c = Math.ceil(R / 64); for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const q of grid.get(key(u.x + i * 64, u.y + j * 64, u.layer)) || []) if (q !== u) { const d = Math.hypot(q.x - u.x, q.y - u.y); if (d <= R) f(q, d); } };
    // crowds: comrades standing within a step of each other
    let nc = 0; const live = []; for (const u of L) { if (u.c != null || !u.free) continue; const c = nc++; live[c] = false; const st = [u]; u.c = c; while (st.length) { const q = st.pop(); if (q.busy || q.still < 3) live[c] = true; around(q, 48, (w, d) => { if (w.c == null && w.side === q.side && w.free && d < q.r + w.r + 10) { w.c = c; st.push(w); } }); } }
    for (const u of L) {
      if (!u.free) continue; const h = u.h, P = h.p, n = P.length;
      // overlaps: bodies clearly drawn inside each other
      around(u, 60, (q, d) => { if (q.id > u.id && q.free && q.side === u.side && d < 0.6 * (u.r + q.r)) this.hit('overlap', u, t, `${q.type} ${d.toFixed(0)}px`); });
      if (n > 1) { const q = P[n - 2]; const v = Math.hypot(u.x - q[0], u.y - q[1]); if (v > 30 * Math.max(1, (t - q[2]) * W) && q[3] === u.layer) this.hit('jump', u, t, v.toFixed(0) + 'px'); }
      if (n > 3 && !u.busy) { const q = P[n - 3]; const v = Math.hypot(u.x - q[0], u.y - q[1]) / (t - q[2]); h.sl = v > 15 && u.state === 'idle' ? (h.sl || 0) + 1 : 0; if (h.sl > 2) this.hit('slides', u, t); } else h.sl = 0;
      if (n > 5) { const q = P[n - 6]; h.wk = u.state === 'walk' ? (h.wk || 0) + 1 : 0; if (h.wk >= 5 && Math.hypot(u.x - q[0], u.y - q[1]) < 3) this.hit('treadmill', u, t); }
      // (a foe close by: being driven back or manoeuvring in a fight is no fault)
      let foeNear = false; around(u, 80, (q) => { if (q.side !== u.side) foeNear = true; }); for (const e of engines) if (Math.hypot(e.x - u.x, e.y - u.y) < 70) foeNear = true; // (or making way for a ram or a tower)
      if (foeNear) h.foeT = t; const calm = t - (h.foeT ?? -99) > 5;
      // nervous: 3+ clear turns back in 3 s without getting anywhere
      if (n > 15 && t - h.atk > 3) { let lx = P[n - 16][0], ly = P[n - 16][1], hx = 0, hy = 0, turns = 0, span = 0; for (let i = n - 15; i < n; i++) { const dx = P[i][0] - lx, dy = P[i][1] - ly, d = Math.hypot(dx, dy); span = Math.max(span, Math.hypot(P[i][0] - P[n - 16][0], P[i][1] - P[n - 16][1])); if (d < 3) continue; if (hx * dx + hy * dy < -0.2 * d) turns++; hx = dx / d; hy = dy / d; lx = P[i][0]; ly = P[i][1]; } if (turns >= 3 && span < 40) this.hit('nervous', u, t, turns + ' turns'); }
      // aimless: walked 70+ px in 5 s and ended up close to where it began, no blow struck
      if (calm && n > 25 && t - h.atk > 5 && P[n - 26][3] === u.layer) { let L5 = 0; for (let i = n - 25; i < n; i++) L5 += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L5 > 70 && Math.hypot(u.x - P[n - 26][0], u.y - P[n - 26][1]) < 0.3 * L5) this.hit('aimless', u, t, L5.toFixed(0) + 'px'); }
      // there and back: walked 50+ px off and came back to the same spot, nothing done
      if (calm && n > 15 && t - (h.last.yoyo ?? -99) > 10) { let far = 0; for (let i = n - 2; i >= 0 && P[i][2] > h.atk + 0.3 && P[i][3] === u.layer; i--) { const d = Math.hypot(P[i][0] - u.x, P[i][1] - u.y); far = Math.max(far, d); if (far > 50 && d < 12) { this.hit('yoyo', u, t, far.toFixed(0) + 'px'); break; } } }
      if (u.side === 'a') {
        if (u.still > 6 && !u.busy && !u.ranged) {
          if (!live[u.c]) this.hit('jam', u, t); else if (u.still > 20) this.hit('long wait', u, t);
          // room ahead: free ground between it and what it is after, wide enough for its body and the gap it keeps
          let g = null, gd = 1e9; for (const s of this.segs) { if (u.layer || broken.has(s.id) || (u.seg !== undefined && u.seg !== s.id)) continue; const q = near(s, u); if (q.d < gd) { gd = q.d; g = q; } } let foe = null; around(u, 160, (q, d) => { if (q.side === 'd' && d - q.r < gd) { gd = d - q.r; g = q; foe = q; } });
          if (g && gd < 150 && (!this.clear || this.clear(u, g))) { const ux = (g.x - u.x) / (gd + (foe ? foe.r : 0) || 1), uy = (g.y - u.y) / (gd + (foe ? foe.r : 0) || 1); let room = gd - u.r; around(u, 160, (q) => { const f = (q.x - u.x) * ux + (q.y - u.y) * uy, s = Math.abs((q.y - u.y) * ux - (q.x - u.x) * uy); if (f > 0 && s < u.r + q.r + 4) room = Math.min(room, f - q.r - u.r); }); if (room > 26) this.hit('gap ahead', u, t, room.toFixed(0) + 'px'); }
        }
      } else if (!u.ranged && !/mason/.test(u.type) && u.still > 3 && !u.busy) { let f = null; around(u, 50, (q, d) => { if (q.side !== 'a' || !q.free || f) return; let free = true; around(u, d, (w) => { const k = ((w.x - u.x) * (q.x - u.x) + (w.y - u.y) * (q.y - u.y)) / d; if (w !== q && k > 0 && Math.abs((w.x - u.x) * (q.y - u.y) - (w.y - u.y) * (q.x - u.x)) / d < (u.r + w.r) * 0.9) free = false; }); if (free) f = d; }); if (f) this.hit('looks on', u, t, f.toFixed(0) + 'px'); }
      // side by side with a foe and neither strikes
      if (u.side === 'a' && !u.ranged) { let q0 = null; around(u, 50, (q, d) => { if (q.side === 'd' && d < u.r + q.r + 6) q0 = q; }); h.touch = q0 && !u.atk && !q0.atk && t - h.atk > 1.5 && t - q0.h.atk > 1.5 ? h.touch + 1 : 0; if (h.touch > 7) this.hit('ignores foe', u, t); }
    }
    for (const u of L) { delete u.c; } this.n++;
  }
  /** % of unit time (or per side) per fault. */
  table() { const all = this.us.a + this.us.d; const o = {}; for (const k of ['jam', 'gap ahead', 'long wait', 'nervous', 'aimless', 'yoyo', 'treadmill', 'slides', 'overlap', 'ignores foe', 'looks on', 'jump']) o[k] = +(100 * (this.sec[k] || 0) / all).toFixed(2); return o; }
}
