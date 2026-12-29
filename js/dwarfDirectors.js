// js/dwarfDirectors.js
// The Grudge Hold's three warlords, plugged into the shared Siege Director like all the others.
//
//   KING HARGRIM GRUDGEKEEPER - "The Book of Grudges"
//     Every dwarf killed is written against the wall where he fell, and the next assault goes to the
//     wall that owes most: the player chooses the front by where he kills. A breached wall is paid.
//     GRUDGES full: the First King wakes, a Stone Ancestor for that wall. He comes himself at the end.
//
//   BRUNNA BLACKPOWDER - "The Long Bombard"
//     Great Cannons, all at one wall, from out of reach of nearly everything; her foot waits for the
//     breach and then goes in at once. With two guns or more she may want a TOWER instead, and shouts it
//     first; down to one gun she lets it be. POWDER fills with every manned cannon. Full: a BROADSIDE, and
//     copters.
//
//   SKARN THE OATHLESS - "A Good Death"
//     Berserkers on ladders and powder kegs, everywhere at once. GLORY grows when one of them dies
//     blade to blade and falls when one is shot. Full: THE LAST OATH, a fury and a fresh pack.

import { DEFENDERS } from './config.js';
import { bark, toast, sfx, sfxAt } from './sim/state.js';
import { court as sharedCourt, SIDE, alive } from './court.js';
import { frenzy } from './sim/orks.js';
import { dist } from './utils.js';

const court = (director, g, rand, host, lines) => sharedCourt(director, g, rand, host, lines, ['dwarf_gunner']);
const HEAVY = new Set(['dwarf_hammer', 'dwarf_ancestor', 'dwarf_king']);
const isDwarf = (u) => u.cfg.faction === 'dwarf';
const weak = (director, intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);

