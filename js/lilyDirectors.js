// js/lilyDirectors.js
// The Lily Kingdom's three warlords, plugged into the shared Siege Director like the ork and
// undead personas: the director keeps the bookkeeping, the persona decides what to send, where
// and when, and talks while doing it.
//
//   DUKE VALMONT THE COURTEOUS - "The Charge"
//     Knights enter by the door. He names one gate long before each assault, and it is always
//     true; rams and heavy foot open it. And once in each assault, as soon as there is a gap in
//     the walls, a horn blows and his lances ride through it (js/sim/charge.js). The last charge
//     he leads himself, gap or no gap.
//
//   JEHANNE THE SHEPHERDESS - "All of Us"
//     Every assault goes to ONE wall: a sea of peasants, all the ladders it has room for, and she
//     is the first one up. While her banner stands a broken ladder is soon replaced, and they don't run; bring her down and they all do
//     (js/sim/lily.js). In the last assault she gets up again, once.
//
//   SIR PERRIN SKYLARK - "From the Sky"
//     Young, vain, and he speaks in rhyme. Nothing but flyers, more of them every time: at one wall,
//     at two, at all of them and the yard. In the last assault he comes himself, for your Commander.

import { DEFENDERS } from './config.js';
import { bark, toast, sfx } from './sim/state.js';
import { court as sharedCourt, SIDE } from './court.js';
import { soundCharge, stepCharge } from './sim/charge.js';
import { raiseBanner, bannerUp } from './sim/lily.js';

const KNIGHTS = new Set(['lily_knight', 'lily_tourney', 'lily_valmont']);

/** Their court: who shoots, and the rest is shared (js/court.js). */
const court = (director, g, rand, host, lines) => sharedCourt(director, g, rand, host, lines, ['lily_bowman', 'lily_maiden']);

// ================================================================== VALMONT
const BREATH = 20; // s between two charges, at least: the men in the gap can get up again
const LANCES = [5, 7, 9, 12]; // in the charge of each assault, himself among the last

