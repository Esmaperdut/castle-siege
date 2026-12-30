// js/tombDirectors.js
// The Patient Dynasty's three warlords, plugged into the shared Siege Director like all the others. Their
// Embalmers wake a crowd of Mummies at once (js/sim/tomb.js); each of the three has his own way at you:
//
//   QUEEN TIARET - "The Rent"
//     Before each big assault her Collector (js/sim/rent.js) names a sum at one gate. Paid: the chariots and
//     the Colossus stay at home. Refused: they come, the bill stays open, and at the end so does she.
//
//   NEBAMUN, KEEPER OF THE HOURS - "The Second Time"
//     The Great Hourglass (js/sim/hourglass.js), far out. When its sand has run it turns, and all his
//     fallen get up. Broken, there is no other until his next assault.
//
//   SENU, THE ROYAL ARCHITECT - "The Great Ramp"
//     One stretch of wall, and a road to the top of it, block by block (js/sim/ramp.js). When it is done his
//     army walks up it. Each assault begins another, on another side, unless the last one is still to be finished.
import { SIEGE } from './config.js';
import { WORLD_W, WORLD_H } from './castles.js';
import { bark, toast, sfx, sfxAt } from './sim/state.js';
import { clamp, dist } from './utils.js';
import { emitPopup } from './particles.js';
import { court as sharedCourt, SIDE, alive } from './court.js';
import { sendCollector } from './sim/rent.js';
import { rampSite, startRamp, rampSiteNow, RAMP_W } from './sim/ramp.js';
import { worthClimbing } from './sim/walkways.js';
import { TURN, glassRoom } from './sim/hourglass.js';

const court = (director, g, rand, host, lines) => sharedCourt(director, g, rand, host, lines, ['tomb_bowman']);
const weak = (director, intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);
const SAND = '#e6cf9a';

// ================================================================== TIARET
const RENT = [0, 0, 140, 180, 240]; // gold, by assault
const ASKS = 34;                    // s before the assault her Collector sets out
// what comes besides if that assault's rent is not paid: [how many, which of the two sides]
const SENDS = { 2: [['tomb_chariot', 3, 0], ['tomb_colossus', 1, 0]], 3: [['tomb_chariot', 3, 0], ['tomb_chariot', 2, 1], ['tomb_colossus', 1, 0]], 4: [['tomb_chariot', 4, 0], ['tomb_chariot', 2, 1], ['tomb_colossus', 1, 0], ['tomb_colossus', 1, 1]] };
const PER_BILL = 0.34;              // how much stronger she is for each bill more than one