// ================================================================== HARGRIM
function hargrimPersona(director, g, rand) {
  const c = court(director, g, rand, 1.12, {
    open: [
      'I have the book, I have a pencil, and I have all night. Let us begin.',
      'Page one. "They built a castle and did not ask." Sharpen the axes.',
    ],
    write: ['That is going in the book.', 'How do you spell your name? Never mind. I will draw you.', 'In ink, that one.', 'I knew his father. That counts double.'],
    engine: ['My uncle built that. It is TWO lines now.', 'You will be getting a bill for the nails.'],
    breach: ['Paid. Tear out the page. Next.', 'That wall is settled. See? I am a reasonable dwarf.'],
    cmd: ['Good. I had him down for Thursday.'],
    chatter: [
      'In my day a wall stood for eight hundred years. This one leans.',
      'My knees hurt. That is in the book too.',
      'I never forget. I do forget where I put my glasses.',
      'Slowly. A grudge that hurries is only a temper.',
      'Your grandfather borrowed a hammer from my hold. I have come about the hammer.',
    ],
    late: ['Last page. My favourite.'],
    wakes: ['GRANDFATHER! Get up! They have been RUDE!', 'I have read him your page. He got up on his own.'],
  });
  const { st } = c;
  const book = Object.fromEntries(director.allSides.map((s) => [s, 0]));
  /** The wall that owes most; with nothing written yet, the one with most of the garrison on it. */
  function owes(intel) {
    const sides = Object.keys(book).sort((a, b) => book[b] - book[a]);
    if (book[sides[0]] > 0) return sides[0];
    return weak(director, intel).pop() || sides[0];
  }
  const second = (first, intel) => {
    const left = Object.keys(book).filter((s) => s !== first).sort((a, b) => book[b] - book[a]);
    return left.length ? (book[left[0]] > 0 ? left[0] : weak(director, intel).find((s) => s !== first)) : first;
  };

  g.events.on('invaderDeath', ({ inv }) => {
    if (!isDwarf(inv)) return;
    let side = null, bd = Infinity;
    for (const s of g.castle.segments) {
      const d = s.inner ? Infinity : dist(inv.x, inv.y, s.x + s.w / 2, s.y + s.h / 2);
      if (d < bd) { bd = d; side = s.side; }
    }
    const n = HEAVY.has(inv.type) ? 3 : 1;
    if (side in book) book[side] += n;
    c.add(n * 1.7);
    if (rand() < 0.2) c.say('write', { mood: 'grumble', gap: 12 });
  });
  g.events.on('breach', ({ seg }) => { if (seg.side in book) book[seg.side] = 0; });

  return {
    surges: [
      { id: 'hargrim_1', name: 'The First Page', at: 36, tier: 1, warn: 7 },
      { id: 'hargrim_2', name: 'With Interest', at: 88, tier: 2, warn: 7 },
      { id: 'hargrim_3', name: 'The Long List', at: 140, tier: 3, warn: 7 },
      { id: 'hargrim_4', name: 'He Comes to Collect', at: 190, tier: 4, warn: 7 },
    ],
    meter: () => ({ label: 'GRUDGES', pct: st.pct / 100, hot: st.pct >= 80 }),
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.add(dt * 0.2);
      c.tick(dt, 20, () => {
        const side = owes();
        sfx(g, 'warlordPower', 'hargrim');
        toast(g, 'THE FIRST KING WAKES!', `A Stone Ancestor walks to your ${SIDE[side]} wall`, '#ffcf8a');
        c.say('wakes', { force: true, mood: 'rage' });
        director.scheduleWave({ side, type: 'dwarf_ancestor', role: 'assault', count: 1 });
      });
    },
    trickle(t, intel, group) {
      const s0 = owes(intel), side = rand() < 0.65 ? s0 : second(s0, intel);
      const n = c.send(side, [['dwarf_warrior', 62], ['dwarf_gunner', 22], ['dwarf_hammer', t > 60 ? 16 : 6]], Math.max(1, Math.round(group * 0.55)));
      if (t > 32 && rand() < 0.30 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.6 ? 'ladder' : 'ram', count: 1 }, 1.2 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const s0 = owes(intel), s1 = second(s0, intel), n = book[s0], where = SIDE[s0];
      c.set(surge, c.waves({
        1: [[s0, 'dwarf_warrior', 7, 0.4], [s0, 'ladder', 1], [s0, 'dwarf_gunner', 3, 0.7], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 3]],
        2: [[s0, 'ram', 1], [s0, 'dwarf_warrior', 7, 0.4], [s0, 'dwarf_hammer', 3, 0.6], [s0, 'dwarf_gunner', 4, 0.6], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 4]],
        3: [[s0, 'tower', 1], [s0, 'ram', 1], [s0, 'dwarf_warrior', 7, 0.4], [s0, 'dwarf_hammer', 5, 0.5], [s0, 'dwarf_gunner', 5, 0.6], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 5]],
        4: [[s0, 'dwarf_king', 1], [s0, 'ram', 1], [s0, 'dwarf_hammer', 7, 0.45], [s0, 'dwarf_warrior', 8, 0.35], [s0, 'dwarf_gunner', 5, 0.5], [s0, 'dwarf_ancestor', 1], [s1, 'tower', 1], [s1, 'dwarf_warrior', 6], [s1, 'dwarf_hammer', 3, 0.6]],
      }[surge.tier]));
      const owed = n > 1 ? `${n} names against your ${where} wall` : `I open with your ${where} wall`;
      bark(g, [
        `${owed}. Let us see about that.`,
        `${owed}. I have added interest.`,
        `${owed}. I read them all. Twice.`,
        `${owed}. This one I collect MYSELF. Lift me up, lads.`,
      ][surge.tier - 1], { force: true, dur: 5, mood: surge.tier === 4 ? 'rage' : 'normal' });
    },
    rollTowerSquad: () => c.squad('dwarf_hammer', 'dwarf_warrior'),
  };
}

