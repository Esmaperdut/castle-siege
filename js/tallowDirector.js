// js/tallowDirector.js
//   MOTHER TALLOW, THE CANDLE WIDOW: "The Long Procession"
//     A kind old widow who is burying her husband. The funeral walks once round the castle
//     (js/sim/funeral.js) and her dead come from wherever it is, wall after wall, like the hand of a
//     clock. Behind it her Mourners leave a ring of lights. At midnight, with the ring closed, the
//     dead rise at every light at once, and the Late Lord Tallow gets out of his coffin. From then on
//     her people come from any light still burning, until he is down: then they all go out, and
//     whoever is left comes from where she stands.
import { bark, toast, sfx, sfxAt } from './sim/state.js';
import { dist } from './utils.js';
import { emitBurst, emitPopup, emitRing } from './particles.js';
import { makeFreeRoads } from './sim/freeRoads.js';
import { engineWalks } from './sim/nav.js';
import { startFuneral, walkFuneral, lightsOut } from './sim/funeral.js';
import { spawnUndeadAt, climbOut } from './sim/undead.js';

const MIDNIGHT = 140;  // game s: two thirds of the siege
const SPREAD = 15;     // degrees either side of the funeral its people come in by
const PER_LIGHT = { skirmish: 0.8, assault: 1.25, siege: 1.7, onslaught: 2, laststand: 2.3 }; // the dead at each, at midnight
const SIDE_NAMES = { N: 'north', S: 'south', E: 'east', W: 'west' };