function valmontPersona(director, g, rand) {
  const c = court(director, g, rand, 1.25, {
    open: [
      'Good evening! I am Valmont. I shall be taking your castle, and I do apologise for the noise.',
      'Sir! Madam! I come to you by the front door, as one should.',
    ],
    ram: ['We knocked. Twice. Now we knock harder.'],
    insult: [
      'An arrow? At a KNIGHT? Were you raised in a barn?',
      'Shot from a wall! There are RULES, sir!',
      'I see. So it is to be THAT sort of evening.',
    ],
    honour: ['Well struck! Write down that man\'s name.', 'Sword to sword! Finally, some manners.'],
    engine: ['That was a gift from my aunt.', 'Splendid throw. Do send me the bill.'],
    breach: ['Ah, you have opened. How kind!', 'The door is open. It would be rude not to.'],
    cmd: ['Your champion has fallen! Hats off, everyone. HATS. OFF.'],
    chatter: [
      'Do take your time. We have brought chairs.',
      'I would never strike an unannounced wall. What would mother say?',
      'My compliments to your masons. Lovely brickwork.',
      'Swords, please. Bows are for rabbits.',
    ],
    shut: ['Not one hole in it! My compliments. The horses are bored.'],
    late: ['You are the finest hosts I have ever besieged.'],
    charge: ['LANCES! Through the gap, gentlemen, and do say good evening!', 'A way in! Sound the horn! Wipe your hooves!'],
    lead: ['This one I shall ride myself. LANCES, WITH ME!'],
  });
  const { st } = c;
  const gates = [...new Set(g.castle.segments.filter((s) => !s.inner && s.kind === 'gate').map((s) => s.side))];
  if (!gates.length) gates.push(...director.allSides);
  st.gate = gates[Math.floor(rand() * gates.length) % gates.length];
  st.lances = 0; // the assault whose charge is still to come
  st.rode = -99;

  /** The gate he names next: one already open, or another than the last. */
  function nameGate() {
    const open = gates.find((sd) => g.castle.segments.some((s) => s.side === sd && s.kind === 'gate' && g.breached.has(s.id)));
    const others = gates.filter((sd) => sd !== st.gate);
    st.gate = open || (others.length && rand() < 0.6 ? others[Math.floor(rand() * others.length) % others.length] : st.gate);
    return st.gate;
  }
  /** The wall beside it, where his footmen keep the garrison busy. */
  const beside = (intel) => (director.rankedSides('weakest', intel).find((r) => r.side !== st.gate) || { side: st.gate }).side;
  /** The widest gap there is: the one with most of its neighbours down too, and sooner where his army stands. */
  function gap() {
    const down = g.castle.segments.filter((s) => !s.inner && g.breached.has(s.id) && s.dockPoint && s.entryPoint);
    const wide = (s) => down.filter((o) => o !== s && Math.hypot(o.x + o.w / 2 - s.x - s.w / 2, o.y + o.h / 2 - s.y - s.h / 2) < 95).length + (s.side === st.gate ? 0.5 : 0) + (s.kind === 'gate' ? 0.25 : 0);
    return down.reduce((a, s) => (!a || wide(s) > wide(a) ? s : a), null);
  }
  function charge() {
    const last = st.lances === 4, open = gap();
    const at = open || (last ? g.castle.segments.find((s) => !s.inner && s.side === st.gate && s.kind === 'gate') || director.pickRamTarget(st.gate, null, true) : null);
    if (!at) return;
    const riders = Array(LANCES[st.lances - 1]).fill('lily_tourney');
    if (last) riders[0] = 'lily_valmont';
    if (!soundCharge(g, at, riders)) return;
    st.lances = 0;
    st.rode = director.elapsed;
    sfx(g, 'warlordPower', 'valmont');
    toast(g, last ? 'THE DUKE HIMSELF!' : 'THE CHARGE!', open ? `${riders.length} lances ride through the gap: put men in their way` : `${riders.length} lances ride at the ${at.name}`, '#f0a596');
    c.say(last ? 'lead' : 'charge', { force: true, mood: 'rage' });
  }

  g.events.on('invaderDeath', ({ inv, sourceType }) => {
    if (!KNIGHTS.has(inv.type)) return;
    const shot = !!(DEFENDERS[sourceType] && DEFENDERS[sourceType].proj) || sourceType === 'oil';
    c.say(shot ? 'insult' : 'honour', { mood: shot ? 'grumble' : 'glee', gap: 14 });
  });

  return {
    surges: [
      { id: 'valmont_1', name: 'The First Challenge', at: 36, tier: 1, warn: 10 },
      { id: 'valmont_2', name: 'A Louder Knock', at: 88, tier: 2, warn: 10 },
      { id: 'valmont_3', name: 'The Lists Are Open', at: 140, tier: 3, warn: 10 },
      { id: 'valmont_4', name: 'The Grand Tourney', at: 190, tier: 4, warn: 10 },
    ],
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.tick(dt);
      stepCharge(g, dt);
      // (a gap left open from the assault before will do; in the last he waits for one a while, and rides anyway)
      const since = director.elapsed - st.from;
      if (st.lances && !g.charge && since > 2 && director.elapsed - st.rode > BREATH && (gap() || (st.lances === 4 && since > 13))) charge();
    },
    trickle(t, intel, group) {
      const side = rand() < 0.75 ? st.gate : beside(intel);
      const n = c.send(side, t < 50
        ? [['lily_footman', 62], ['lily_bowman', 22], ['lily_knight', 16]]
        : [['lily_footman', 40], ['lily_bowman', 20], ['lily_knight', 32]], Math.max(1, Math.round(group * 0.65)));
      if (t > 34 && rand() < 0.30 * g.diff.siegeMul) {
        const kind = rand() < 0.7 ? 'ram' : 'ladder';
        director.scheduleWave({ side: kind === 'ram' ? st.gate : beside(intel), type: kind, count: 1 }, 1.2 + rand() * 1.8);
      }
      return n;
    },
    resolveSurge(surge, intel) {
      const s0 = nameGate(), s1 = beside(intel);
      c.set(surge, c.waves({
        1: [[s0, 'ram', 1], [s0, 'lily_footman', 8, 0.35], [s0, 'lily_knight', 2, 0.6], [s0, 'lily_bowman', 3, 0.7], [s1, 'ladder', 1], [s1, 'lily_footman', 4]],
        2: [[s0, 'ram', 1], [s0, 'lily_knight', 5, 0.5], [s0, 'lily_footman', 5], [s0, 'lily_bowman', 4, 0.6], [s0, 'lily_maiden', 1], [s1, 'ladder', 1], [s1, 'lily_footman', 5]],
        3: [[s0, 'ram', 2, 3], [s0, 'lily_knight', 6, 0.5], [s0, 'lily_footman', 5], [s0, 'lily_maiden', 1], [s1, 'tower', 1], [s1, 'lily_footman', 5], [s1, 'lily_bowman', 4, 0.6]],
        4: [[s0, 'ram', 2, 3], [s0, 'lily_knight', 8, 0.45], [s0, 'lily_maiden', 2, 1], [s0, 'lily_bowman', 4, 0.6], [s1, 'tower', 1], [s1, 'lily_footman', 7], [s1, 'lily_knight', 3, 0.6]],
      }[surge.tier]));
      const where = SIDE[s0] || 'main';
      bark(g, [
        `I shall knock at your ${where} gate shortly. Do dress for it.`,
        `The ${where} gate, in ten. You have my word, and my rams.`,
        `Gentlemen, the ${where} gate! Keep the horses out of sight, please.`,
        `The ${where} gate. Everyone. I shall be along myself.`,
      ][surge.tier - 1], { force: true, dur: 5 });
    },
    beforeLaunch(surge) {
      if (st.lances) c.say('shut', { force: true, mood: 'grumble' }); // (the walls held: that charge never came)
      st.lances = surge.tier;
      st.from = director.elapsed;
      if (surge.tier === 2) c.say('ram', { mood: 'rage' });
    },
    rollTowerSquad: () => c.squad('lily_knight', 'lily_footman'),
  };
}