// ================================================================== BRUNNA
function brunnaPersona(director, g, rand) {
  const c = court(director, g, rand, 1, {
    open: [
      'EVENING! CAN YOU HEAR ME? I CAN NOT HEAR YOU! FORTY YEARS OF CANNONS!',
      'WHAT A LOVELY WALL! STAND A LITTLE TO THE LEFT OF IT, WOULD YOU?',
    ],
    lost: ['WAS THAT A BANG? THAT WAS NOT ONE OF MY BANGS!', 'NOT THE BIG ONE! SHE HAD A NAME!'],
    engine: ['BUILD ANOTHER! USE MORE RIVETS!'],
    breach: ['HA! WHO NEEDS A DOOR? EVERYBODY IN!', 'THERE! NOW THERE IS A BREEZE! GO, GO, GO!'],
    cmd: ['WHY IS HE LYING DOWN? OH! WELL DONE, EVERYBODY!'],
    chatter: [
      'WHAT? NO, I SAID MORE POWDER! NOT MORE CHOWDER!',
      'A LITTLE LEFT! NO, YOUR OTHER LEFT!',
      'THE TRICK IS TO STAND BEHIND IT! I LEARNED THAT SECOND!',
      'IF IT DOES NOT FALL DOWN, IT IS NOT FINISHED!',
      'WHO IS SHOUTING? OH. IT IS ME.',
    ],
    late: ['USE IT ALL UP, LADS! I AM NOT CARRYING IT HOME!'],
    tower: ['SEE THAT TOWER? I DO NOT LIKE IT! ALL OF YOU, THAT ONE!', 'FORGET THE WALL! I WANT THE TALL ONE!', 'WHO PUT A TOWER THERE? TAKE IT AWAY!'],
    broadside: ['ALL TOGETHER NOW! FINGERS IN YOUR EARS!', 'BROADSIDE! OH, I LOVE THIS PART!'],
  });
  const { st } = c;
  st.side = null;
  const manned = () => g.sieges.filter((s) => s.kind === 'cannon' && s.state !== 'destroyed' && s.state !== 'parked' && s.carrierIds.length).length;
  const guns = () => g.sieges.filter((s) => s.kind === 'cannon' && s.state !== 'destroyed' && s.state !== 'parked').length;
  const most = (t) => Math.max(1,  (t < 70 ? 1 : t < 130 ? 2 : t < 180 ? 3 : 4) - ((g.diff.rank ?? 2) < 1 ? 1 : 0));
  /** The wall all her cannons work on, till it is down. */
  function front(intel) {
    const up = (sd) => g.castle.segments.some((s) => !s.inner && s.side === sd && !g.breached.has(s.id));
    const at = g.sieges.find((s) => s.kind === 'cannon' && s.state !== 'destroyed' && s.segId && !g.breached.has(s.segId));
    if (at) st.side = g.segmentById.get(at.segId).side;
    else if (!st.side || !up(st.side)) {
      // the side with most room before it: that is where a cannon is safest
      const room = (sd) => Math.max(...g.castle.segments.filter((s) => !s.inner && s.side === sd).map((s) => {
        const p = s.dockPoint;
        return Math.min(150, s.approachDir === 'right' ? p.x : s.approachDir === 'left' ? 1280 - p.x : s.approachDir === 'down' ? p.y : 720 - p.y);
      }));
      const order = weak(director, intel).filter(up);
      st.side = order.sort((a, b) => Math.sign(room(b) - room(a)) || 0)[0] || director.allSides[0];
    }
    return st.side;
  }
  /** Now and then she wants a tower: all her cannons turn to it, but for those with their wall half down. */
  const WANTS = { 2: 0.1, 3: 0.25, 4: 0.25 }; // (by surge; once a night at most: about every other siege)
  function wantTower(tier) {
    if (st.preyT !== undefined || !(rand() < (WANTS[tier] || 0)) || Math.max(guns(), most(director.elapsed)) < 2) return false;
    const side = front(), at = g.sieges.filter((s) => s.kind === 'cannon' && s.state !== 'destroyed' && s.state !== 'parked');
    const far = (t) => (at.length ? Math.min(...at.map((s) => dist(s.x, s.y, t.dockPoint.x, t.dockPoint.y))) : 0) + g.segmentHp[t.id] / t.maxHp * 100;
    const t = g.castle.segments.filter((s) => s.kind === 'tower' && !s.inner && s.side === side && !g.breached.has(s.id)).sort((a, b) => far(a) - far(b))[0];
    if (!t) return false;
    director.prey = t.id;
    st.preyT = director.elapsed;
    for (const s of at) { const w = g.segmentById.get(s.segId); if (w && g.segmentHp[w.id] > w.maxHp * 0.5) s.segId = null; } // (sim/dwarfs.js finds it the tower)
    sfxAt(g, { x: t.x + t.w / 2, y: t.y + t.h / 2 }, 'towerMarked');
    toast(g, 'SHE WANTS A TOWER', `Guns on the ${t.name}`, '#ffcf8a');
    return true;
  }
  const cannon = (n = 1) => { for (let i = 0; i < n; i++) director.scheduleWave({ side: front(), type: 'cannon', count: 1 }, i * 2.5); };

  g.events.on('engineDestroyed', ({ s }) => {
    if (s.kind !== 'cannon') return;
    c.add(-35);
    c.say('lost', { force: true, mood: 'grumble' });
  });
  g.events.on('invaderDeath', ({ inv }) => { if (inv.type === 'dwarf_crew') c.add(-5); });
  g.events.on('breach', ({ seg }) => {
    if (seg.inner || director.elapsed > 205) return;
    // the signal: in they go, straight for the hole
    director.scheduleWave({ side: seg.side, type: 'dwarf_warrior', role: 'assault', count: 5, gap: 0.3 }, 1);
    director.scheduleWave({ side: seg.side, type: 'dwarf_hammer', role: 'assault', count: 1 }, 2);
  });

  return {
    surges: [
      { id: 'brunna_1', name: 'Range Finding', at: 30, tier: 1 },
      { id: 'brunna_2', name: 'A Second Opinion', at: 84, tier: 2 },
      { id: 'brunna_3', name: 'The Big Ones', at: 138, tier: 3 },
      { id: 'brunna_4', name: 'Everything That Is Left', at: 190, tier: 4 },
    ],
    meter: () => ({ label: 'POWDER', pct: st.pct / 100, hot: st.pct >= 80 }),
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      if (director.prey && (g.breached.has(director.prey) || (guns() < 2 && director.elapsed - st.preyT > 20))) {
        for (const s of g.sieges) if (s.kind === 'cannon' && s.segId === director.prey) s.segId = null;
        director.prey = null;
      }
      c.add(dt * (0.35 + 0.8 * Math.min(3, manned())));
      c.tick(dt, 14, (n) => {
        for (const s of g.sieges) if (s.kind === 'cannon' && s.state === 'attack' && s.carrierIds.length) s.salvo = 3;
        sfx(g, 'warlordPower', 'brunna');
        toast(g, 'BROADSIDE!', manned() ? 'Every cannon fires three times. Off that wall!' : 'Steam-Copters over the ramparts', '#ffcf8a');
        c.say('broadside', { force: true, mood: 'rage' });
        director.scheduleWave({ side: front(), type: 'dwarf_copter', role: 'assault', count: Math.min(3, n), gap: 1.2 });
      });
    },
    trickle(t, intel, group) {
      const s0 = front(intel), s1 = weak(director, intel).find((s) => s !== s0) || s0;
      // a cannon standing idle gets new hands before anything else is sent
      const idle = g.sieges.find((s) => s.kind === 'cannon' && s.state !== 'destroyed' && s.state !== 'parked' && s.entered && !s.carrierIds.length);
      if (idle && alive(g, 'dwarf_crew') < guns() * 2) {
        director.scheduleWave({ road: idle.roadId, type: 'dwarf_crew', role: 'carrier', count: 2, gap: 0.4 });
        return 2;
      }
      if (t > 24 && guns() < most(t) && rand() < 0.4) cannon();
      const side = rand() < 0.5 ? s0 : s1;
      const n = c.send(side, [['dwarf_warrior', 52], ['dwarf_gunner', 40], ['dwarf_hammer', t > 90 ? 8 : 0]], Math.max(1, Math.round(group * 0.55)));
      if (t > 50 && rand() < 0.18 * g.diff.siegeMul) director.scheduleWave({ side: s1, type: 'ladder', count: 1 }, 1 + rand() * 1.8);
      if (t > 70 && rand() < 0.12) director.scheduleWave({ side: s1, type: 'dwarf_copter', role: 'assault', count: 1 });
      return n;
    },
    resolveSurge(surge, intel) {
      const s0 = front(intel), s1 = weak(director, intel).find((s) => s !== s0) || s0;
      const more = Math.max(1, most(surge.at) - guns());
      c.set(surge, c.waves({
        1: [[s0, 'cannon', Math.min(2, more), 2.5], [s0, 'dwarf_gunner', 4, 0.6], [s0, 'dwarf_warrior', 4], [s1, 'dwarf_warrior', 3], [s1, 'ladder', 1]],
        2: [[s0, 'cannon', more, 2.5], [s0, 'dwarf_gunner', 6, 0.5], [s0, 'dwarf_warrior', 5], [s0, 'dwarf_copter', 1], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 5]],
        3: [[s0, 'cannon', more, 2.5], [s0, 'dwarf_gunner', 6, 0.5], [s0, 'dwarf_warrior', 7, 0.4], [s0, 'dwarf_hammer', 3, 0.6], [s0, 'dwarf_copter', 2, 1], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 6]],
        4: [[s0, 'cannon', more, 2.5], [s0, 'dwarf_gunner', 7, 0.45], [s0, 'dwarf_warrior', 9, 0.35], [s0, 'dwarf_hammer', 5, 0.5], [s0, 'dwarf_copter', 2, 1], [s1, 'tower', 1], [s1, 'dwarf_warrior', 8, 0.4], [s1, 'dwarf_copter', 1]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      if (surge.tier === 4) { st.pct = 100; st.cd = 10; }
      if (wantTower(surge.tier)) { c.say('tower', { force: true, mood: 'rage' }); return; }
      bark(g, [
        'ROLL HER OUT! MIND THE FLOWERBED!',
        'THE FIRST ONES MISSED! WELL, THEY HIT! BUT NOT ENOUGH!',
        'BRING THE BIG ONES! NO, THE BIG BIG ONES!',
        'THAT IS ALL OF IT, LADS! WHATEVER FITS IN THE BARREL!',
      ][surge.tier - 1], { force: true, mood: 'rage' });
    },
    rollTowerSquad: () => c.squad('dwarf_hammer', 'dwarf_warrior'),
  };
}

// ================================================================== SKARN
function skarnPersona(director, g, rand) {
  const c = court(director, g, rand, 1.15, {
    open: [
      'Good evening! We have come to die. Please do not be shy about it.',
      'What a LOVELY wall to die on. Truly. You must be so proud.',
    ],
    good: ['Oh, WELL struck! He would have loved that!', 'A song! Somebody start a song for him!', 'Did you SEE that? What an ending!'],
    shame: ['Shot? From up THERE? No, no. That does not count.', 'An arrow in the back! Fetch him down, he will have to do it again.'],
    keg: ['Early! He was always early.', 'Well, he certainly went somewhere.'],
    engine: ['Leave it. We were not planning to walk back.'],
    breach: ['An open door! They ARE friendly!', 'After you! No, no, after YOU!'],
    cmd: ['He went first? The LUCK of the man!'],
    chatter: [
      'I broke my oath in a very small way. It was more of a crack.',
      'Do you have anyone larger? I do not mean to be rude.',
      'Every night I think, this is the one. And then breakfast.',
      'Nobody panic! That is what the second axe is for.',
      'If you live, tell it well. If I live, I shall be so embarrassed.',
    ],
    late: ['Hurry, lads! It will be morning, and we shall still be HERE!'],
    oath: ['THE LAST OATH! Shirts off! They ARE off? Then RUN!', 'NOW, brothers! Before somebody makes peace!'],
  });
  const { st } = c;

  g.events.on('invaderDeath', ({ inv, sourceType }) => {
    if (inv.type === 'dwarf_miner' && !inv.kegSet) { c.say('keg', { mood: 'glee', gap: 10 }); return; }
    if (inv.type !== 'dwarf_berserker') return;
    const shot = !sourceType || sourceType === 'oil' || sourceType === 'poison' || !!(DEFENDERS[sourceType] && DEFENDERS[sourceType].proj) || sourceType === 'dwarf_miner';
    c.add(shot ? -2 : 7);
    c.say(shot ? 'shame' : 'good', { mood: shot ? 'grumble' : 'glee', gap: 11 });
  });

  return {
    surges: [
      { id: 'skarn_1', name: 'Introductions', at: 34, tier: 1 },
      { id: 'skarn_2', name: 'A Livelier Evening', at: 86, tier: 2 },
      { id: 'skarn_3', name: 'Songs Will Be Sung', at: 138, tier: 3 },
      { id: 'skarn_4', name: 'The Good Death', at: 190, tier: 4 },
    ],
    meter: () => ({ label: 'GLORY', pct: st.pct / 100, hot: st.pct >= 80 }),
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.add(dt * 0.45);
      c.tick(dt, 14, (n) => {
        for (const u of g.invaders) if (isDwarf(u) && u.state !== 'death' && !u.remove && u.entered) frenzy(u, 9, 1.35, 1.25);
        sfx(g, 'warlordPower', 'skarn');
        toast(g, 'THE LAST OATH!', 'His whole army is in a fury, and a fresh pack is coming', '#ffb08a');
        c.say('oath', { force: true, mood: 'rage' });
        director.scheduleWave({ side: weak(director)[0], type: 'dwarf_berserker', role: 'assault', count: 4 + Math.min(4, n), gap: 0.3 });
      });
    },
    trickle(t, intel, group) {
      const [s0, s1 = s0, s2 = s1] = weak(director, intel);
      const r = rand(), side = r < 0.45 ? s0 : r < 0.8 ? s1 : s2;
      const n = c.send(side, [['dwarf_berserker', 46], ['dwarf_warrior', 38], ['dwarf_miner', t > 26 ? 16 : 0]], Math.max(1, Math.round(group * 0.6)));
      if (t > 22 && rand() < 0.34 * g.diff.siegeMul) director.scheduleWave({ side, type: 'ladder', count: 1 }, 0.8 + rand() * 1.5);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1 = s0, s2 = s1] = weak(director, intel);
      c.set(surge, c.waves({
        1: [[s0, 'dwarf_berserker', 6, 0.35], [s0, 'ladder', 1], [s0, 'dwarf_miner', 2, 1], [s1, 'dwarf_warrior', 5], [s1, 'ladder', 1]],
        2: [[s0, 'dwarf_berserker', 6, 0.35], [s0, 'ladder', 1], [s0, 'dwarf_miner', 2, 1], [s1, 'dwarf_berserker', 5, 0.35], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 4], [s2, 'dwarf_miner', 2, 0.8]],
        3: [[s0, 'dwarf_berserker', 7, 0.3], [s0, 'tower', 1], [s0, 'dwarf_miner', 3, 0.9], [s1, 'dwarf_berserker', 5, 0.35], [s1, 'ladder', 1], [s1, 'dwarf_warrior', 5], [s2, 'dwarf_miner', 3, 0.8], [s2, 'dwarf_warrior', 4]],
        4: [[s0, 'dwarf_berserker', 10, 0.25], [s0, 'ladder', 1], [s0, 'dwarf_miner', 3, 0.8], [s0, 'dwarf_hammer', 3, 0.6], [s1, 'dwarf_berserker', 8, 0.3], [s1, 'tower', 1], [s1, 'dwarf_miner', 3, 0.8], [s2, 'ladder', 1], [s2, 'dwarf_warrior', 7, 0.4], [s2, 'dwarf_miner', 2, 0.8]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      if (surge.tier === 4) { st.pct = 100; st.cd = 6; }
      bark(g, [
        'Here we come! Do stand where we can reach you!',
        'You were so kind to the first lot. There are more of us!',
        'Mind the kegs! Or do not, it is all the same to them!',
        'This is it, brothers! Smile! They will want to remember our faces!',
      ][surge.tier - 1], { force: true, mood: 'glee' });
    },
    rollTowerSquad: () => c.squad('dwarf_berserker', 'dwarf_berserker'),
  };
}

export const DWARF_PERSONAS = { hargrim: hargrimPersona, brunna: brunnaPersona, skarn: skarnPersona };
