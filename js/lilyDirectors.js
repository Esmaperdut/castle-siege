// js/lilyDirectors.js
// The Lily Kingdom's three warlords, plugged into the shared Siege Director like the ork and
// undead personas: the director keeps the bookkeeping, the persona decides what to send, where
// and when, and talks while doing it.
//
//   DUKE VALMONT THE COURTEOUS - "The Challenge"
//     Knights enter by the door. He names one gate long before each assault, and it is always
//     true. Rams and heavy foot open it, the lances ride through. A knight of his felled by bow
//     or oil is an insult and fills his OUTRAGE; one beaten sword in hand calms him. Full: the
//     GRAND CHARGE at the gate he named.
//
//   YSOLDE OF THE MERE - "The Blessed Crusade"
//     Crowds of peasants with ladders, Maidens behind them. Every Maiden alive on the field
//     fills her GRACE. Full: a MIRACLE, the whole army is healed and blessed at once.
//
//   SIR PERRIN SKYLARK - "From the Sky"
//     Young, vain, and he speaks in rhyme. His foot only keeps your walls busy; the war is won
//     from above. APPLAUSE grows with time and with every man his flyers strike down, and falls
//     with every flyer you shoot. Full: THE SKY FALLS, a flight of Pegasus into the yard.

import { DEFENDERS } from './config.js';
import { bark, toast, sfx } from './sim/state.js';
import { court as sharedCourt, SIDE, alive } from './court.js';
import { blessUnit } from './sim/lily.js';
import { emitBurst } from './particles.js';

const FLYERS = new Set(['lily_pegasus', 'lily_griffin']);
const KNIGHTS = new Set(['lily_knight', 'lily_tourney']);

/** Their court: who shoots, and the rest is shared (js/court.js). */
const court = (director, g, rand, host, lines) => sharedCourt(director, g, rand, host, lines, ['lily_bowman', 'lily_maiden']);

// ================================================================== VALMONT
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
    breach: ['Ah, you have opened. How kind! In we go, gentlemen, wipe your boots.', 'The door is open. It would be rude not to.'],
    cmd: ['Your champion has fallen! Hats off, everyone. HATS. OFF.'],
    chatter: [
      'Do take your time. We have brought chairs.',
      'I would never strike an unannounced wall. What would mother say?',
      'My compliments to your masons. Lovely brickwork.',
      'Swords, please. Bows are for rabbits.',
    ],
    griffin: ['And from ABOVE, the king\'s own beast! One does like to be thorough.', 'You kept looking at the ram. How polite of you!'],
    late: ['You are the finest hosts I have ever besieged.'],
    charge: ['ENOUGH! Lances! Teach them courtesy!', 'I have asked NICELY! CHARGE!'],
  });
  const { st } = c;
  const gates = [...new Set(g.castle.segments.filter((s) => !s.inner && s.kind === 'gate').map((s) => s.side))];
  if (!gates.length) gates.push(...director.allSides);
  st.gate = gates[Math.floor(rand() * gates.length) % gates.length];

  /** The gate he names next: one already open, or another than the last. */
  function nameGate() {
    const open = gates.find((sd) => g.castle.segments.some((s) => s.side === sd && s.kind === 'gate' && g.breached.has(s.id)));
    const others = gates.filter((sd) => sd !== st.gate);
    st.gate = open || (others.length && rand() < 0.6 ? others[Math.floor(rand() * others.length) % others.length] : st.gate);
    return st.gate;
  }
  /** The wall beside it, where his footmen keep the garrison busy. */
  const beside = (intel) => (director.rankedSides('weakest', intel).find((r) => r.side !== st.gate) || { side: st.gate }).side;

  g.events.on('invaderDeath', ({ inv, sourceType }) => {
    if (!KNIGHTS.has(inv.type)) return;
    const shot = !!(DEFENDERS[sourceType] && DEFENDERS[sourceType].proj) || sourceType === 'oil';
    c.add(shot ? 14 : -10);
    c.say(shot ? 'insult' : 'honour', { mood: shot ? 'grumble' : 'glee', gap: 9 });
  });

  return {
    surges: [
      { id: 'valmont_1', name: 'The First Challenge', at: 36, tier: 1, warn: 10 },
      { id: 'valmont_2', name: 'A Louder Knock', at: 88, tier: 2, warn: 10 },
      { id: 'valmont_3', name: 'The Lists Are Open', at: 140, tier: 3, warn: 10 },
      { id: 'valmont_4', name: 'The Grand Tourney', at: 190, tier: 4, warn: 10 },
    ],
    meter: () => ({ label: 'OUTRAGE', pct: st.pct / 100, hot: st.pct >= 80 }),
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.add(dt * 0.3);
      c.tick(dt, 14, (n) => {
        sfx(g, 'warlordPower', 'valmont');
        toast(g, 'GRAND CHARGE!', `Lances ride at the ${SIDE[st.gate]} gate`, '#f0a596');
        c.say('charge', { force: true, mood: 'rage' });
        director.scheduleWave({ side: st.gate, type: 'lily_tourney', role: 'assault', count: 3 + Math.min(4, n), gap: 0.35 });
      });
    },
    trickle(t, intel, group) {
      const side = rand() < 0.75 ? st.gate : beside(intel);
      const n = c.send(side, t < 50
        ? [['lily_footman', 62], ['lily_bowman', 22], ['lily_knight', 16]]
        : [['lily_footman', 40], ['lily_bowman', 20], ['lily_knight', 28], ['lily_tourney', t > 110 ? 12 : 5]], Math.max(1, Math.round(group * 0.65)));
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
        3: [[s0, 'ram', 2, 3], [s0, 'lily_knight', 5, 0.5], [s0, 'lily_tourney', 5, 0.4], [s0, 'lily_footman', 4], [s0, 'lily_maiden', 1], [s1, 'tower', 1], [s1, 'lily_footman', 5], [s1, 'lily_bowman', 4, 0.6]],
        4: [[s0, 'ram', 2, 3], [s0, 'lily_knight', 7, 0.45], [s0, 'lily_tourney', 6, 0.35], [s0, 'lily_maiden', 2, 1], [s0, 'lily_bowman', 4, 0.6], [s1, 'tower', 1], [s1, 'lily_footman', 7], [s1, 'lily_knight', 3, 0.6]],
      }[surge.tier]));
      const where = SIDE[s0] || 'main';
      bark(g, [
        `I shall knock at your ${where} gate shortly. Do dress for it.`,
        `The ${where} gate, in ten. You have my word, and my rams.`,
        `Gentlemen, the ${where} gate! Lances behind the ram, please.`,
        `The ${where} gate. Everyone. It has been a pleasure, sir.`,
      ][surge.tier - 1], { force: true, dur: 5 });
    },
    beforeLaunch(surge) {
      if (surge.tier === 4) {
        // his last knock comes from two sides: the Griffin lands on that gate as the first ram strikes it
        const gate = st.gate;
        const struck = () => g.sieges.some((s) => s.kind === 'ram' && s.state === 'attack' && g.segmentById.get(s.segId).side === gate);
        c.when(struck, 19, () => {
          c.say('griffin', { force: true, mood: 'glee' });
          director.scheduleWave({ side: gate, type: 'lily_griffin', role: 'assault', land: 'gate' });
        });
      }
      if (surge.tier === 4) { st.pct = 100; st.cd = 0; }
      if (surge.tier === 2) c.say('ram', { force: true, mood: 'rage' });
    },
    rollTowerSquad: () => c.squad('lily_knight', 'lily_footman'),
  };
}

