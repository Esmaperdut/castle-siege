// js/undeadDirectors.js
// The Undead Host's warlord, plugged into the shared Siege Director like the ork
// personas (js/orkDirectors.js): the director keeps the bookkeeping, the persona
// decides what to send, where and when, and talks while doing it.
//
//   VAELITH, THE HOLLOW KING — "Endless Dead"
//     Grinds the weakest wall and never lets go. His skeletons reassemble when shot,
//     his zombies infect, his Hulks burst. Every death on the field (his or yours)
//     feeds his SOULS meter; at 100% a GRAVE TIDE claws up out of the ground below a
//     wall after a 3s warning.

import { bark, toast, sfx, sfxAt } from './sim/state.js';
import { FINAL_WAVE_SECONDS } from './config.js';
import { dirVec } from './utils.js';
import { invaderSolidAt, inCourtyard, isOnBattlefield } from './sim/movement.js';
import { emitPopup, emitRing, emitBurst } from './particles.js';
import { spawnUndeadAt, climbOut } from './sim/undead.js';
import { makeFreeRoads } from './sim/freeRoads.js';
import { tallowPersona } from './tallowDirector.js';

function weightedPick(rand, table) {
  let total = 0;
  for (const [, w] of table) total += w;
  let r = rand() * total;
  for (const [v, w] of table) {
    r -= w;
    if (r <= 0) return v;
  }
  return table[table.length - 1][0];
}

function aliveOfType(g, type) {
  let n = 0;
  for (const inv of g.invaders) if (inv.type === type && inv.state !== 'death' && !inv.remove) n++;
  return n;
}

const roleFor = (type) => (type === 'undead_archer' ? 'archer' : 'assault');
const SIDE_NAMES = { N: 'NORTH', S: 'SOUTH', E: 'EAST', W: 'WEST' };

