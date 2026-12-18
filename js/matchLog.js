// Match recorder for local play (dev only).
// When the page is served from localhost by the project's dev server (server.cjs), every
// match is written to logs/matches/<id>.jsonl.gz: a header, then a snapshot of every unit
// and engine 5 times per game second, plus marks (pause, end). The pause panel shows the
// match id so a moment can be handed over for investigation: `node tests/matchlog.mjs <id>`.
// Anywhere else (a real host, a file:// page, a server without the endpoint) it stays off.

const SNAP_DT = 0.2;          // game seconds between snapshots
const FLUSH_MS = 2000;        // wall time between uploads
const LOCAL = typeof location !== 'undefined'
  && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

const r1 = (v) => Math.round(v * 10) / 10;

let cur = null;               // { id, nextT, lines, timer, dead }

function newId(game) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const tag = Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${game.castle.id}-${stamp}-${tag}`;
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

  start(game) {
    this.end(null);
    if (!LOCAL || !game) return null;
    cur = { id: newId(game), nextT: 0, lines: [], timer: null, dead: false };
    cur.lines.push(JSON.stringify({
      kind: 'header', id: cur.id, page: location.href, startedAt: new Date().toISOString(),
      castle: game.castle.id, director: game.directorId, directorChoice: game.directorChoice,
      difficulty: game.difficultyId, seed: game.seed,
      worldPace: game.worldPace, rules: game.rules,
      cols: {
        d: 'id type x y layer state hp postX postY postLayer zone zoneTarget targetId routeLen route0 attacking dbg',
        i: 'id type x y layer state hp dbg targetId segId ladderId climb(1)/descend(2) attacking',
        s: 'id kind state x y hp segId',
        cmd: 'x y layer hp dead',
      },
    }));
    cur.timer = setInterval(() => flush(), FLUSH_MS);
    flush();
    return cur.id;
  },

  // after each fixed step
  tick(game) {
    if (!cur || cur.dead || !game) return;
    if (game.time + 1e-6 < cur.nextT) return;
    cur.nextT = game.time + SNAP_DT;
    cur.lines.push(JSON.stringify(snapshot(game)));
  },

  mark(game, what) {
    if (!cur || cur.dead) return;
    cur.lines.push(JSON.stringify({ kind: 'mark', what, t: game ? r1(game.time) : null, at: new Date().toISOString() }));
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