// ================================================================== YSOLDE
function ysoldePersona(director, g, rand) {
  const c = court(director, g, rand, 1.1, {
    open: [
      'Be not afraid. The Mere has seen this night already. You were very brave.',
      'I bring you ten thousand prayers. Most of them have pitchforks.',
    ],
    maiden: ['You have put out a light. The dark will remember.', 'She forgives you. I am still deciding.'],
    engine: ['Only wood, my children. Faith does not splinter.'],
    breach: ['See? Even stone kneels.', 'The wall weeps, and opens. Walk softly.'],
    cmd: ['Hush. He is only sleeping.', 'The shining one rests. Sing to him.'],
    chatter: [
      'Climb, little ones. The water will catch you.',
      'Do not hate them. It makes the hands shake.',
      'I held a candle for each of you. I am running out of candles.',
      'Your walls are tired. Let them lie down.',
      'Listen. The frogs have stopped.',
    ],
    griffin: ['You sent someone to close it. How kind. Let him rest now.', 'Leave the stones where they fell, child.'],
    late: ['How long you hold your breath. Let it go.'],
    miracle: ['RISE, my children. You are not hurt. You were never hurt.', 'The water rises! Drink, and stand!'],
  });
  const { st } = c;
  const weak = (intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);

  g.events.on('invaderDeath', ({ inv }) => {
    if (inv.type !== 'lily_maiden') return;
    c.add(-10);
    c.say('maiden', { mood: 'grumble', gap: 9 });
  });

  function miracle() {
    let n = 0;
    for (const u of g.invaders) {
      if (u.state === 'death' || u.remove || !u.entered || u.insideTower || u.cfg.faction !== 'lily') continue;
      u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.4);
      u.fleeT = 0;
      blessUnit(g, u, 25);
      emitBurst(g.fx, u.x, u.y - 20, { count: 3, kind: 'ember', color: '#bfeaf2', speed: 30, life: 0.9, size: 2, gravity: -60 });
      n++;
    }
    sfx(g, 'warlordPower', 'ysolde');
    toast(g, 'A MIRACLE!', `${n} of her faithful are healed and blessed`, '#9fdcea');
    c.say('miracle', { force: true, mood: 'rage' });
  }

  return {
    surges: [
      { id: 'ysolde_1', name: 'The Pilgrims', at: 36, tier: 1 },
      { id: 'ysolde_2', name: 'Candles in the Dark', at: 88, tier: 2 },
      { id: 'ysolde_3', name: 'The Procession', at: 140, tier: 3 },
      { id: 'ysolde_4', name: 'The Mere Rises', at: 190, tier: 4 },
    ],
    meter: () => ({ label: 'GRACE', pct: st.pct / 100, hot: st.pct >= 80 }),
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.add(dt * (0.4 + Math.min(4, alive(g, 'lily_maiden')) * 0.7));
      c.tick(dt, 12, miracle);
    },
    trickle(t, intel, group) {
      const [s0, s1 = s0] = weak(intel);
      const side = rand() < 0.6 ? s0 : s1;
      let n = c.send(side, [['lily_peasant', 66], ['lily_footman', 20], ['lily_bowman', 14]], Math.max(2, Math.round(group * 0.75)));
      if (alive(g, 'lily_maiden') < 2 && rand() < 0.35) n += c.send(side, [['lily_maiden', 1]], 1);
      if (t > 24 && rand() < 0.32 * g.diff.siegeMul) director.scheduleWave({ side, type: t > 120 && rand() < 0.2 ? 'tower' : 'ladder', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1 = s0, s2 = s1] = weak(intel);
      c.set(surge, c.waves({
        1: [[s0, 'lily_peasant', 11, 0.25], [s0, 'ladder', 1], [s0, 'lily_maiden', 1], [s1, 'lily_peasant', 9, 0.25], [s1, 'ladder', 1], [s1, 'lily_bowman', 3, 0.6]],
        2: [[s0, 'lily_peasant', 12, 0.25], [s0, 'ladder', 1], [s0, 'lily_maiden', 1], [s0, 'lily_footman', 4], [s1, 'lily_peasant', 10, 0.25], [s1, 'ladder', 1], [s1, 'lily_maiden', 1], [s1, 'lily_bowman', 4, 0.6]],
        3: [[s0, 'tower', 1], [s0, 'lily_peasant', 12, 0.25], [s0, 'lily_maiden', 2, 1], [s0, 'lily_knight', 3, 0.6], [s0, 'lily_bowman', 4, 0.6], [s1, 'ram', 1], [s1, 'lily_peasant', 12, 0.25], [s1, 'lily_footman', 5], [s1, 'lily_maiden', 1], [s2, 'ladder', 1], [s2, 'lily_peasant', 8, 0.25]],
        4: [[s0, 'tower', 1], [s0, 'ladder', 1], [s0, 'lily_peasant', 14, 0.2], [s0, 'lily_knight', 5, 0.5], [s0, 'lily_maiden', 2, 1], [s1, 'ladder', 1], [s1, 'ram', 1], [s1, 'lily_peasant', 12, 0.2], [s1, 'lily_footman', 6], [s1, 'lily_maiden', 2, 1], [s1, 'lily_bowman', 5, 0.5], [s2, 'ladder', 1], [s2, 'lily_peasant', 10, 0.25]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      if (surge.tier === 4) {
        st.pct = 100; st.cd = 6; // (once her last crusade is on the field)
        // the Griffin waits for a hole in the wall, and comes down on the men sent to close it
        const open = () => g.castle.segments.some((s) => !s.inner && g.breached.has(s.id)) && g.defenders.some((d) => d.cfg.repair && d.state !== 'death');
        c.when(open, 19, () => {
          c.say('griffin', { force: true });
          director.scheduleWave({ side: weak()[0], type: 'lily_griffin', role: 'assault', land: 'mason' });
        });
      }
      bark(g, [
        'Go to them, children. Gently.',
        'Light the candles. Walk where I walk.',
        'All together now, and sing.',
        'The Mere is rising. Nobody will be left behind.',
      ][surge.tier - 1], { force: true, mood: 'rage' });
    },
    rollTowerSquad: () => c.squad('lily_knight', 'lily_footman'),
  };
}

// ================================================================== PERRIN
function perrinPersona(director, g, rand) {
  const c = court(director, g, rand, 1.25, {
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
    falls: ['Applause, applause! The heavens split! Look up, you lot! We\'re IN for it!', 'THE SKY! THE SKY! Now, all together! It looks like rather KNIGHTLY weather!'],
  });
  const { st } = c;
  const weak = (intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);
  // (his flyers don't care for walls: they come from the side the garrison looks at least)
  const fly = (n, side) => director.scheduleWave({ side: side || weak()[0], type: 'lily_pegasus', role: 'assault', count: n, gap: 0.5 });

  g.events.on('invaderDeath', ({ inv }) => {
    if (!FLYERS.has(inv.type)) return;
    c.add(inv.type === 'lily_griffin' ? -25 : -8);
    c.say('shot', { mood: 'grumble', gap: 9 });
  });
  g.events.on('defenderDeath', ({ sourceType }) => {
    c.add(FLYERS.has(sourceType) ? 14 : 3);
    if (FLYERS.has(sourceType)) c.say('kill', { mood: 'glee', gap: 9 });
  });

  return {
    surges: [
      { id: 'perrin_1', name: 'The Overture', at: 36, tier: 1 },
      { id: 'perrin_2', name: 'Feathers and Steel', at: 88, tier: 2 },
      { id: 'perrin_3', name: 'The Aerial Ballet', at: 140, tier: 3 },
      { id: 'perrin_4', name: 'Grand Finale', at: 190, tier: 4 },
    ],
    meter: () => ({ label: 'APPLAUSE', pct: st.pct / 100, hot: st.pct >= 80 }),
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.add(dt * 1.5);
      c.tick(dt, 14, (n) => {
        sfx(g, 'warlordPower', 'perrin');
        toast(g, 'THE SKY FALLS!', 'Pegasus Knights dive at your courtyard. Archers, look up!', '#cfe3f2');
        c.say('falls', { force: true, mood: 'rage' });
        fly(2 + Math.min(3, n));
      });
    },
    trickle(t, intel, group) {
      const [s0, s1 = s0] = weak(intel);
      const side = rand() < 0.5 ? s0 : s1;
      let n = c.send(side, [['lily_footman', 42], ['lily_bowman', 34], ['lily_peasant', 14], ['lily_knight', t > 60 ? 10 : 0]], Math.max(1, Math.round(group * 0.7)));
      if (t > 30 && rand() < 0.16) { fly(1, side); n++; }
      if (t > 40 && rand() < 0.24 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.7 ? 'ladder' : 'ram', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1 = s0] = weak(intel);
      const busy = director.rankedSides('weakest', intel).map((r) => r.side).pop() || s0; // where most of the garrison stands
      c.set(surge, c.waves({
        1: [[busy, 'lily_footman', 8, 0.35], [busy, 'lily_bowman', 5, 0.5], [busy, 'ladder', 1], [s0, 'lily_pegasus', 2, 0.6, 'tower']],
        2: [[busy, 'ram', 1], [busy, 'lily_footman', 7, 0.4], [busy, 'lily_bowman', 5, 0.5], [busy, 'lily_griffin', 1, 0, 'gate'], [s0, 'lily_pegasus', 3, 0.6, 'bow'], [s0, 'ladder', 1], [s0, 'lily_footman', 4]],
        3: [[busy, 'tower', 1], [busy, 'lily_footman', 7, 0.4], [busy, 'lily_knight', 3, 0.6], [busy, 'lily_bowman', 6, 0.45], [busy, 'lily_maiden', 1], [s0, 'lily_pegasus', 3, 0.5, 'tower'], [s1, 'lily_pegasus', 3, 0.5, 'yard'], [s1, 'ladder', 1], [s1, 'lily_footman', 5]],
        4: [[busy, 'ram', 1], [busy, 'lily_knight', 5, 0.5], [busy, 'lily_footman', 8, 0.35], [busy, 'lily_bowman', 6, 0.45], [busy, 'lily_griffin', 1, 0, 'gate'], [s1, 'lily_griffin', 1, 0, 'wall'], [s0, 'lily_pegasus', 3, 0.4, 'tower'], [s0, 'lily_pegasus', 3, 0.4, 'yard'], [s1, 'lily_pegasus', 2, 0.4, 'commander'], [s1, 'tower', 1], [s1, 'lily_footman', 6], [s1, 'lily_knight', 3, 0.6]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      if (surge.tier === 4) { st.pct = 100; st.cd = 8; }
      bark(g, [
        'Now hush, now hush! The curtain\'s high! My riders like your TOWERS. Bye!',
        'Act Two! One lands upon your GATE. I\'d warn the men on top. Too late!',
        'Three verses in! The tower, the YARD! Oh, looking both ways IS so hard!',
        'The last act! Two of mine are sent to greet your COMMANDER. Compliment!',
      ][surge.tier - 1], { force: true, mood: 'rage' });
    },
    rollTowerSquad: () => c.squad('lily_knight', 'lily_footman'),
  };
}

export const LILY_PERSONAS = { valmont: valmontPersona, ysolde: ysoldePersona, perrin: perrinPersona };