// ================================================================== JEHANNE
const SPARE = 3; // s between two pairs of backup ladders

function jehannePersona(director, g, rand) {
  const c = court(director, g, rand, 1, {
    open: [
      'I am Jehanne. I keep sheep. Tonight I also need your wall.',
      'They told me this castle cannot be taken. They said the same about the goose.',
    ],
    down: ['Home, all of you! Go! ...I will come and fetch you again.', 'Ow. Right. Everybody out. Same again shortly.'],
    rise: ['I have been kicked by cows harder than that. UP! ALL OF YOU, UP!'],
    engine: ['That was my uncle\'s barn door. He will want a word.', 'Never mind. Find another tree.'],
    breach: ['A gate! See? You only have to lean on it together.', 'Through there! Mind the stones, Bertrand!'],
    cmd: ['Is that their best one? He looks tired. Let him lie.'],
    chatter: [
      'Nobody pushes. There is wall enough for everyone.',
      'Yes, Bertrand, you may bring the pitchfork.',
      'If I can count sheep, I can count archers.',
      'My voices say left. My feet say straight on.',
      'Who brought a chicken? No. Keep it. We might be here a while.',
    ],
    late: ['One more time. I am not walking all the way home to try again tomorrow.'],
  });
  const { st } = c;
  st.spareAt = 0;
  /** The wall for the next assault: the weakest, but not the same one twice. */
  function nameWall(intel) {
    const all = director.rankedSides('weakest', intel).map((r) => r.side);
    st.side = all.find((s) => s !== st.side) || all[0];
    return st.side;
  }

  g.events.on('invaderDeath', ({ inv }) => { if (inv.cfg.banner) c.say('down', { force: true, mood: 'grumble' }); });
  g.events.on('bannerRises', () => {
    sfx(g, 'warlordPower', 'jehanne');
    toast(g, 'SHE GETS UP AGAIN!', 'Bring her down once more, and it is over', '#f0a596');
    c.say('rise', { force: true, mood: 'rage' });
  });

  return {
    surges: [
      { id: 'jehanne_1', name: 'The Whole Village', at: 36, tier: 1, warn: 10 },
      { id: 'jehanne_2', name: 'And the Next Village', at: 88, tier: 2, warn: 10 },
      { id: 'jehanne_3', name: 'Everyone They Know', at: 140, tier: 3, warn: 10 },
      { id: 'jehanne_4', name: 'All of Us', at: 190, tier: 4, warn: 10 },
    ],
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.tick(dt);
      // while she stands there is always another ladder on its way to a place on her wall that has lost its own
      if (director.elapsed < st.spareAt) return;
      st.spareAt = director.elapsed + SPARE;
      if (bannerUp(g) && director.elapsed - st.from > 10 && director.freeSlots(['ladder']).some((q) => q.side === st.wall)) director.scheduleWave({ side: st.wall, type: 'ladder', count: 1 });
    },
    trickle(t, intel, group) {
      const side = st.side || director.rankedSides('weakest', intel)[0].side;
      const n = c.send(side, [['lily_peasant', 60], ['lily_footman', 24], ['lily_bowman', 16]], Math.max(2, Math.round(group * 0.75)));
      if (t > 24 && rand() < 0.25 * g.diff.siegeMul) director.scheduleWave({ side, type: 'ladder', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const s = nameWall(intel), pairs = c.pairs(s);
      c.set(surge, c.waves({
        1: [[s, 'lily_jehanne', 1, 0], [s, 'ladder', pairs, 1], [s, 'lily_peasant', 60, 0.07], [s, 'lily_footman', 8, 0.4], [s, 'lily_bowman', 4, 0.5], [s, 'ram', 1]],
        2: [[s, 'lily_jehanne', 1, 0], [s, 'ladder', pairs, 1], [s, 'lily_peasant', 70, 0.07], [s, 'lily_footman', 10, 0.35], [s, 'lily_knight', 4, 0.5], [s, 'ram', 1], [s, 'lily_bowman', 6, 0.5]],
        3: [[s, 'lily_jehanne', 1, 0], [s, 'ladder', pairs, 1], [s, 'lily_peasant', 80, 0.07], [s, 'lily_footman', 12, 0.35], [s, 'lily_knight', 8, 0.4], [s, 'ram', 1], [s, 'tower', 1], [s, 'lily_bowman', 8, 0.4]],
        4: [[s, 'lily_jehanne', 1, 0], [s, 'ladder', pairs, 1], [s, 'lily_peasant', 92, 0.07], [s, 'lily_footman', 16, 0.3], [s, 'lily_knight', 12, 0.4], [s, 'ram', 2, 3], [s, 'tower', 1], [s, 'lily_bowman', 10, 0.4]],
      }[surge.tier]));
      surge.waves[0].with = (u) => raiseBanner(g, u, surge.tier === 4 ? 1 : 0);
      const where = SIDE[s];
      bark(g, [
        `The ${where} wall. All of us. I go first.`,
        `The ${where} wall this time! Bring the ladders, and the ones we broke.`,
        `The ${where} wall! Nobody stays behind to mind the soup.`,
        `The ${where} wall. Every last one of you. I am not coming back down.`,
      ][surge.tier - 1], { force: true, dur: 5 });
    },
    beforeLaunch() { sfx(g, 'warlordPower', 'jehanne'); st.wall = st.side; st.from = director.elapsed; },
    rollTowerSquad: () => c.squad('lily_knight', 'lily_footman'),
  };
}

// ================================================================== PERRIN
function perrinPersona(director, g, rand) {
  const c = court(director, g, rand, 1, {
    open: [
      'Look up, look up, you folk below! Sir Perrin\'s here to start the show!',
      'You built it tall, you built it wide. Did no one think of the UPPER side?',
    ],
    shot: ['You shot my friend! That\'s hardly fair. He looked so splendid in the air!', 'A cheap shot, that! A lucky dart! You have no eye at all for art!'],
    kill: ['One archer less, one verse the more! I bow. You\'re welcome. Now, encore!', 'He never saw what struck him down. It had more feathers than his gown!'],
    engine: ['You broke my engine? Have it, do! It only ever blocked the view!'],
    breach: ['A hole? How quaint! Let footmen crawl. I hardly use the doors at all!'],
    cmd: ['Your hero naps upon the floor! I\'ll write him in at stanza four!'],
    chatter: [
      'The wind is fair, the moon is bright. I DO look wonderful tonight!',
      'Your yard looks empty from up here. I\'ll drop in later. Bring some beer!',
      'Keep staring at the gate, my dears. The best of it is past your ears!',
      'What rhymes with "rampart"? Never mind. I\'ll land on it, and then we\'ll find.',
    ],
    late: ['The final verse! The final bow! Do try to keep your heads up now!'],
  });
  const weak = (intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);

  g.events.on('invaderDeath', ({ inv }) => { if (inv.cfg.fly) c.say('shot', { mood: 'grumble', gap: 14 }); });
  g.events.on('defenderDeath', ({ sourceType }) => { if (/^lily_(pegasus|griffin|perrin)$/.test(sourceType)) c.say('kill', { mood: 'glee', gap: 14 }); });

  return {
    surges: [
      { id: 'perrin_1', name: 'The Overture', at: 36, tier: 1 },
      { id: 'perrin_2', name: 'Feathers and Steel', at: 88, tier: 2 },
      { id: 'perrin_3', name: 'The Aerial Ballet', at: 140, tier: 3 },
      { id: 'perrin_4', name: 'The Whole Sky', at: 190, tier: 4 },
    ],
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) { c.tick(dt); },
    trickle(t, intel, group) {
      const [s0, s1 = s0] = weak(intel), side = rand() < 0.5 ? s0 : s1;
      const n = c.send(side, [['lily_footman', 50], ['lily_bowman', 36], ['lily_peasant', 14]], Math.max(1, Math.round(group * 0.55)));
      if (t > 40 && rand() < 0.2 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.7 ? 'ladder' : 'ram', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [a, b = a, d = b, e = d] = weak(intel), busy = e; // (where most of the garrison stands, his few foot)
      const P = 'lily_pegasus', wall = (side, n) => [side, P, n, 0.3, 'wall'];
      c.set(surge, c.waves({
        1: [wall(a, 6), [busy, 'lily_footman', 6, 0.35], [busy, 'lily_bowman', 4, 0.5], [busy, 'ladder', 1]],
        2: [wall(a, 5), wall(b, 5), [busy, 'lily_footman', 7, 0.4], [busy, 'lily_bowman', 4, 0.5], [busy, 'ram', 1]],
        3: [wall(a, 3), wall(b, 3), wall(d, 3), wall(e, 3), [a, P, 4, 0.3, 'yard'], [busy, 'lily_footman', 8, 0.4], [busy, 'lily_bowman', 5, 0.45], [busy, 'ladder', 1]],
        4: [wall(a, 6), wall(b, 6), wall(d, 5), wall(e, 5), [a, P, 4, 0.3, 'yard'], [b, P, 4, 0.3, 'yard'], [a, 'lily_griffin', 1, 0, 'wall'], [b, 'lily_griffin', 1, 0, 'gate'], [d, 'lily_griffin', 1, 0, 'wall'], [a, 'lily_perrin', 1, 0, 'commander'],
          [busy, 'lily_footman', 9, 0.35], [busy, 'lily_bowman', 5, 0.45], [busy, 'ram', 1]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      sfx(g, 'warlordPower', 'perrin');
      bark(g, [
        'Six riders first! One wall to try! The rest of us are still too high!',
        'Two walls at once, ten riders more! You cannot stand at every door!',
        'Now EVERY wall, and then your yard! One does so hate to make it hard!',
        'The whole wide sky, and ME, in gold! Your Commander? He looks rather old!',
      ][surge.tier - 1], { force: true, mood: 'rage' });
    },
    rollTowerSquad: () => c.squad('lily_knight', 'lily_footman'),
  };
}

export const LILY_PERSONAS = { valmont: valmontPersona, jehanne: jehannePersona, perrin: perrinPersona };
