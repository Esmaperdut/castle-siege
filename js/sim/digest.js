// A fingerprint of the match state, exact to the last bit: a recorded match stores one every
// second, and its replay (tests/replay.mjs) checks it reaches the very same state.

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const strIds = new Map();

/** 32-bit FNV-1a over numbers (their exact bits), strings and nulls. */
function mixer() {
  let h = 0x811c9dc5;
  const word = (w) => { h = Math.imul(h ^ (w >>> 0), 0x01000193); };
  const num = (v) => {
    if (v == null) { word(0x9e3779b9); return; }
    if (typeof v === 'boolean') { word(v ? 1 : 2); return; }
    if (typeof v === 'string') {
      let k = strIds.get(v);
      if (k === undefined) {
        k = 0x811c9dc5;
        for (let i = 0; i < v.length; i++) k = Math.imul(k ^ v.charCodeAt(i), 0x01000193);
        strIds.set(v, k);
      }
      word(k);
      return;
    }
    f64[0] = v;
    word(u32[0]);
    word(u32[1]);
  };
  return { num, get h() { return (h >>> 0).toString(16).padStart(8, '0'); } };
}

export function stateDigest(g) {
  const m = mixer();
  m.num(g.time); m.num(g.gold); m.num(g.nextId); m.num(g.rng && g.rng.state ? g.rng.state() : null);
  for (const u of g.invaders) {
    m.num(u.id); m.num(u.x); m.num(u.y); m.num(u.hp); m.num(u.state); m.num(u.layer); m.num(u.dbg); m.num(u.targetId);
  }
  for (const d of g.defenders) {
    m.num(d.id); m.num(d.x); m.num(d.y); m.num(d.hp); m.num(d.state); m.num(d.layer);
  }
  for (const s of g.sieges) { m.num(s.id); m.num(s.x); m.num(s.y); m.num(s.hp); m.num(s.state); if (s.inside) m.num(s.inside.length); }
  for (const s of g.chains || []) { m.num(s.id); m.num(s.hp); }
  for (const h of g.hedges || []) { m.num(h.id); m.num(h.hp); }
  if (g.captor) { m.num(g.captor.held.length); m.num(g.captor.t); for (const s of g.sieges) if (s.cage) m.num(s.cage.length); }
  for (const seg of g.castle.segments) m.num(g.segmentHp[seg.id]);
  for (const k of g.keeps || []) m.num(k.hp);
  const c = g.commander;
  if (c) { m.num(c.x); m.num(c.y); m.num(c.hp); m.num(c.layer); }
  return m.h;
}