function tiaretPersona(director, g, rand) {
  const c = court(director, g, rand, 1.4, {
    open: [
      'Good evening. You are the new tenants, I take it.',
      'A castle. On MY land. How very enterprising of somebody.',
    ],
    asks: ['My man will be at the gate shortly. Do be polite to him.', 'It is that time again. He takes gold.', 'The rent, please. He has a white flag, so do behave.'],
    paid: ['Thank you. You may keep the wall for now.', 'Prompt. I like that in a tenant.', 'How civil. I shall leave the horses at home.'],
    owed: ['I see. I shall write that down.', 'No? Then I am sending somebody larger.', 'My late husband also said no. Once.'],
    engine: ['That was cedar. It goes on your bill.', 'Breakages are extra.'],
    breach: ['There. Now I can see what they have done with the place.', 'I never liked that wall. Take it down properly.'],
    cmd: ['Is he asleep? Wake him. No, wait. Leave him.'],
    chatter: [
      'I had a view here once. There was a river in it.',
      'I have been patient. It is what we are known for.',
      'Thirty-one years alive, and then all this. One gets used to it.',
      'Do stand up straight. You are on somebody\'s property.',
      'I remember this hill. It was younger.',
    ],
    late: ['It is late, and I have been awake since the flood.'],
    herself: ['Since nobody came to me, I have come to you.', 'I do not usually do this MYSELF.'],
  });
  const { st } = c;
  const bills = {};                 // assault -> gold still owed for it
  const owed = () => Object.values(bills).reduce((a, n) => a + n, 0), open = () => Object.keys(bills).length;
  st.front = null;
  st.asked = 1;                     // the last assault he has been out for

  function ask(tier) {
    st.asked = tier;
    st.front = weak(director)[0] || director.allSides[0];
    const rent = RENT[tier];
    c.say('asks', { force: true, dur: 5 });
    bills[tier] = rent;             // (owed until it is paid)
    const last = tier === 4, n = { tomb_chariot: 0, tomb_colossus: 0 };
    for (const [type, k] of SENDS[tier]) n[type] += k;
    const sends = Object.entries(n);
    if (last && open() === 1) sends.push(['tomb_queen', 1]); // (with an older bill open she comes in any case)
    const men = `${n.tomb_chariot} chariots and ${n.tomb_colossus > 1 ? `${n.tomb_colossus} Colossi` : 'a Colossus'}`;
    sendCollector(g, st.front, rent, sends, (paid) => {
      if (paid) delete bills[tier];
      c.say(paid ? 'paid' : 'owed', { force: true, mood: paid ? 'glee' : 'grumble', dur: 5 });
      if (paid) return ['Most kind.', open() ? 'No chariots. But older bills are open.' : 'Only the servants will come.'];
      return ['I shall write that down.', last ? `Now ${men}, and the Queen.` : `Now ${men}. Later, the Queen.`];
    });
  }

  return {
    surges: [
      { id: 'tiaret_1', name: 'A First Visit', at: 36, tier: 1 },
      { id: 'tiaret_2', name: 'The First Quarter', at: 90, tier: 2 },
      { id: 'tiaret_3', name: 'The Second Quarter', at: 142, tier: 3 },
      { id: 'tiaret_4', name: 'The Eviction', at: 190, tier: 4 },
    ],
    /** What is still owed, of all she has asked. */
    meter() {
      const n = owed(), k = g.collector && g.collector.state !== 'goes';
      return { label: k ? `RENT DUE · ${g.collector.rent}G` : n ? `ARREARS · ${n}G` : 'ARREARS · 0G', pct: n / (RENT[2] + RENT[3] + RENT[4]), hot: open() > 1 };
    },
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      const next = director.surges.find((s) => !s.launched);
      if (next && next.tier > st.asked && director.elapsed >= next.at - ASKS) ask(next.tier);
      c.tick(dt, 20, () => {});
    },
    trickle(t, intel, group) {
      const [w0, w1 = w0] = weak(director, intel), side = rand() < 0.6 ? st.front || w0 : w1;
      const n = c.send(side, [['tomb_lidbearer', 50], ['tomb_mummy', 24], ['tomb_bowman', 20]], Math.max(1, Math.round(group * 0.72)));
      if (t > 30 && rand() < 0.30 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.62 ? 'ladder' : 'ram', count: 1 }, 1.2 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const order = weak(director, intel), s0 = st.front || order[0], s1 = order.find((s) => s !== s0) || s0, all = !!bills[surge.tier];
      const rows = {
        1: [[s0, 'tomb_lidbearer', 7, 0.4], [s0, 'ladder', 1], [s0, 'tomb_bowman', 3, 0.7], [s1, 'tomb_mummy', 5, 0.35], [s1, 'ladder', 1]],
        2: [[s0, 'ram', 1], [s0, 'tomb_lidbearer', 9, 0.4], [s0, 'tomb_bowman', 4, 0.6], [s0, 'tomb_embalmer', 1], [s1, 'ladder', 1], [s1, 'tomb_lidbearer', 6]],
        3: [[s0, 'tower', 1], [s0, 'ram', 1], [s0, 'tomb_lidbearer', 11, 0.35], [s0, 'tomb_bowman', 5, 0.6], [s0, 'tomb_embalmer', 2, 1], [s1, 'ladder', 1], [s1, 'tomb_lidbearer', 7]],
        4: [[s0, 'tower', 1], [s0, 'ram', 1], [s0, 'tomb_lidbearer', 13, 0.3], [s0, 'tomb_mummy', 8, 0.25], [s0, 'tomb_bowman', 5, 0.5], [s0, 'tomb_embalmer', 2, 1], [s1, 'ladder', 1], [s1, 'ram', 1], [s1, 'tomb_lidbearer', 9, 0.35]],
      }[surge.tier];
      if (all) rows.push(...SENDS[surge.tier].map(([type, k, side]) => [[s0, s1][side], type, k, 0.6]));
      const waves = c.waves(rows), n = open();
      if (surge.tier === 4 && n) {
        waves.push({ side: s0, type: 'tomb_queen', role: 'assault', count: 1, with: (u) => {
          const k = 1 + PER_BILL * (n - 1);
          u.hp = u.maxHp = Math.round(u.maxHp * k); u.dmg *= k;
          sfx(g, 'warlordPower', 'tiaret');
          emitPopup(g.fx, clamp(u.x, 60, WORLD_W - 60), clamp(u.y, 60, WORLD_H - 40), 'QUEEN TIARET', '#e2d0ff', 14, { priority: true });
          toast(g, 'SHE COMES IN PERSON', `For ${n} open bill${n > 1 ? 's' : ''}`, '#d5b8ff');
          c.say('herself', { force: true, mood: 'rage', dur: 5 });
        } });
      }
      c.set(surge, waves);
    },
    beforeLaunch(surge) {
      const paid = surge.tier > 1 && !bills[surge.tier];
      bark(g, [
        'I have only come to look at it. Go in and look at it.',
        paid ? 'You paid, so this is only the servants. They will be thorough.' : 'Horses. And the large one. Go and collect.',
        paid ? 'A light visit, as agreed. Mind the carpets.' : 'Twice I sent a man with a flag. Now I send everything.',
        open() ? 'That is enough. I will do it myself.' : 'All paid. I am almost sorry. Finish up, and lock the door behind you.',
      ][surge.tier - 1], { force: true, dur: 5, mood: paid ? 'normal' : 'rage' });
    },
    rollTowerSquad: () => c.squad('tomb_lidbearer', 'tomb_mummy'),
  };
}