export function tallowPersona(director, g, rand) {
  const diff = g.diff;
  const st = { strokes: 0, chatterT: 30, cmdDead: false, gaps: 0, said: -99, side: null, lord: null };

  const lines = {
    open: ['Good evening, dears. Don\'t get up. We are only passing.', 'Hush now. He sleeps so lightly.', 'We are burying my husband tonight. You are all invited.'],
    round: ['On we go, dears. Mind the draught on the {side} side.', 'The {side} wall next. He always liked a walk.', 'Round we go. Somebody open the {side} door for him.'],
    gap: ['Oh, now it\'s dark there. Who did that?', 'That was a good candle, dear.', 'Never mind. We shall leave that place empty.'],
    breach: ['Such a draughty old wall. Let me see you all inside.', 'There. Now we can all come in and sit down.'],
    engine: ['Those were his favourite bearers.', 'Careful, dears! That was oak.'],
    kill: ['Off to bed with that one.', 'He looked so tired.', 'There, dear. No more stairs for you.'],
    cmd: ['Your poor king. Let him lie in, he has had a long day.'],
    lordUp: ['There, dears. That was the twelfth. Up you get, husband.'],
    lordDead: ['Oh. Well. We shall just have to do it all again tomorrow.', 'There he goes, and he has blown out all my candles.'],
    late: ['Still up? You will be good for nothing in the morning.', 'It is long past your bedtime, all of you.'],
    chatter: ['Eat something, dears. You look thin on that wall.', 'Is it cold up there? It is lovely and warm down here.', 'He was a dreadful husband. But so tall.', 'One candle each, dears. No pushing.', 'Do you hear the bell? It is only counting.'],
  };
  const say = (key, opts, fill) => { const a = lines[key]; return bark(g, a[Math.floor(rand() * a.length) % a.length].replace('{side}', fill || ''), opts); };

  const F = () => g.funeral;
  const lit = () => F() ? F().candles.filter((c) => c.lit != null) : [];
  const turn = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  /** Where her people come in: by the funeral, or after midnight by any light. `side`: only by that wall. */
  function pickRoad(side) {
    const all = makeFreeRoads(g), on = side ? all.filter((r) => r.side === side) : all, pool = on.length ? on : all;
    const L = F() && F().midnight != null ? lit().filter((c) => !side || c.road.side === side) : [];
    const at = L.length ? L[Math.floor(rand() * L.length)].road : F() ? F().road : pool[Math.floor(rand() * pool.length)];
    const nearest = Math.min(...pool.map((r) => turn(r.deg, at.deg))), near = pool.filter((r) => turn(r.deg, at.deg) <= nearest + SPREAD);
    return near[Math.floor(rand() * near.length)];
  }
  const sideNow = () => (F() ? F().road.side : director.allSides[0]);

  function stepOut(stretch) {
    const f = F(), u = spawnUndeadAt(g, 'undead_mourner', f.x, f.y + 6, 0, f.road.id);
    if (u) { u.risen = true; u.rite = { own: stretch.own, i: 0, t: 0 }; }
  }

  function midnight() {
    const f = F();
    if (!f || f.midnight != null) return;
    f.midnight = g.time; f.toll = 1;
    sfx(g, 'midnight');
    say('lordUp', { force: true, mood: 'rage', dur: 5 });
    const L = lit(), kinds = ['undead_skeleton', 'undead_zombie', 'undead_skeleton', 'undead_swordsman', 'undead_skeleton', 'undead_zombie', 'undead_archer'];
    toast(g, 'MIDNIGHT', L.length ? 'The dead rise at every light, and Lord Tallow gets up' : 'Not one light is burning. Only Lord Tallow gets up', '#ffc861');
    let k = 0;
    L.forEach((c, i) => {
      const n = Math.floor((i + 1) * PER_LIGHT[g.difficultyId ?? 'siege']) - Math.floor(i * PER_LIGHT[g.difficultyId ?? 'siege']);
      // the light runs round the ring, and they come up behind it
      for (let j = 0; j < n; j++, k++) {
        const kind = kinds[k % kinds.length];
        director.at(0.8 + i * 0.05 + j * 0.4, () => {
          const u = spawnUndeadAt(g, kind, c.x + (j ? 12 : 0), c.y, 0, c.road.id);
          if (u) climbOut(g, u, 0.9, '#ffc34a');
        });
      }
    });
    director.at(1.4, lordRises);
  }

  /** He goes for the nearest tower that can fall, or the nearest wall, and nothing else interests him. */
  function lordRises() {
    const f = F(), u = spawnUndeadAt(g, 'undead_lord', f.x, f.y + 8, 0, f.road.id);
    if (!u) return;
    const up = g.castle.segments.filter((s) => !s.inner && !g.breached.has(s.id)), towers = up.filter((s) => s.kind === 'tower'), far = engineWalks(g, f);
    const goal = (towers.length ? towers : up).map((s) => [far(s.dockPoint), s]).sort((a, b) => a[0] - b[0])[0];
    if (goal) u.segId = goal[1].id;
    u._rerouteCd = Infinity;
    st.lord = u;
    climbOut(g, u, 2, '#ffc34a');
    emitRing(g.fx, f.x, f.y, { r0: 10, r1: 120, life: 1, color: 'rgba(255, 200, 100, 0.8)', width: 5 });
    emitPopup(g.fx, f.x, f.y - 120, 'THE LATE LORD TALLOW', '#ffd98a', 14, { priority: true });
    sfxAt(g, f, 'giantStomp');
  }

  g.events.on('invaderDeath', ({ inv }) => {
    if (inv.rite) {
      const dark = inv.rite.own.length - inv.rite.i;
      inv.rite = null; st.gaps++;
      sfxAt(g, inv, 'candleDark');
      emitPopup(g.fx, inv.x, inv.y - 30, dark > 1 ? `${dark} LIGHTS LESS` : 'A LIGHT LESS', '#ffd98a', 11, { priority: true });
      if (g.time - st.said > 14) { st.said = g.time; say('gap', { mood: 'grumble' }); }
    }
    if (inv === st.lord) {
      st.lord = null;
      if (lit().length) { lightsOut(g); toast(g, 'THE LIGHTS GO OUT', 'The rest come from one side only', '#ffc861'); }
      say('lordDead', { force: true, mood: 'grumble' });
    }
  });
  g.events.on('defenderDeath', () => { if (rand() < 0.25) say('kill', { mood: 'glee' }); });
  g.events.on('engineDestroyed', () => say('engine', { mood: 'grumble' }));
  g.events.on('breach', () => say('breach', { force: true, mood: 'glee' }));

  return {
    pickRoad,
    surges: [
      { id: 'tallow_1', name: 'The Wake', at: 38, tier: 1 },
      { id: 'tallow_2', name: 'The Long Procession', at: 90, tier: 2 },
      { id: 'tallow_3', name: 'Midnight', at: MIDNIGHT, tier: 3 },
      { id: 'tallow_4', name: 'The Last Candle', at: 190, tier: 4 },
    ],

    /** Twelve strokes of the bell, the last at midnight. */
    meter() {
      const n = lit().length;
      return { label: n ? `TOLL · ${n} LIT` : 'TOLL', pct: st.strokes / 12, hot: st.strokes >= 10 };
    },

    open() {
      startFuneral(g, rand, MIDNIGHT - 1);
      say('open', { force: true, dur: 5 });
    },

    update(dt) {
      walkFuneral(g, dt, stepOut);
      const f = F(), n = f ? Math.floor(f.toll * 12 + 1e-6) : Math.min(12, Math.floor(director.elapsed / MIDNIGHT * 12));
      if (n > st.strokes) { st.strokes = n; if (n < 12) sfx(g, 'tollStroke', n); }
      const side = sideNow();
      if (f && f.midnight == null && side !== st.side) { if (st.side && f.toll < 0.95) say('round', { mood: 'normal' }, SIDE_NAMES[side]); st.side = side; }
      const cmdDead = !!g.commander.dead;
      if (cmdDead && !st.cmdDead) say('cmd', { force: true, mood: 'glee' });
      st.cmdDead = cmdDead;
      st.chatterT -= dt;
      if (st.chatterT <= 0) { st.chatterT = 28 + rand() * 14; say(director.elapsed > 200 ? 'late' : 'chatter', { mood: 'normal' }); }
    },

    trickle(t, intel, group) {
      // nearly everybody walks with the coffin; now and then a few stay behind by the lights
      const behind = rand() < 0.2 && lit().length > 4 ? lit()[Math.floor(rand() * lit().length)].road : null;
      const table = t < 50
        ? [['undead_skeleton', 40], ['undead_swordsman', 16], ['undead_zombie', 30], ['undead_archer', 14]]
        : [['undead_skeleton', 24], ['undead_swordsman', 20], ['undead_zombie', 24], ['undead_archer', 14], ['undead_wraith', 12], ['undead_rider', 6]];
      const total = table.reduce((s, [, w]) => s + w, 0), n = Math.max(1, Math.round(group * 0.7));
      let sent = 0;
      for (let i = 0; i < n; i++) {
        let r = rand() * total;
        const type = (table.find(([, w]) => (r -= w) <= 0) || table[0])[0], pair = type === 'undead_zombie' && rand() < 0.5 ? 2 : 1;
        for (let c = 0; c < pair; c++, sent++) director.at(0, () => g.spawnInvader(type, (behind || pickRoad()).id, type === 'undead_archer' ? 'archer' : 'assault'));
      }
      if (t > 34 && rand() < 0.32 * diff.siegeMul) {
        const r = rand();
        director.scheduleWave({ type: t > 95 && r > 0.82 ? 'tower' : r < 0.56 ? 'ladder' : 'ram', count: 1 }, 1.2 + rand() * 1.8);
      }
      return sent;
    },

    resolveSurge(surge) {
      const side = sideNow(), waves = [], add = (type, count, gap = 0.4) => waves.push({ type, count, gap, role: type === 'undead_archer' ? 'archer' : 'assault' });
      if (surge.tier === 1) {
        add('undead_zombie', 6); add('ladder', 2, 1.5); add('undead_skeleton', 6, 0.35); add('undead_swordsman', 3, 0.5); add('undead_archer', 3, 0.7);
      } else if (surge.tier === 2) {
        add('ram', 1); add('undead_zombie', 8, 0.3); add('ladder', 2, 1.5); add('undead_swordsman', 5, 0.45); add('undead_wraith', 2, 1); add('undead_archer', 3, 0.7);
      } else if (surge.tier === 4) {
        add('tower', 1); add('ram', 1); add('undead_zombie', 10, 0.3); add('undead_swordsman', 7, 0.4); add('undead_skeleton', 8, 0.3); add('undead_wraith', 4, 0.8); add('undead_rider', 4, 0.5); add('undead_archer', 4, 0.6); add('ladder', 2, 1.5);
      }
      surge.sides = surge.tier >= 3 ? [...new Set([side, ...lit().map((c) => c.road.side)])] : [side];
      surge.waves = waves;
    },

    beforeLaunch(surge) {
      if (surge.tier === 3) midnight();
      else bark(g, { 1: 'Come along, dears. Nice and slowly. The wake begins.', 2: 'Everybody behind the coffin. Two by two.', 4: 'The last candle, dears. Then lights out.' }[surge.tier], { force: true, mood: 'normal' });
    },

    rollTowerSquad() {
      const q = ['undead_swordsman', 'undead_zombie', 'undead_skeleton', 'undead_zombie'];
      if (rand() < 0.5) q[0] = 'undead_wraith';
      return q;
    },
  };
}
