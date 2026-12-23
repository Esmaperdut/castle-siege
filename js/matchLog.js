// Match recorder for local play (dev only).
// When the page is served from localhost by the project's dev server (server.cjs), every
// match is written to logs/matches/<id>.jsonl.gz: a header, then a snapshot of every unit
// and engine 5 times per game second, plus marks (pause, end). The pause panel shows the
// match id so a moment can be handed over for investigation: `node tests/matchlog.mjs <id>`.
// Anywhere else (a real host, a file:// page, a server without the endpoint) it stays off.
//
// It also holds all it takes to play the match again exactly (`node tests/replay.mjs <id>`):
// the code the page loaded (the server keeps a copy of its js/ by content hash), how the match
// was created, every player action with the fixed step it came before, and a fingerprint of the
// whole state every second to check the replay against.

import { stateDigest } from './sim/digest.js';

const SNAP_DT = 0.2;          // game seconds between snapshots
const SUM_STEPS = 60;         // fixed steps between state fingerprints
const FLUSH_MS = 2000;        // wall time between uploads
const LOCAL = typeof location !== 'undefined'
  && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

const r1 = (v) => Math.round(v * 10) / 10;

let cur = null;               // { id, nextT, n, lines, timer, dead }

// the code this page runs, as the server saw it when the page loaded
let code = null;
if (LOCAL) {
  fetch('/__code', { method: 'POST' })
    .then((res) => (res.ok ? res.json() : null))
    .then((c) => { code = c; if (cur && !cur.code) pushCode(); })
    .catch(() => {});
}
function pushCode() {
  if (!cur || !code) return;
  cur.code = true;
  cur.lines.push(JSON.stringify({ kind: 'code', ...code }));
}

function newId(game) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const tag = Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  // the port says which server (which checkout of the code) the match was played on
  const port = location.port || (location.protocol === 'https:' ? '443' : '80');
  return `${game.castle.id}-${port}-${stamp}-${tag}`;
}

function send(rec, body, beacon = false) {
  if (rec.dead || !body) return;
  const url = `/__matchlog/${rec.id}`;
  if (beacon && navigator.sendBeacon) { navigator.sendBeacon(url, body); return; }
  fetch(url, { method: 'POST', body, keepalive: body.length < 60000 })
    .then((res) => { if (!res.ok) rec.dead = true; })   // a plain static server: stop trying
    .catch(() => { rec.dead = true; });
}

function flush(beacon = false) {
  if (!cur || !cur.lines.length) return;
  const body = cur.lines.join('\n') + '\n';
  cur.lines = [];
  send(cur, body, beacon);
}

function defRow(d) {
  const zt = d.zoneTarget;
  const ref = zt && zt.ref;
  const rt = d.route && d.route.length ? d.route[0] : null;
  return [d.id, d.type, r1(d.x), r1(d.y), d.layer, d.state, Math.round(d.hp),
    r1(d.postX), r1(d.postY), d.postLayer, d.zoneId || null,
    zt ? `${zt.kind}:${ref ? ref.id : ''}` : null, d.targetId || null,
    d.route ? d.route.length : 0, rt ? [r1(rt.x), r1(rt.y), rt.layer] : null,
    d.attacking ? 1 : 0, d.dbg || null];
}

function invRow(u) {
  return [u.id, u.type, r1(u.x), r1(u.y), u.layer, u.state, Math.round(u.hp),
    u.dbg || null, u.targetId || null, u.segId || null, u.ladderId || null,
    u.climbing ? 1 : u.descending ? 2 : 0, u.attacking ? 1 : 0];
}

function siegeRow(s) {
  return [s.id, s.kind, s.state, r1(s.x), r1(s.y), Math.round(s.hp), s.segId || null];
}

function snapshot(game) {
  const c = game.commander;
  const live = (u) => !u.remove;
  return {
    t: r1(game.time),
    gold: Math.round(game.gold),
    brk: [...game.breached],
    cmd: c ? [r1(c.x), r1(c.y), c.layer, Math.round(c.hp), c.dead ? 1 : 0] : null,
    d: game.defenders.filter(live).map(defRow),
    i: game.invaders.filter(live).map(invRow),
    s: game.sieges.filter(live).map(siegeRow),
  };
}

export const matchLog = {
  enabled: LOCAL,

  /** `opts`: what createGame was given; `fixedDt`: the step every stepGame call takes. */
  start(game, opts, fixedDt) {
    this.end(null);
    if (!LOCAL || !game) return null;
    cur = { id: newId(game), nextT: 0, n: 0, lines: [], timer: null, dead: false, code: false };
    cur.lines.push(JSON.stringify({
      kind: 'header', id: cur.id, page: location.href, startedAt: new Date().toISOString(),
      castle: game.castle.id, director: game.directorId, directorChoice: game.directorChoice,
      difficulty: game.difficultyId, seed: game.seed,
      worldPace: game.worldPace, rules: game.rules,
      opts, fixedDt, sumSteps: SUM_STEPS,
      // the JS engine: a replay keeps to the last bit only in the same one (its Math functions)
      engine: (navigator.userAgent.match(/Chrome\/[\d.]+/) || [navigator.userAgent])[0],
      cols: {
        d: 'id type x y layer state hp postX postY postLayer zone zoneTarget targetId routeLen route0 attacking dbg',
        i: 'id type x y layer state hp dbg targetId segId ladderId climb(1)/descend(2) attacking',
        s: 'id kind state x y hp segId',
        cmd: 'x y layer hp dead',
      },
    }));
    pushCode();
    cur.timer = setInterval(() => flush(), FLUSH_MS);
    flush();
    return cur.id;
  },

  // after each fixed step (each stepGame call)
  tick(game) {
    if (!cur || cur.dead || !game) return;
    cur.n++;
    if (cur.n % SUM_STEPS === 0) cur.lines.push(JSON.stringify({ kind: 'sum', n: cur.n, t: r1(game.time), h: stateDigest(game) }));
    if (game.time + 1e-6 < cur.nextT) return;
    cur.nextT = game.time + SNAP_DT;
    cur.lines.push(JSON.stringify(snapshot(game)));
  },

  /**
   * A player action that changes the match (`k` names it: move, station, pace, rule, dev),
   * done before the next fixed step.
   */
  act(k, data) {
    if (!cur || cur.dead) return;
    cur.lines.push(JSON.stringify({ kind: 'in', n: cur.n, k, ...data }));
  },

  /** `more`: anything worth keeping with the moment. */
  mark(game, what, more = {}) {
    if (!cur || cur.dead) return;
    cur.lines.push(JSON.stringify({ kind: 'mark', what, t: game ? r1(game.time) : null, at: new Date().toISOString(), ...more }));
    if (game) cur.lines.push(JSON.stringify(snapshot(game)));
    flush();
  },

  end(game, result) {
    if (!cur) return;
    if (game) cur.lines.push(JSON.stringify({ kind: 'end', result, t: r1(game.time) }));
    flush(true);
    clearInterval(cur.timer);
    cur = null;
  },

  get id() { return cur && !cur.dead ? cur.id : null; },
};

if (LOCAL) addEventListener('pagehide', () => flush(true));
