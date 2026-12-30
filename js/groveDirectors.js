// js/groveDirectors.js
// The Walking Wood's warlords, plugged into the shared Siege Director like all the others.
//
//   LADY ROWAN - "The Planting"
//     Her owls bring golden acorns, and where one falls in your courtyard a tree grows (js/sim/grove.js). So the
//     Commander is wanted inside while her line is at the walls: which tree first, and who holds the wall?
//
//   OLD YEW - "The Moving Forest"
//     Nobody sees his army: it stands in woods round the castle, and they walk only where the Commander is not
//     looking (js/sim/woods.js). So where he stands decides which walls are left alone, and which have to do without.
//
//   HERN - "The Hunt"
//     The White Stag chooses the wall, and it goes where the fewest bows are; the whole hunt goes where it goes
//     (js/sim/hunt.js). So the player chooses the wall, by where the bows are posted, and what waits behind it.
import { WORLD_W, WORLD_H } from './castles.js';
import { bark, toast } from './sim/state.js';
import { emitPopup } from './particles.js';
import { clamp } from './utils.js';
import { FINAL_WAVE_SECONDS, SIEGE, realSeconds } from './config.js';
import { court as sharedCourt, SIDE, alive } from './court.js';
import { GROW, saplings, sown } from './sim/grove.js';
import { hidden, woods } from './sim/woods.js';
import { callHunt, dismount, joinHunt, leadLadders, lookAgain, packOf, stags } from './sim/hunt.js';

const court = (director, g, rand, host, lines) => sharedCourt(director, g, rand, host, lines, ['grove_archer', 'grove_gardener']);
const weak = (director, intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);
const GOLDEN = '#ffe391';
const NEXT_OWL = 7; // s after one was shot down
const NEXT_WOOD = 5; // s after one has gone

/** What all of them say of a Mother Root, the first time (`side`: which wall it is at). */
function tellOfRoots(g) {
  let told = false;
  g.events.on('rootUp', ({ side }) => {
    if (told) return;
    told = true;
    toast(g, `A ROOT IS UP THE ${SIDE[side].toUpperCase()} WALL`, 'Cut it up there, by hand. It starts again from the tree', GOLDEN);
  });
}

