// js/court.js
// The common part of a warlord who talks, fills a meter and sends waves (the Lily Kingdom's and the
// dwarfs' personas; the shared Siege Director keeps the bookkeeping).
import { bark } from './sim/state.js';
import { FINAL_WAVE_SECONDS } from './config.js';

function weightedPick(rand, table) {
  let r = rand() * table.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of table) { r -= w; if (r <= 0) return v; }
  return table[table.length - 1][0];
}

export const SIDE = { N: 'north', S: 'south', E: 'east', W: 'west' };
/** How many of a type are alive on the field. */
export const alive = (g, type) => g.invaders.reduce((n, u) => n + (u.type === type && u.state !== 'death' && !u.remove ? 1 : 0), 0);

/**
 * What they share: their voice (`lines`), a meter from 0 to 100, waves, the tower's squad.
 * `host`: the size of the army, times the numbers in their waves (engines and beasts apart).
 * `archers`: the types that keep back and shoot.
 */
export function court(director, g, rand, host, lines, archers) {
  const roleFor = (type) => (archers.includes(type) ? 'archer' : 'assault');
  const st = { waits: [], pct: 0, cd: 0, full: 0, talkT: 30, cmdDead: false };
  const say = (key, opts) => {
    const a = lines[key];
    return bark(g, a[Math.floor(rand() * a.length) % a.length], opts);
  };
  const add = (n) => { st.pct = Math.max(0, Math.min(100, st.pct + n)); };
  g.events.on('engineDestroyed', () => say('engine', { mood: 'grumble' }));
  g.events.on('breach', () => say('breach', { force: true, mood: 'glee' }));
  return {
    st, say, add,
    /** Once a tick: talks now and then, and calls `spend` when the meter is full. */
    tick(dt, cooldown, spend) {
      if (st.cd > 0) st.cd -= dt;
      for (const w of st.waits.splice(0)) if (w.test() || director.elapsed >= w.by) w.run(); else st.waits.push(w);
      if (st.pct >= 100 && st.cd <= 0 && director.elapsed < FINAL_WAVE_SECONDS + 20) {
        st.pct = 0;
        st.cd = cooldown;
        st.full++;
        spend(st.full);
      }
      const dead = !!g.commander.dead;
      if (dead && !st.cmdDead) say('cmd', { force: true, mood: 'glee' });
      st.cmdDead = dead;
      st.talkT -= dt;
      if (st.talkT <= 0) { st.talkT = 30 + rand() * 14; say(director.elapsed > 200 ? 'late' : 'chatter'); }
    },
    /** Once `test` holds, or after `most` seconds anyway: `run` (a stroke that waits for its moment). */
    when(test, most, run) { st.waits.push({ test, by: director.elapsed + most, run }); },
    /** Waves from short rows: [side, type, count, gap, where its flyers land (sim/landing.js)]. */
    waves: (rows) => rows.map(([side, type, n, gap = 0.45, land]) => ({ land, side, type, role: roleFor(type), count: n < 3 ? n : Math.round(n * host), gap })),
    set(surge, waves) { surge.sides = [...new Set(waves.map((w) => w.side))]; surge.waves = waves; },
    /** The ladders a side has room for (they come in pairs). */
    pairs: (side) => Math.max(1, Math.ceil(director.freeSlots(['ladder']).filter((s) => s.side === side).length / 2)),
    /** A few at a time between assaults, from a table of weights. */
    send(side, table, n) {
      const road = director.pickRoad(side);
      for (let i = 0; i < n; i++) {
        const type = weightedPick(rand, table);
        director.at(0, () => g.spawnInvader(type, road.id, roleFor(type)));
      }
      return n;
    },
    /** Four for a tower, with more knights among them the harder the siege. */
    squad(heavy, light) {
      const n = Math.min(3, Math.max(0, (g.diff.rank ?? 2) - 1 + (rand() < 0.5 ? 1 : 0)));
      return Array.from({ length: 4 }, (_, i) => (i < n ? heavy : light));
    },
  };
}