// ================================================================== VAELITH
function vaelithPersona(director, g, rand) {
  const diff = g.diff;
  const st = {
    souls: 0,
    tides: 0,
    tideCd: 0,
    graves: [],        // { x, y, t, ringT, spawn: [[type, n]], side }
    chosen: null,
    chosenUntil: 0,
    hulks: 0,
    cmdDead: false,
    chatterT: 32,
  };

  const lines = {
    open: [
      'Your walls are stone. Stone remembers nothing. My dead remember everything.',
      'Rise, my faithful. The living have kept this place long enough.',
      'I have been patient for three hundred winters. I can wait one more night.',
    ],
    focus: [
      'That wall is tired. Lean on it.',
      'There. Where the mortar weeps. Again.',
      'Patience, my faithful. That wall will fall.',
    ],
    breach: [
      'The stone gives way. Walk in, my faithful.',
      'A door opens for the dead. How courteous.',
    ],
    infect: [
      'Another soldier for my host.',
      'You lose a man. I gain one. Arithmetic.',
      'Do not mourn him. He has a new master now.',
    ],
    engine: [
      'Wood rots. I have more.',
      'Break it, then. The bones will carry themselves.',
    ],
    tide: [
      'RISE.',
      'The ground is full of my soldiers. RISE!',
      'Every grave is a gate. Open!',
    ],
    hulk: ['Even my patchwork children have children.', 'Burst, my sweet. Spill your little ones.'],
    cmd: ['Your champion kneels. They all kneel, in the end.', 'Leave the shining one. I will collect him later.'],
    chatter: [
      'Do you hear the bones? That is the sound of patience.',
      'Shoot them again. They enjoy it.',
      'Your archers waste their arrows on my bones.',
      'Bowmen, chill their hands. Let them fumble.',
      'Riders, find the wall that sleeps.',
      'Every death feeds me. Yours, mine. All of them.',
    ],
    late: ['Still standing? Admirable. It changes nothing.'],
  };
  const say = (key, opts) => {
    const arr = lines[key];
    return bark(g, arr[Math.floor(rand() * arr.length) % arr.length], opts);
  };

  const weakest = (intel) => director.rankedSides('weakest', intel || director.analyzeSides());

  function addSouls(n) {
    st.souls = Math.max(0, Math.min(100, st.souls + n));
  }

  /** A ground point `out` px outside a wall segment, on open battlefield. */
  function graveSpot(seg) {
    const dv = dirVec(seg.approachDir);
    const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
    for (const out of [96, 80, 64, 50]) {
      for (const lat of [0, -0.25, 0.25]) {
        const x = horiz ? seg.x + seg.w * (0.5 + lat) : (seg.approachDir === 'right' ? seg.x : seg.x + seg.w) - dv.x * out;
        const y = horiz ? (seg.approachDir === 'down' ? seg.y : seg.y + seg.h) - dv.y * out : seg.y + seg.h * (0.5 + lat);
        if (isOnBattlefield(x, y, 24) && !invaderSolidAt(g, x, y) && !inCourtyard(g, x, y)) return { x, y };
      }
    }
    return null;
  }

  /** Anywhere in the open on that side: the dead need no road. */
  function fieldSpot(side) {
    for (let i = 0; i < 12; i++) {
      const w = director.pickRoad(side).waypoints, k = 0.12 + rand() * 0.42;
      const x = w[1].x + (w[2].x - w[1].x) * k + (rand() - 0.5) * 50, y = w[1].y + (w[2].y - w[1].y) * k + (rand() - 0.5) * 50;
      if (isOnBattlefield(x, y, 30) && !invaderSolidAt(g, x, y) && !inCourtyard(g, x, y)) return { x, y };
    }
    return null;
  }

  /** A few of them claw up out of the field, quietly: churned earth for `delay` s, no cry. */
  function stir(side, spawn, delay = 2.6) {
    const p = fieldSpot(side);
    if (!p) return false;
    st.graves.push({ ...p, t: delay, ringT: 0, spawn, side, quiet: true });
    return true;
  }

  /** Telegraphs a churning grave for `delay` s, then the dead claw out of it. */
  function openGrave(side, spawn, delay = 3) {
    const segs = g.castle.segments.filter((s) => s.side === side && !s.inner && !g.breached.has(s.id));
    const seg = segs.length ? segs[Math.floor(rand() * segs.length) % segs.length] : null;
    const p = seg && graveSpot(seg);
    if (!p) {
      for (const [type, n] of spawn) director.scheduleWave({ side, type, role: roleFor(type), count: n, gap: 0.3 });
      return;
    }
    st.graves.push({ x: p.x, y: p.y, t: delay, ringT: 0, spawn, side });
    emitPopup(g.fx, p.x, p.y - 22, 'THE GRAVES STIR!', '#9cf0b4', 11, { priority: true });
  }

  function raise(gr) {
    emitBurst(g.fx, gr.x, gr.y, { count: 18, kind: 'dust', color: '#5d5a48', speed: 90, life: 0.9, size: 4.5, gravity: 40 });
    emitBurst(g.fx, gr.x, gr.y - 6, { count: 12, kind: 'ember', color: '#8ff0a8', speed: 70, life: 0.8, size: 2, gravity: -40 });
    emitRing(g.fx, gr.x, gr.y, { r0: 4, r1: 40, life: 0.7, color: 'rgba(140, 240, 170, 0.9)', width: 3 });
    if (!gr.quiet) sfxAt(g, gr, 'graveMoan');
    const near = (r) => Math.hypot(r.waypoints[1].x - gr.x, r.waypoints[1].y - gr.y);
    const road = makeFreeRoads(g).reduce((a, b) => (near(a) <= near(b) ? a : b)); // (they go for the wall before them)
    let k = 0;
    for (const [type, n] of gr.spawn) {
      for (let i = 0; i < n; i++, k++) {
        const kk = k;
        director.at(kk * 0.3, () => {
          const a = kk * 2.4;
          let x = gr.x + Math.cos(a) * (5 + (kk % 4) * 5);
          let y = gr.y + Math.sin(a) * (4 + (kk % 4) * 3);
          if (invaderSolidAt(g, x, y)) { x = gr.x; y = gr.y; }
          const inv = spawnUndeadAt(g, type, x, y, 0, road && road.id);
          if (inv) climbOut(g, inv);
        });
      }
    }
  }

  function graveTide() {
    st.souls = 0;
    st.tideCd = 16;
    st.tides++;
    const ranked = weakest();
    const s0 = st.chosen || ranked[0]?.side || director.allSides[0];
    const n = 3 + Math.min(4, st.tides);
    const spawn = [['undead_skeleton', n], ['undead_swordsman', 1 + Math.floor(st.tides / 2)]];
    if (st.tides >= 2) spawn.push(['undead_archer', 1]);
    openGrave(s0, spawn, 3);
    // ... and all round it, an arc of graves
    for (let i = 0; i < 2 + Math.min(3, st.tides); i++) stir(s0, [[i % 2 ? 'undead_zombie' : 'undead_skeleton', 2]], 3 + i * 0.35);
    if (st.tides >= 3 && ranked[1]) openGrave(ranked[1].side, [['undead_skeleton', 3], ['undead_zombie', 2]], 3.6);
    sfx(g, 'hollowToll');
    toast(g, 'GRAVE TIDE!', `The dead claw up below the ${SIDE_NAMES[s0] || ''} wall in 3s`, '#8ff0a8');
    say('tide', { force: true, mood: 'rage' });
  }

  g.events.on('invaderDeath', ({ inv }) => {
    if (!inv.cfg || inv.cfg.faction !== 'undead') return;
    addSouls(inv.type === 'undead_hulk' ? 6 : inv.type === 'undead_rider' || inv.type === 'undead_wraith' ? 3 : 1.2);
    if (inv.type === 'undead_hulk') say('hulk', { mood: 'glee' });
  });
  g.events.on('defenderDeath', ({ sourceType }) => {
    addSouls(9);
    if (sourceType === 'undead_zombie') say('infect', { mood: 'glee' });
  });
  g.events.on('engineDestroyed', () => say('engine', { mood: 'grumble' }));
  g.events.on('breach', () => say('breach', { force: true, mood: 'glee' }));

  return {
    surges: [
      { id: 'vaelith_1', name: 'The Restless March', at: 36, tier: 1 },
      { id: 'vaelith_2', name: 'Plague Tide', at: 88, tier: 2 },
      { id: 'vaelith_3', name: 'The Night Riders', at: 140, tier: 3 },
      { id: 'vaelith_4', name: 'The Hollow Crown', at: 190, tier: 4 },
    ],

    meter() {
      return { label: 'SOULS', pct: st.souls / 100, hot: st.souls >= 80 };
    },

    open() { say('open', { force: true, dur: 5 }); },

    update(dt) {
      if (st.tideCd > 0) st.tideCd -= dt;
      addSouls(dt * 0.35); // the night itself feeds him
      if (st.souls >= 100 && st.tideCd <= 0 && director.elapsed < FINAL_WAVE_SECONDS + 20) graveTide();

      for (let i = st.graves.length - 1; i >= 0; i--) {
        const gr = st.graves[i];
        gr.t -= dt;
        gr.ringT -= dt;
        if (gr.ringT <= 0) {
          gr.ringT = 0.35;
          emitRing(g.fx, gr.x, gr.y, { r0: 2, r1: 26, life: 0.5, color: 'rgba(140, 240, 170, 0.8)', width: 2 });
          emitBurst(g.fx, gr.x, gr.y, { count: 3, kind: 'dust', color: '#5d5a48', speed: 40, life: 0.5, size: 3, gravity: 30 });
        }
        if (gr.t <= 0) {
          st.graves.splice(i, 1);
          raise(gr);
        }
      }

      const cmdDead = !!g.commander.dead;
      if (cmdDead && !st.cmdDead) say('cmd', { force: true, mood: 'glee' });
      st.cmdDead = cmdDead;

      st.chatterT -= dt;
      if (st.chatterT <= 0) {
        st.chatterT = 30 + rand() * 14;
        say(director.elapsed > 200 ? 'late' : 'chatter', { mood: 'normal' });
      }
    },

    trickle(t, intel, group) {
      const ranked = weakest(intel);
      if (!st.chosen || director.elapsed >= st.chosenUntil) {
        const prev = st.chosen;
        st.chosen = ranked[0]?.side || null;
        st.chosenUntil = director.elapsed + 30;
        if (prev && prev !== st.chosen) say('focus', { mood: 'normal' });
      }
      const primary = st.chosen || ranked[0]?.side;
      const secondary = ranked.find((r) => r.side !== primary)?.side || primary;
      const side = rand() < 0.8 ? primary : secondary;
      const road = director.pickRoad(side);

      const table = t < 50
        ? [['undead_skeleton', 42], ['undead_swordsman', 20], ['undead_zombie', 24], ['undead_archer', 14]]
        : t < 120
          ? [['undead_skeleton', 28], ['undead_swordsman', 22], ['undead_zombie', 22], ['undead_archer', 14], ['undead_rider', 7], ['undead_wraith', 7]]
          : [['undead_skeleton', 22], ['undead_swordsman', 20], ['undead_zombie', 20], ['undead_archer', 14], ['undead_rider', 9], ['undead_wraith', 9], ['undead_hulk', 6]];
      const n = Math.max(1, Math.round(group * 0.5));
      let delay = 0;
      let spawned = 0;
      const risers = new Map(); // (those on foot come up out of the ground, two or three to a grave)
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'undead_hulk' && aliveOfType(g, 'undead_hulk') >= 2) type = 'undead_swordsman';
        if (type === 'undead_wraith' && aliveOfType(g, 'undead_wraith') >= 4) type = 'undead_skeleton';
        // the night riders swing round to the second wall
        const rRoad = type === 'undead_rider' ? director.pickRoad(secondary) : road;
        const copies = type === 'undead_zombie' && rand() < 0.5 ? 2 : 1; // zombies often shamble in pairs
        if (type === 'undead_skeleton' || type === 'undead_zombie' || type === 'undead_swordsman') { risers.set(type, (risers.get(type) || 0) + copies); spawned += copies; continue; }
        for (let c = 0; c < copies; c++) {
          director.at(delay, () => g.spawnInvader(type, rRoad.id, roleFor(type)));
          spawned++;
        }
      }
      for (const [type, k] of risers) if (!stir(side, [[type, k]])) for (let i = 0; i < k; i++) director.at(0, () => g.spawnInvader(type, director.pickRoad(side).id, roleFor(type)));
      if (t > 38 && rand() < 0.30 * diff.siegeMul) {
        const r = rand();
        let kind = r < 0.45 ? 'ladder' : 'ram';
        if (t > 100 && r > 0.8) kind = 'tower';
        director.scheduleWave({ side, type: kind, count: 1 }, 1.2 + rand() * 1.8);
      }
      return spawned;
    },

    resolveSurge(surge, intel) {
      const ranked = weakest(intel);
      const s0 = st.chosen || ranked[0]?.side || director.allSides[0];
      const s1 = ranked.find((r) => r.side !== s0)?.side || s0;
      const waves = [];
      const hulkOk = st.hulks < (g.difficultyId === 'laststand' ? 3 : 2);
      if (surge.tier === 1) {
        waves.push({ side: s0, type: 'undead_skeleton', role: 'assault', count: 7, gap: 0.35 });
        waves.push({ side: s0, type: 'undead_swordsman', role: 'assault', count: 4, gap: 0.45 });
        waves.push({ side: s0, type: 'ladder', count: 1 });
        waves.push({ side: s1, type: 'ladder', count: 1, gap: 1.5 });
        waves.push({ side: s0, type: 'undead_archer', role: 'archer', count: 3, gap: 0.7 });
        waves.push({ side: s1, type: 'undead_zombie', role: 'assault', count: 4, gap: 0.5 });
      } else if (surge.tier === 2) {
        waves.push({ side: s0, type: 'undead_zombie', role: 'assault', count: 8, gap: 0.3 });
        waves.push({ side: s0, type: 'ram', count: 1 });
        waves.push({ side: s0, type: 'undead_swordsman', role: 'assault', count: 4, gap: 0.5 });
        waves.push({ side: s0, type: 'undead_archer', role: 'archer', count: 3, gap: 0.7 });
        waves.push({ side: s1, type: 'undead_skeleton', role: 'assault', count: 5, gap: 0.4 });
        waves.push({ side: s1, type: 'undead_wraith', role: 'assault', count: 1 });
      } else if (surge.tier === 3) {
        waves.push({ side: s1, type: 'undead_rider', role: 'assault', count: 4, gap: 0.6 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        if (hulkOk) { waves.push({ side: s0, type: 'undead_hulk', role: 'assault', count: 1 }); st.hulks++; }
        waves.push({ side: s0, type: 'undead_swordsman', role: 'assault', count: 5, gap: 0.5 });
        waves.push({ side: s0, type: 'undead_skeleton', role: 'assault', count: 6, gap: 0.35 });
        waves.push({ side: s0, type: 'undead_wraith', role: 'assault', count: 2, gap: 1.0 });
        waves.push({ side: s1, type: 'undead_zombie', role: 'assault', count: 6, gap: 0.4 });
      } else {
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s0, type: 'ram', count: 1 });
        if (hulkOk) { waves.push({ side: s0, type: 'undead_hulk', role: 'assault', count: 1 }); st.hulks++; }
        waves.push({ side: s0, type: 'undead_swordsman', role: 'assault', count: 6, gap: 0.45 });
        waves.push({ side: s0, type: 'undead_skeleton', role: 'assault', count: 8, gap: 0.3 });
        waves.push({ side: s0, type: 'undead_wraith', role: 'assault', count: 3, gap: 0.8 });
        waves.push({ side: s0, type: 'undead_archer', role: 'archer', count: 4, gap: 0.6 });
        waves.push({ side: s1, type: 'undead_rider', role: 'assault', count: 5, gap: 0.5 });
        waves.push({ side: s1, type: 'undead_zombie', role: 'assault', count: 8, gap: 0.35 });
        waves.push({ side: s1, type: 'ladder', count: 1 });
        if (g.difficultyId === 'laststand' || g.difficultyId === 'onslaught') {
          waves.push({ side: s1, type: 'undead_hulk', role: 'assault', count: 1 });
        }
      }
      surge.sides = [...new Set(waves.map((w) => w.side))];
      surge.waves = waves;
    },

    beforeLaunch(surge) {
      if (surge.tier === 4) {
        st.souls = 100;
        st.tideCd = 0;
        bark(g, 'Kneel before the Hollow Crown. ALL OF YOU, RISE!', { force: true, mood: 'rage' });
      } else {
        bark(g, `${surge.name}. The ${SIDE_NAMES[surge.sides[0]] || 'weakest'} wall first.`, { force: true, mood: 'rage' });
      }
      sfx(g, 'hollowToll');
    },

    rollTowerSquad() {
      const w = {
        skirmish: [[0, 70], [1, 30]],
        assault: [[0, 50], [1, 40], [2, 10]],
        siege: [[0, 30], [1, 45], [2, 25]],
        onslaught: [[1, 40], [2, 45], [3, 15]],
        laststand: [[1, 25], [2, 50], [3, 25]],
      }[g.difficultyId] || [[1, 1]];
      const reapers = weightedPick(rand, w);
      const q = [];
      for (let i = 0; i < reapers; i++) q.push('undead_wraith');
      while (q.length < 4) q.push(q.length % 2 ? 'undead_swordsman' : 'undead_skeleton');
      return q;
    },
  };
}

export const UNDEAD_PERSONAS = {
  vaelith: vaelithPersona,
  tallow: tallowPersona,
};