function rowanPersona(director, g, rand) {
  const c = court(director, g, rand, 1.7, {
    open: [
      'There was an oak where your Keep is. His name was Bartholomew.',
      'You have eleven beams in that gatehouse. I knew all eleven.',
    ],
    acorn: ['One for the courtyard. It gets the morning sun there.', 'Do not step on it. It is somebody.', 'Plant it deep. He likes to be deep.'],
    wakes: ['Good morning, dear. They are all around you. Off you go.', 'There. That is what your floor was before it was a floor.'],
    cut: ['That one was not even thirty seconds old.', 'You have done it AGAIN.', 'I will remember that one too.'],
    engine: ['It was fallen wood. I would never use any other.'],
    breach: ['Light at last. Things will grow in there now.', 'In, and mind the seedlings.'],
    cmd: ['Leave him lie. He is good for the soil.'],
    chatter: [
      'Four hundred and twelve. I counted them on the way here.',
      'Do you know what a wall is? It is a place where nothing grows, on purpose.',
      'I am not angry. The elm is angry.',
      'You burn wood to keep warm. In front of it.',
      'An acorn is very patient. I am less so.',
    ],
    late: ['It will be a lovely clearing, one day. And then not a clearing.'],
    himself: ['I will plant the last one myself.'],
  });
  let first = true, next = 0;
  g.sowMost = 0;
  tellOfRoots(g);
  g.events.on('acornFell', () => {
    c.say('acorn', { mood: 'glee' });
    if (first) toast(g, 'A TREE IS GROWING IN YOUR COURTYARD', 'Cut it down within 30 seconds: your Commander, or anyone with a blade', GOLDEN);
    first = false;
  });
  g.events.on('treeWoke', () => { c.say('wakes', { force: true, mood: 'glee' }); toast(g, 'THE TREE IS AWAKE', 'An Old Birch, inside your walls', '#ff9a7a'); });
  g.events.on('invaderDeath', ({ inv }) => {
    if (inv.type !== 'grove_sapling') return;
    c.say('cut', { mood: 'grumble' });
    emitPopup(g.fx, clamp(inv.x, 60, WORLD_W - 60), clamp(inv.y - 40, 40, WORLD_H - 40), 'CUT DOWN', '#ffe484', 13, { priority: true });
  });
  /** As many more owls as make `n` of them: one shot down is made good after a while. */
  const owls = (n) => { for (let i = alive(g, 'grove_owl'); i < n; i++) director.scheduleWave({ side: 'NESW'[Math.floor(rand() * 4)], type: 'grove_owl', role: 'assault', count: 1 }, 1 + (i % 4) * 2.4); };

  return {
    surges: [
      { id: 'rowan_1', name: 'The First Acorn', at: 36, tier: 1 },
      { id: 'rowan_2', name: 'Seedlings', at: 88, tier: 2 },
      { id: 'rowan_3', name: 'The Orchard', at: 140, tier: 3 },
      { id: 'rowan_4', name: 'The Old Forest', at: 190, tier: 4 },
    ],
    /** How soon the next tree wakes, or how many acorns are on their way. */
    meter() {
      const all = saplings(g);
      if (all.length) {
        const t = Math.max(...all.map((u) => u.growT));
        return { label: `${all.length} GROWING · ${Math.ceil(realSeconds(Math.max(0, GROW - t)))}s`, pct: t / GROW, hot: true };
      }
      const n = sown(g);
      return n ? { label: n > 1 ? `${n} ACORNS IN THE AIR` : 'AN ACORN IN THE AIR', pct: 1, hot: false } : { label: 'NOTHING GROWS', pct: 0, hot: false };
    },
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.tick(dt, 20, () => {});
      if (alive(g, 'grove_owl') >= g.sowMost || g.routing) next = g.time + NEXT_OWL;
      else if (g.time >= next) { next = g.time + NEXT_OWL; owls(alive(g, 'grove_owl') + 1); }
    },
    trickle(t, intel, group) {
      const [w0, w1 = w0] = weak(director, intel), side = rand() < 0.6 ? w0 : w1;
      const n = c.send(side, [['grove_guard', 50], ['grove_twigling', 26], ['grove_archer', 5], ['grove_fox', t > 80 ? 6 : 0]], Math.max(1, Math.round(group * (t < 70 ? 0.75 : t < 130 ? 1.05 : 1.25))));
      if (t > 28 && rand() < 0.3 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.8 ? 'ladder' : 'ram', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1 = s0, s2 = s1] = weak(director, intel);
      c.set(surge, c.waves({
        1: [[s0, 'ladder', 1], [s0, 'grove_guard', 5, 0.45], [s0, 'grove_archer', 2, 0.8], [s1, 'grove_twigling', 5, 0.35], [s1, 'ladder', 1]],
        2: [[s0, 'root', 1], [s0, 'grove_guard', 7, 0.35], [s0, 'grove_archer', 2, 0.6], [s0, 'grove_gardener', 1], [s1, 'ladder', 1], [s1, 'grove_twigling', 8, 0.25], [s1, 'grove_guard', 3, 0.4]],
        3: [[s0, 'root', 1], [s0, 'ram', 1], [s0, 'grove_guard', 11, 0.3], [s0, 'grove_archer', 3, 0.6], [s0, 'grove_gardener', 1], [s1, 'ladder', 1], [s1, 'grove_twigling', 11, 0.2], [s1, 'grove_guard', 6, 0.35], [s1, 'grove_fox', 3, 0.6], [s2, 'ladder', 1], [s2, 'grove_guard', 5, 0.4]],
        4: [[s0, 'root', 1], [s0, 'grove_lady', 1], [s0, 'grove_guard', 15, 0.24], [s0, 'grove_archer', 3, 0.5], [s0, 'grove_gardener', 2, 0.6], [s1, 'tower', 1], [s1, 'ram', 1], [s1, 'grove_guard', 9, 0.3], [s1, 'grove_twigling', 13, 0.2], [s1, 'grove_fox', 4, 0.5], [s2, 'ladder', 1], [s2, 'grove_guard', 8, 0.32], [s2, 'grove_archer', 2, 0.6]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      g.sowMost = surge.tier;
      owls(surge.tier);
      if (surge.tier === 4) director.at(6, () => c.say('himself', { force: true, dur: 5 }));
      bark(g, [
        'One acorn. Let us see what kind of people they are.',
        'Bring the old Mother up. She has walked far enough, let her put a root down.',
        'Three this time. An orchard. And tell the foxes they may go in.',
        'All of them. By the spring I want nobody to know that there was a castle.',
      ][surge.tier - 1], { force: true, dur: 5 });
    },
    rollTowerSquad: () => ['grove_guard', 'grove_guard', 'grove_guard', 'grove_guard'],
  };
}

function yewPersona(director, g, rand) {
  const c = court(director, g, rand, 1, {
    open: ['...', 'Do not mind us. We have always stood here.'],
    rooted: ['Knock, knock.', 'Up you go. Quietly. That was not quietly.', 'It is only roots. Roots do this.'],
    felled: ['Ah. That was my sister.', 'You can shoot at a wood. How very like you.', 'They have legs. Let them use them.'],
    engine: ['Cut one root. I have some more.'],
    breach: ['A door. In my day one just went round.', 'Now it is a clearing.'],
    cmd: ['Close his eyes for him. There.'],
    chatter: [
      'We have not moved.',
      'Look over there. No. Further over there.',
      'I was here when that Keep was a hill. It was a better hill.',
      'You blinked.',
      'Somebody counted the trees this morning. Ask him to count them again.',
      'I am in no hurry. I was in a hurry once, for about a century.',
    ],
    late: ['There are more of us than this morning. Or fewer of you.'],
    himself: ['I will come myself, then. Do look away.'],
  });
  const { heads: HEAD, most: MOST } = SIEGE.wood; // in each of them, and how many of them at once, by assault
  let tier = 0, next = 0, birch = 0, first = true, felled = 0;
  g.events.on('woodRooted', ({ side }) => {
    c.say('rooted', { mood: 'glee' });
    if (first) toast(g, `THE WOOD HAS CLIMBED THE ${SIDE[side].toUpperCase()} WALL`, 'Cut its roots up there. It walks only while your Commander is not on that wall', GOLDEN);
    first = false;
  });
  g.events.on('woodFelled', () => { if (felled++ % 3 === 0) c.say('felled', { mood: 'grumble' }); });
  const fill = (n, wait) => { for (let i = 0; i < n; i++) director.scheduleWave({ side: null, type: 'wood', count: 1 }, wait + i * 1.6); };
  let due = 0; // (those on their way to be planted)
  const more = (n, wait) => { due += n; fill(n, wait); };
  g.events.on('woodComes', () => { due = Math.max(0, due - 1); });

  return {
    surges: [
      { id: 'yew_1', name: 'Nothing Moved', at: 36, tier: 1 },
      { id: 'yew_2', name: 'Closer Than Before', at: 88, tier: 2 },
      { id: 'yew_3', name: 'The Trees Have Eyes', at: 140, tier: 3 },
      { id: 'yew_4', name: 'The Whole Forest', at: 190, tier: 4 },
    ],
    /** Who is in the next one. */
    inWood() {
      const n = Math.max(3, Math.round(HEAD[tier] * (0.9 + rand() * 0.2)));
      const all = Array.from({ length: n }, (_, i) => (i % 8 === 3 ? 'grove_archer' : i % 5 === 4 ? 'grove_twigling' : tier > 1 && i % 9 === 6 ? 'grove_fox' : 'grove_guard'));
      if (tier > 1 && ++birch % 5 < 2) all.push('grove_birch'); // (one of the trees was one of them: in two woods out of five)
      return all;
    },
    meter() {
      const all = woods(g), go = all.filter((s) => s.walks && s.entered).length;
      return { label: all.length ? `${all.length} WOOD${all.length > 1 ? 'S' : ''} · ${go ? `${go} WALKING` : 'NONE WALKS'}` : 'NO WOOD IN SIGHT', pct: Math.min(1, hidden(g) / 90), hot: go > 0 };
    },
    open() { c.say('open', { force: true, dur: 5 }); more(MOST[0], 1.5); },
    update(dt) {
      c.tick(dt, 20, () => {});
      if (woods(g).length + due >= MOST[tier] || director.elapsed > FINAL_WAVE_SECONDS || g.routing) next = director.elapsed + NEXT_WOOD;
      else if (director.elapsed >= next) { next = director.elapsed + NEXT_WOOD; more(1, 0); }
    },
    trickle: () => 0,
    resolveSurge(surge, intel) {
      const sides = weak(director, intel), n = Math.max(1, MOST[surge.tier] - woods(g).length - due);
      const rows = Array.from({ length: n }, (_, i) => [sides[i % sides.length], 'wood', 1]);
      if (surge.tier === 4) rows.push([sides[0], 'grove_yew', 1]);
      c.set(surge, c.waves(rows));
    },
    beforeLaunch(surge) {
      tier = surge.tier; due += surge.waves.filter((w) => w.type === 'wood').length;
      if (tier === 4) director.at(6, () => c.say('himself', { force: true, dur: 5 }));
      bark(g, [
        'Did you see that? No. Nor did I.',
        'We were always this close. You are thinking of another wood.',
        'Shut your eyes. We are only trees.',
        'Now. All of us. While he looks the other way.',
      ][surge.tier - 1], { force: true, dur: 5 });
    },
  };
}

const LEAD = 14; // s before an assault that the stag comes, or looks for another place

function hernPersona(director, g, rand) {
  const c = court(director, g, rand, 1, {
    open: ['Quiet. It is choosing.', 'Watch the stag. Everybody else will.'],
    runs: ['It runs. So do we.', 'After it! Leave the wall, there are others.', 'You have only made it angry. And quick.'],
    falls: ['It gets up again. It always has. Give it a moment.', 'There was one before that one, too.'],
    engine: ['Never mind the ladder. Keep up.'],
    breach: ['That is a gate, where I come from.', 'It is in the open. Run.'],
    cmd: ['He stood still. That is all it takes.'],
    chatter: [
      'Nobody is chasing you. We are only behind you.',
      'You smell of stone and soup.',
      'My hounds are foxes. They are cleverer, and they bill me.',
      'It likes a quiet place. You have been so good as to leave one.',
      'A castle is a very slow animal.',
      'I have never lost one yet. I have misplaced a few.',
    ],
    late: ['Nearly dark. Best time for it.'],
    himself: ['Mine, this one. You may all watch.'],
    foot: ['Good. I was getting stiff.', 'I walked behind it before I ever rode it.'],
  });
  let tier = 0, called = -99, first = true, coming = 0;
  const wall = (p) => SIDE[p.side].toUpperCase();
  g.events.on('stagRuns', ({ lair }) => {
    c.say('runs', { mood: 'glee' });
    if (first) toast(g, 'THE STAG RUNS, AND THE HUNT AFTER IT', `To the ${SIDE[lair.side]} wall. The third time, it falls`, GOLDEN);
    first = false;
  });
  g.events.on('invaderDeath', ({ inv }) => { if (inv.type === 'grove_stag') c.say('falls', { force: true, mood: 'grumble' }); });
  g.events.on('hernOnFoot', () => { c.say('foot', { force: true }); toast(g, 'HERN IS ON FOOT', 'And he can climb', '#ff9a7a'); });
  const bring = (type, wait) => {
    coming++;
    director.at(wait, () => { coming--; g.spawnInvader(type, director.pickRoad(weak(director)[coming % 2]).id, 'assault'); });
  };
  const upTo = (n) => { for (let i = stags(g).length + coming; i < n; i++) bring('grove_stag', (i % 3) * 1.5); };
  /** Everybody who comes in goes to a stag, the i-th of them. */
  const to = (i) => (u) => { const all = stags(g); if (all.length) joinHunt(g, u, all[i % all.length]); };
  const led = (i, rows) => { const s = stags(g)[i], side = s && s.lair ? s.lair.side : weak(director)[i % 2]; return c.waves(rows.map(([type, n, gap]) => [side, type, n, gap])).map((w) => ({ ...w, with: to(i) })); };

  return {
    surges: [
      { id: 'hern_1', name: 'The First Horn', at: 36, tier: 1 },
      { id: 'hern_2', name: 'The Foxes Are Out', at: 88, tier: 2 },
      { id: 'hern_3', name: 'Full Cry', at: 140, tier: 3 },
      { id: 'hern_4', name: 'The Wild Hunt', at: 190, tier: 4 },
    ],
    meter() {
      const all = stags(g).filter((s) => s.lair), s = all.find((o) => o.cfg.ridden) || all[0];
      if (!s) return { label: 'NO STAG IN SIGHT', pct: 0, hot: false };
      return { label: all.length > 1 ? `${all.length} STAGS` : `THE STAG: ${wall(s.lair)}${s.runs ? ', RUNNING' : s.called ? '' : '?'}`, pct: s.hp / s.maxHp, hot: !!s.called };
    },
    open() { c.say('open', { force: true, dur: 5 }); upTo(1); },
    update(dt) {
      c.tick(dt, 20, () => {});
      if (g.routing) return;
      leadLadders(g);
      const next = director.surges.find((s) => !s.launched);
      if (next && director.elapsed >= next.at - LEAD && !next.stag) {
        next.stag = true;
        for (const s of stags(g)) lookAgain(s);
        if (next.tier === 4) bring('grove_hern_up', 0);
        upTo(next.tier === 4 ? 3 : 1);
      }
      // (his hunt nearly gone, he comes himself)
      const he = tier === 4 && director.elapsed > called + 14 && g.remainingAttackers < 45 && stags(g).find((s) => s.cfg.ridden && s._stands);
      if (he) dismount(g, he);
    },
    trickle(t, intel, group) {
      const n = Math.max(1, Math.round(group * (t < 70 ? 0.7 : t < 130 ? 0.8 : 1.2))), i = Math.floor(rand() * 3);
      const kinds = Array.from({ length: n }, () => { const r = rand(); return r < 0.58 ? 'grove_guard' : r < 0.86 ? 'grove_twigling' : r < 0.93 || t < 80 ? 'grove_archer' : 'grove_fox'; });
      for (const w of led(i, kinds.map((k) => [k, 1]))) director.scheduleWave(w, 0);
      if (t > 28 && rand() < 0.3 * g.diff.siegeMul) director.scheduleWave(led(i, [['ladder', 1]])[0], 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge) {
      const G = 'grove_guard', T = 'grove_twigling', A = 'grove_archer', F = 'grove_fox', N = 'grove_gardener', B = 'grove_birch', L = 'ladder';
      c.set(surge, {
        1: () => led(0, [[L, 3, 1.2], [G, 8, 0.35], [A, 2, 0.8], [T, 5, 0.3]]),
        2: () => led(0, [[L, 4, 1.2], [G, 12, 0.3], [A, 2, 0.6], [N, 1], [T, 8, 0.24], [F, 3, 0.5]]),
        3: () => led(0, [[L, 5, 1.2], [G, 20, 0.26], [A, 4, 0.5], [N, 1], [B, 1], [T, 14, 0.2], [F, 5, 0.4]]),
        4: () => [...led(0, [[L, 5, 1], [G, 21, 0.24], [A, 4, 0.5], [B, 1], [T, 13, 0.2], [F, 4, 0.4]]), ...led(1, [[L, 4, 1], [G, 17, 0.28], [A, 4, 0.5], [T, 11, 0.2], [F, 3, 0.4]]), ...led(2, [[L, 4, 1], [G, 17, 0.28], [A, 4, 0.5], [T, 11, 0.2], [F, 3, 0.4]])],
      }[surge.tier]());
    },
    beforeLaunch(surge) {
      tier = surge.tier; called = director.elapsed;
      for (const s of stags(g)) callHunt(g, s);
      if (tier === 4) director.at(6, () => c.say('himself', { force: true, dur: 5 }));
      bark(g, [
        'There. That wall. Off you go.',
        'It has found a better one. It always does.',
        'Loose the foxes. All of them, and do not get in front.',
        'Three horns, three walls. Try to keep up with yourselves.',
      ][surge.tier - 1], { force: true, dur: 5 });
    },
    rollTowerSquad: () => ['grove_guard', 'grove_guard', 'grove_guard', 'grove_guard'],
  };
}

export const GROVE_PERSONAS = { rowan: rowanPersona, yew: yewPersona, hern: hernPersona };