// ================================================================== NEBAMUN
function nebamunPersona(director, g, rand) {
  const c = court(director, g, rand, 1.8, {
    open: [
      'You have until the sand runs out. Then you have it all again.',
      'Good evening. It is exactly as late as I thought it would be.',
    ],
    glass: ['Set it down gently. Not there. There.', 'Another hour. I have a cellar full of them.'],
    lost: ['You have broken an HOUR. Do you know what those cost?', 'That was a perfectly good evening, and there it goes into the grass.'],
    turns: ['Time. Up you get, everybody.', 'And again, from the beginning.', 'The hour is over. Who was dead, please stand.'],
    none: ['Nobody? How tidy of you.', 'An empty hour. I shall put that in the notes.'],
    engine: ['It would have fallen apart in nine hundred years anyway.'],
    breach: ['Ah. Eleven minutes early.', 'That wall had a good run. In you go.'],
    cmd: ['He will be up again shortly. They always are. I should know.'],
    chatter: [
      'Do not hurry. I have counted, and it makes no difference.',
      'I was late once. We do not talk about that century.',
      'Kill him if you like. I will only have to turn the glass.',
      'You look tired. It is seven minutes past your best.',
      'Everybody gets a second time. Except you. Different department.',
    ],
    late: ['Not long now. I can tell you exactly how long, if you like.'],
  });
  const glass = () => g.sieges.find((s) => s.kind === 'hourglass' && s.state !== 'destroyed' && s.state !== 'parked' && !s.remove);
  const sides = (intel) => { const w = weak(director, intel); return [w[0], w[1] || w[0], w[2] || w[0]]; };
  let coming = false;
  function bring(delay = 0) {
    if (coming || glass()) return;
    coming = true;
    // (where it can stand well clear of the walls, and of those where the fewest longbows are)
    const [s0] = weak(director).map((s) => [s, glassRoom(g, s)]).reduce((a, b) => (b[1] > a[1] ? b : a));
    director.scheduleWave({ side: s0, type: 'hourglass', count: 1 }, delay);
    director.at(delay + 4, () => { coming = false; });
    c.say('glass', { force: true });
  }
  g.events.on('engineDestroyed', ({ s }) => { if (s.kind === 'hourglass') { c.say('lost', { force: true, mood: 'grumble', dur: 5 }); toast(g, 'THE HOUR IS BROKEN', 'No glass until his next assault', '#ffe9a6'); } });
  g.events.on('glassTurned', ({ n }) => {
    c.say(n ? 'turns' : 'none', { force: true, mood: n ? 'rage' : 'grumble', dur: 5 });
    sfx(g, n ? 'warlordPower' : 'glassEmpty', 'nebamun');
    toast(g, 'THE GLASS TURNS', n ? `${n} of his fallen get up where they lie` : 'Nobody lies there to get up', '#d5b8ff');
  });

  return {
    surges: [
      { id: 'nebamun_1', name: 'The First Hour', at: 36, tier: 1 },
      { id: 'nebamun_2', name: 'The Hour Before', at: 88, tier: 2 },
      { id: 'nebamun_3', name: 'The Late Hour', at: 140, tier: 3 },
      { id: 'nebamun_4', name: 'The Last Hour', at: 190, tier: 4 },
    ],
    /** The sand that has run. */
    meter() {
      const s = glass();
      if (!s) return { label: 'NO GLASS', pct: 0, hot: false };
      if (s.state !== 'attack') return { label: 'SAND', pct: 0, hot: false };
      const left = Math.ceil((1 - s.run) * SIEGE.hourglass.sand);
      return { label: s.turnT > 0 ? 'SAND · IT TURNS' : `SAND · ${left}s`, pct: s.turnT > 0 ? s.turnT / TURN : s.run, hot: s.turnT > 0 || left <= 8 };
    },
    open() { c.say('open', { force: true, dur: 5 }); director.at(6, () => bring()); },
    update(dt) { c.tick(dt, 20, () => {}); },
    trickle(t, intel, group) {
      const [s0, s1, s2] = sides(intel), r = rand(), side = r < 0.45 ? s0 : r < 0.8 ? s1 : s2;
      const n = c.send(side, [['tomb_mummy', 64], ['tomb_lidbearer', 14], ['tomb_bowman', 13]], Math.max(1, Math.round(group * 1.05)));
      if (t > 60 && alive(g, 'tomb_soulbird') < 2 && rand() < 0.22) director.scheduleWave({ side: s1, type: 'tomb_soulbird', role: 'assault', count: 1 });
      if (t > 26 && rand() < 0.34 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.8 ? 'ladder' : 'ram', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1, s2] = sides(intel);
      c.set(surge, c.waves({
        1: [[s0, 'tomb_mummy', 9, 0.25], [s0, 'ladder', 1], [s0, 'tomb_bowman', 2, 0.8], [s1, 'tomb_mummy', 7, 0.25], [s1, 'ladder', 1]],
        2: [[s0, 'tomb_mummy', 11, 0.22], [s0, 'ladder', 1], [s0, 'tomb_lidbearer', 3, 0.5], [s0, 'tomb_soulbird', 1], [s1, 'tomb_mummy', 9, 0.25], [s1, 'ram', 1], [s1, 'tomb_bowman', 3, 0.6]],
        3: [[s0, 'tower', 1], [s0, 'tomb_mummy', 12, 0.2], [s0, 'tomb_embalmer', 1], [s0, 'tomb_soulbird', 2, 1], [s1, 'ladder', 1], [s1, 'tomb_mummy', 10, 0.25], [s1, 'tomb_lidbearer', 4, 0.5], [s2, 'ladder', 1], [s2, 'tomb_mummy', 6, 0.3], [s2, 'tomb_bowman', 3, 0.6]],
        4: [[s0, 'tower', 1], [s0, 'ram', 1], [s0, 'tomb_mummy', 14, 0.18], [s0, 'tomb_lidbearer', 5, 0.4], [s0, 'tomb_embalmer', 2, 1], [s0, 'tomb_soulbird', 2, 1], [s1, 'ladder', 1], [s1, 'tomb_mummy', 12, 0.2], [s1, 'tomb_lidbearer', 4, 0.5], [s2, 'ladder', 1], [s2, 'tomb_mummy', 9, 0.25], [s2, 'tomb_bowman', 4, 0.5]],
      }[surge.tier]));
    },
    beforeLaunch(surge) {
      bring(1);
      bark(g, [
        'Everybody in at once, please. We are on a schedule.',
        'Same again. Some of you will find it familiar.',
        'It is later than they think. It is always later than they think.',
        'The last hour. I kept the good sand for it.',
      ][surge.tier - 1], { force: true, mood: surge.tier === 4 ? 'rage' : 'normal' });
    },
    rollTowerSquad: () => c.squad('tomb_lidbearer', 'tomb_mummy'),
  };
}

// ================================================================== SENU
const RUSH = 14; // s they all go up by the same ramp, where there are several
const BLOCKS = { skirmish: 18, assault: 21, siege: 24, onslaught: 28, laststand: 32 }; // in a finished ramp

function senuPersona(director, g, rand) {
  const c = court(director, g, rand, 1.9, {
    open: [
      'I have looked at your wall. I have some remarks.',
      'Who drew this? No, do not tell me. I want to sleep tonight.',
    ],
    site: ['That stretch. It is the least offensive one.', 'Here. We begin here. Bring the string.', 'This wall. It already leans. We will help it.'],
    done: ['There. A proper way in. Everybody up, and admire the angle.', 'Finished. On time. Write that down, nobody will believe it.'],
    engine: ['I did not design that one. I want that understood.'],
    breach: ['I would not have put a hole there. But go in.'],
    cmd: ['Do not lie there. That is a walkway.'],
    chatter: [
      'Left. A little more. No. Start again.',
      'My last one took twenty years. You are getting the short version.',
      'Is that a tower or did something go wrong?',
      'Straight lines! It is not hard! The sun manages it!',
      'You have used three kinds of stone. I am going to lie down.',
    ],
    late: ['We are over the time and over the budget. As it should be.'],
  });
  const { st } = c;
  st.next = 5;                       // when he looks for a place (again)
  st.assault = 1;                    // one ramp for each assault, and none is begun before the last is done
  const need = BLOCKS[g.difficultyId] || BLOCKS.siege;
  const sideOf = (r) => g.segmentById.get(r.segId).side;
  /** The finished ramp they all go up by just now: each in turn, for a while. */
  const open = () => { const up = g.ramps.filter((r) => r.state === 'docked'); return up[Math.floor(director.elapsed / RUSH) % up.length] || null; };
  const upIt = (r) => (u) => { u.segId = r.segId; };
  // servants build and the soldiers cover them, till there is one to go up
  const crew = (u) => { const r = rampSiteNow(g) || open(); u.crew = true; u.site = r; if (r) u.segId = r.segId; };
  const loaded = (u) => { crew(u); if (u.site && u.site.state !== 'docked') u.block = u.cfg.hauls; };
  const HANDS = ['tomb_mummy', 'tomb_colossus', 'tomb_embalmer'];
  /** The side where they build, and what is open: { s0, up }. */
  function fronts(intel) {
    const site = rampSiteNow(g), up = open();
    return { site, up, s0: site ? sideOf(site) : up ? sideOf(up) : weak(director, intel)[0] };
  }

  /** The stretch with the best ground before it, among those the fewest men stand on. */
  function choose() {
    const order = weak(director);
    let best = null, bs = Infinity;
    for (const slot of g.castle.dockSlots) {
      if (slot.inner || g.breached.has(slot.segmentId) || !worthClimbing(g, slot) || director.slotBusy(slot.id)) continue;
      const s = rampSite(g, slot);
      if (s.free < 0.85 || g.ramps.some((r) => dist(r.foot.x, r.foot.y, s.foot.x, s.foot.y) < RAMP_W * 2 + 24)) continue;
      const score = order.indexOf(slot.side) + (1 - s.free) * 8 + rand() * 0.9 + g.ramps.filter((r) => sideOf(r) === slot.side).length * 5;
      if (score < bs) { bs = score; best = slot; }
    }
    if (!best) return;
    const r = startRamp(g, best, need, null);
    sfxAt(g, r, 'rampPlanned');
    toast(g, g.ramps.length > 1 ? 'ANOTHER RAMP IS PLANNED' : 'A RAMP IS PLANNED', `Against your ${SIDE[best.side]} wall`, SAND);
    emitPopup(g.fx, r.x, r.y - 40, 'HERE', SAND, 13, { priority: true });
    c.say('site', { force: true, dur: 5 });
  }
  g.events.on('rampDone', () => {
    c.say('done', { force: true, mood: 'glee', dur: 5 });
    sfx(g, 'warlordPower', 'senu');
    toast(g, 'THE RAMP IS DONE', 'Four abreast, up onto your wall', '#ffcf8a');
  });
  g.events.on('woken', ({ u }) => crew(u));

  return {
    surges: [
      { id: 'senu_1', name: 'The First Stone', at: 34, tier: 1 },
      { id: 'senu_2', name: 'A Matter of Slope', at: 86, tier: 2 },
      { id: 'senu_3', name: 'The Heavy Work', at: 138, tier: 3 },
      { id: 'senu_4', name: 'The Opening', at: 190, tier: 4 },
    ],
    meter() {
      const r = rampSiteNow(g), n = g.ramps.length;
      if (!r) return { label: n ? `${n === 1 ? 'RAMP' : `${n} RAMPS`} · DONE` : 'RAMP', pct: n ? 1 : 0, hot: n > 0 };
      const k = Math.min(1, r.laid / r.need);
      return { label: `RAMP ${n} · ${Math.floor(k * 100)}%`, pct: k, hot: k > 0.8 };
    },
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      if (director.elapsed >= st.next && g.ramps.length < st.assault && !rampSiteNow(g)) { st.next = director.elapsed + 4; choose(); }
      c.tick(dt, 20, () => {});
    },
    trickle(t, intel, group) {
      const { site, up, s0 } = fronts(intel), s1 = weak(director, intel).find((s) => s !== s0) || s0, n = Math.max(1, Math.round(group * 1.1));
      if (rand() < 0.24) { // (somebody has to look at the other walls)
        c.send(s1, [['tomb_lidbearer', 40], ['tomb_mummy', 40], ['tomb_bowman', 20]], n);
        if (t > 40 && rand() < 0.5 * g.diff.siegeMul) director.scheduleWave({ side: s1, type: rand() < 0.5 ? 'ladder' : 'ram', count: 1 }, 1.2 + rand() * 1.8);
        return n;
      }
      const hands = site ? 0.62 : 0.35;
      for (let i = 0; i < n; i++) {
        const r = rand();
        if (r < hands) director.scheduleWave({ side: s0, type: 'tomb_mummy', role: 'assault', count: 1, with: loaded });
        else director.scheduleWave({ side: up ? sideOf(up) : s0, ...(r < 0.86 ? { type: 'tomb_lidbearer', role: 'assault' } : { type: 'tomb_bowman', role: 'archer' }), count: 1, with: up ? upIt(up) : crew });
      }
      if (t > 60 && rand() < 0.1) director.scheduleWave({ side: s0, type: 'tomb_beetle', role: 'assault', count: 1, with: crew });
      return n;
    },
    resolveSurge(surge, intel) {
      const { up, s0 } = fronts(intel), s1 = weak(director, intel).find((s) => s !== s0) || s0;
      const waves = c.waves({
        1: [[s0, 'tomb_mummy', 9, 0.3], [s0, 'tomb_lidbearer', 5, 0.45], [s0, 'tomb_bowman', 3, 0.7], [s1, 'tomb_lidbearer', 4, 0.5], [s1, 'ladder', 1]],
        2: [[s0, 'tomb_mummy', 11, 0.3], [s0, 'tomb_lidbearer', 6, 0.4], [s0, 'tomb_beetle', 2, 0.9], [s0, 'tomb_bowman', 4, 0.6], [s0, 'tomb_embalmer', 1], [s1, 'ram', 1], [s1, 'tomb_lidbearer', 5]],
        3: [[s0, 'tomb_colossus', 1], [s0, 'tomb_mummy', 12, 0.28], [s0, 'tomb_lidbearer', 8, 0.35], [s0, 'tomb_beetle', 4, 0.8], [s0, 'tomb_bowman', 4, 0.6], [s0, 'tomb_embalmer', 1], [s1, 'ladder', 1], [s1, 'tomb_lidbearer', 6]],
        4: [[s0, 'tomb_colossus', 1], [s0, 'tomb_mummy', 14, 0.25], [s0, 'tomb_lidbearer', 13, 0.3], [s0, 'tomb_beetle', 5, 0.7], [s0, 'tomb_bowman', 5, 0.5], [s0, 'tomb_embalmer', 2, 1], [s1, 'ram', 1], [s1, 'ladder', 1], [s1, 'tomb_lidbearer', 8, 0.35]],
      }[surge.tier]);
      for (const w of waves) {
        if (w.side !== s0 || !w.type.startsWith('tomb_')) continue;
        if (up && !HANDS.includes(w.type)) { w.side = sideOf(up); w.with = upIt(up); }
        else w.with = w.type === 'tomb_mummy' || w.type === 'tomb_colossus' ? loaded : crew;
      }
      c.set(surge, waves);
    },
    beforeLaunch(surge) {
      st.assault = surge.tier;
      bark(g, [
        'One block each, and carry it with your knees.',
        'The angle is good. The pace is not. Bring more.',
        'Now the heavy work. Send for the big one.',
        g.ramps.some((r) => r.state === 'docked') ? 'It is open. Go up and correct them.' : 'It opens tonight, finished or not. MOVE!',
      ][surge.tier - 1], { force: true, mood: surge.tier === 4 ? 'rage' : 'normal' });
    },
    rollTowerSquad: () => c.squad('tomb_lidbearer', 'tomb_mummy'),
  };
}

export const TOMB_PERSONAS = { tiaret: tiaretPersona, nebamun: nebamunPersona, senu: senuPersona };
