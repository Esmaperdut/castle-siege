// js/drownedDirectors.js
// The Black Court's warlords, plugged into the shared Siege Director like all the others.
//
//   PRINCE NERION - "The Night Flight"
//     Everything he does turns on where your Commander stands. His dragons fly at him, so the player leads them
//     (js/sim/nightflight.js); his drakes run up the wall farthest from him. In the last assault he flies too, and
//     once his dragon is shot down he comes for the crown on foot.
//
//   ADMIRAL CORVANE - "Anchors Away"
//     Great Anchors (js/sim/anchor.js) wind walls down on several sides at once: the Commander and the swordsmen cut
//     the chains, bows break the engines. By the gap of a wall they do pull down, the Three Sisters walk in.
//
//   MISTRESS VELKA - "The Cage"
//     Before each assault but the first her cage tower comes to the wall where your men stand closest together, and its chains
//     take 12 of them at most (js/sim/captives.js). Then it docks there, with them in it: no bow aims at it, the Commander and the swordsmen break
//     it, and they come home. Space them out and she takes few.
import { WORLD_W, WORLD_H } from './castles.js';
import { bark, toast, sfx } from './sim/state.js';
import { emitPopup } from './particles.js';
import { clamp, dist } from './utils.js';
import { realSeconds } from './config.js';
import { court as sharedCourt, SIDE, alive } from './court.js';
import { AGAIN, dragonsOf } from './sim/nightflight.js';
import { startCaptives, sendCage, letRoll, towerIsOut, fullest, inCircle, SLAY, MARK, TAKES } from './sim/captives.js';
import { worthClimbing } from './sim/walkways.js';
import { engineEntry } from './sim/freeRoads.js';

const court = (director, g, rand, host, lines) => sharedCourt(director, g, rand, host, lines, ['drowned_spiner']);
const weak = (director, intel) => director.rankedSides('weakest', intel || director.analyzeSides()).map((r) => r.side);
const VIOLET = '#d9b0ff';
const MOST = 3; // dragons at a time, Nerion's own apart

function nerionPersona(director, g, rand) {
  const c = court(director, g, rand, 1.6, {
    open: [
      'What a sweet little castle. And somebody in it has a CROWN.',
      'They threw me out for cruelty. I should like to show you what they meant.',
    ],
    flight: ['There. The one with the crown. Follow him.', 'Up, my darlings. He runs so prettily.', 'Look up, little king.'],
    drakes: ['He is over there. So go up over HERE.', 'That wall is empty. How careless of him.'],
    shot: ['You SHOT her? She was four hundred years old!', 'I had that one from an egg.'],
    engine: ['It was only wood. The next one is only wood too.'],
    breach: ['A door. How thoughtful.', 'In, all of you. Alive, if it is no trouble.'],
    cmd: ['Down already? Get him up. I was not finished.', 'Do not touch the crown. It is mine.'],
    chatter: [
      'My cousins still write to me. Mostly they ask me to stop.',
      'You keep looking up. Good. Keep doing that.',
      'I am told I have no heart. I have several. They are in a drawer.',
      'I would trade this whole fleet for that hat.',
      'Stay on the wall a moment longer. It is such a nice straight wall.',
    ],
    late: ['It will be light soon. I detest that.'],
    himself: ['Enough. I shall fetch it myself.'],
    fallen: ['You have made me WALK.', 'My boots. In THIS.'],
  });
  g.events.on('invaderDeath', ({ inv }) => { if (inv.type === 'drowned_dragon') c.say('shot', { force: true, mood: 'grumble' }); });
  g.events.on('unhorsed', ({ u }) => {
    c.say('fallen', { force: true, mood: 'rage', dur: 5 });
    emitPopup(g.fx, clamp(u.x, 60, WORLD_W - 60), clamp(u.y - 50, 40, WORLD_H - 40), 'PRINCE NERION', '#ecd6ff', 14, { priority: true });
    toast(g, 'THE PRINCE IS ON FOOT', 'He is coming for your Commander', VIOLET);
  });
  let flew = null;

  /** The stretch of wall farthest from the Commander that a drake can run up, and those beside it on the same side. */
  function farWalls() {
    const k = g.commander, all = [];
    for (const s of g.castle.dockSlots) {
      const seg = g.segmentById.get(s.segmentId);
      if (!seg || seg.inner || seg.kind !== 'wall' || g.breached.has(seg.id) || all.some((w) => w.seg === seg) || !worthClimbing(g, s)) continue;
      all.push({ seg, far: dist(k.x, k.y, s.rampartPt.x, s.rampartPt.y) });
    }
    if (!all.length) return null;
    const { seg: first } = all.reduce((a, b) => (b.far > a.far ? b : a));
    return all.map((w) => w.seg).filter((s) => s.side === first.side && dist(s.dockPoint.x, s.dockPoint.y, first.dockPoint.x, first.dockPoint.y) < 170);
  }
  function drakes(n, delay = 0) {
    director.at(delay, () => {
      const walls = farWalls();
      if (!walls) return;
      const [{ side, dockPoint: pt }] = walls, { road } = engineEntry(g, director.pickRoad(side), [{ side, pt }]);
      let i = 0;
      director.scheduleWave({ side, road: road.id, type: 'drowned_drake', role: 'assault', count: n, gap: 0.5, with: (u) => { u.segId = walls[i++ % walls.length].id; } });
      c.say('drakes', { mood: 'glee' });
      if (n > 1) toast(g, 'DRAKES', `They are running for your ${SIDE[side]} wall`, VIOLET);
    });
  }

  return {
    surges: [
      { id: 'nerion_1', name: 'The First Flight', at: 36, tier: 1 },
      { id: 'nerion_2', name: 'Sport', at: 88, tier: 2 },
      { id: 'nerion_3', name: 'The Hunt', at: 140, tier: 3 },
      { id: 'nerion_4', name: 'For the Crown', at: 190, tier: 4 },
    ],
    /** How long till they fly again, and how many. */
    meter() {
      const F = g.flight, n = dragonsOf(g).length;
      if (!n) return { label: 'NO DRAGONS', pct: 0, hot: false };
      const many = n > 1 ? `${n} DRAGONS` : 'DRAGON';
      if (F.state === 'follow') return { label: `${many} · THEY FOLLOW HIM`, pct: 1, hot: true };
      if (F.state !== 'wait') return { label: `${many} · THEY DIVE`, pct: 1, hot: true };
      const left = Math.max(0, F.nextAt - g.time);
      return { label: `${many} · ${Math.ceil(realSeconds(left))}s`, pct: 1 - left / AGAIN, hot: false };
    },
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      const s = g.flight.state;
      if (s === 'follow' && flew !== s) c.say('flight', { force: true, mood: 'glee' });
      flew = s;
      c.tick(dt, 20, () => {});
    },
    trickle(t, intel, group) {
      const [w0, w1 = w0] = weak(director, intel), side = rand() < 0.6 ? w0 : w1;
      const n = c.send(side, [['drowned_blade', 62], ['drowned_spiner', 20], ['drowned_dancer', t > 60 ? 14 : 0], ['drowned_headsman', t > 100 ? 14 : 0]], Math.max(1, Math.round(group * (t < 70 ? 0.72 : t < 130 ? 1 : 1.2))));
      if (t > 60 && rand() < 0.16 && alive(g, 'drowned_drake') < 3) drakes(1);
      if (t > 28 && rand() < 0.30 * g.diff.siegeMul) director.scheduleWave({ side, type: rand() < 0.75 ? 'ladder' : 'ram', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1 = s0, s2 = s1] = weak(director, intel);
      const waves = c.waves({
        1: [[s0, 'drowned_dragon', 1], [s0, 'drowned_blade', 5, 0.45], [s0, 'ladder', 1], [s0, 'drowned_spiner', 2, 0.8], [s1, 'drowned_blade', 3, 0.5], [s1, 'ladder', 1]],
        2: [[s1, 'drowned_dragon', 1], [s0, 'ram', 1], [s0, 'drowned_blade', 8, 0.35], [s0, 'drowned_dancer', 3, 0.6], [s0, 'drowned_spiner', 4, 0.6], [s1, 'ladder', 1], [s1, 'drowned_blade', 6, 0.35]],
        3: [[s0, 'drowned_dragon', 2, 1.2], [s0, 'tower', 1], [s0, 'ram', 1], [s0, 'drowned_blade', 13, 0.28], [s0, 'drowned_headsman', 5, 0.7], [s0, 'drowned_spiner', 5, 0.6], [s1, 'ladder', 1], [s1, 'drowned_blade', 10, 0.3], [s1, 'drowned_dancer', 5, 0.5], [s2, 'ladder', 1], [s2, 'drowned_blade', 6, 0.4]],
        4: [[s0, 'drowned_nerion', 1], [s0, 'drowned_dragon', 2, 1.2], [s0, 'tower', 1], [s0, 'ram', 1], [s0, 'drowned_blade', 16, 0.24], [s0, 'drowned_headsman', 7, 0.6], [s0, 'drowned_spiner', 6, 0.5], [s1, 'ladder', 1], [s1, 'ram', 1], [s1, 'drowned_blade', 13, 0.26], [s1, 'drowned_dancer', 7, 0.4], [s2, 'ladder', 1], [s2, 'drowned_blade', 8, 0.35], [s2, 'drowned_headsman', 3, 0.7]],
      }[surge.tier]);
      const more = waves.find((w) => w.type === 'drowned_dragon');
      if (more) more.count = Math.max(0, Math.min(more.count, MOST - dragonsOf(g).length));
      c.set(surge, waves);
    },
    beforeLaunch(surge) {
      if (surge.tier > 1) drakes([0, 0, 2, 4, 5][surge.tier], 5);
      if (surge.tier === 4) { sfx(g, 'takeWing', 'drowned_dragon'); director.at(6, () => c.say('himself', { force: true, mood: 'rage', dur: 5 })); }
      bark(g, [
        'Just the one dragon to begin with. One does not serve everything at once.',
        'He knows they follow him. That is what makes it SPORT.',
        'Two this time. And somebody go and see to the far wall.',
        'All of them. All of you. And ME.',
      ][surge.tier - 1], { force: true, dur: 5, mood: surge.tier === 4 ? 'rage' : 'normal' });
    },
    rollTowerSquad: () => c.squad('drowned_headsman', 'drowned_blade'),
  };
}

function corvanePersona(director, g, rand) {
  const c = court(director, g, rand, 1.5, {
    open: [
      'Land. I had forgotten how badly it is kept.',
      'Sixty years at sea, and THIS is what you have been building. Bring up the anchors.',
    ],
    bites: ['She bites! Wind her in, slowly. I like to watch.', 'Fast in the stones. Heave!', 'A good holding wall. Pity about the wall.'],
    cut: ['Who cut that? That chain was older than your castle!', 'Another chain. We have a mile of it.', 'Splice it. Load again. I have time.'],
    down: ['Man overboard. Wall overboard.', 'There. Now it is a harbour.'],
    sisters: ['Ladies. After you.', 'Let the Sisters in. Mind which one you feed first.'],
    lost: ['My ANCHOR! Do you know what that weighs?', 'Broken. Bring up the spare.'],
    engine: ['Timber. I have ships full of it.'],
    breach: ['She is holed below the line.'],
    cmd: ['Your captain is down. A captain ought to float.'],
    chatter: [
      'The floor does not move. How do you people sleep?',
      'I had a cabin boy who asked for mercy once. ONCE.',
      'You could sail this keep, with a few holes in it.',
      'I am told there are trees. I do not hold with trees.',
      'Everything comes up in the end, if you wind for long enough.',
    ],
    late: ['Tide is turning. Everything you have, on the chains.'],
    himself: ['Lower the boat. I am going ashore.'],
  });
  const anchors = () => g.sieges.filter((s) => s.kind === 'anchor' && s.state !== 'destroyed' && s.state !== 'parked' && !s.remove);
  const sideOf = (id) => SIDE[(g.segmentById.get(id) || {}).side] || '';
  let told = false, tier = 1, coming = 0;
  g.events.on('anchorBites', ({ seg }) => {
    c.say('bites', { mood: 'glee' });
    toast(g, `ANCHOR IN YOUR ${SIDE[seg.side].toUpperCase()} WALL`, told ? 'Cut the chain, or shoot the engine' : 'Cut the chain by hand, up there. Bows can break the engine', VIOLET);
    told = true;
  });
  g.events.on('chainCut', () => c.say('cut', { mood: 'grumble' }));
  g.events.on('engineDestroyed', ({ s }) => { if (s.kind === 'anchor') c.say('lost', { force: true, mood: 'rage' }); });
  // a wall pulled down: she comes in by that gap. One of her at a time, two in the last assault
  g.events.on('anchorPulled', ({ seg }) => {
    c.say('down', { force: true, mood: 'glee' });
    if (alive(g, 'drowned_sisters') + coming >= (tier > 3 ? 2 : 1)) return;
    coming++;
    director.scheduleWave({ side: seg.side, type: 'drowned_sisters', role: 'assault', count: 1, with: (u) => { coming--; u.segId = seg.id; } }, 2);
    director.at(3, () => { c.say('sisters', { force: true, mood: 'glee' }); toast(g, 'THE THREE SISTERS ARE COMING', `Through the gap in your ${SIDE[seg.side]} wall`, VIOLET); });
  });
  /** As many more anchors as make `n` of them, a side each. */
  const weigh = (sides, n) => { for (let i = anchors().length; i < n; i++) director.scheduleWave({ side: sides[i % sides.length], type: 'anchor', count: 1 }, i * 2); };

  return {
    surges: [
      { id: 'corvane_1', name: 'Heave', at: 36, tier: 1 },
      { id: 'corvane_2', name: 'Both Anchors', at: 88, tier: 2 },
      { id: 'corvane_3', name: 'The Capstan Turns', at: 140, tier: 3 },
      { id: 'corvane_4', name: 'All Hands Ashore', at: 190, tier: 4 },
    ],
    /** The wall nearest to coming down, or how many anchors are left. */
    meter() {
      const all = anchors(), at = all.filter((s) => s.chain);
      if (!all.length) return { label: 'NO ANCHORS', pct: 0, hot: false };
      const n = all.length > 1 ? `${all.length} ANCHORS` : 'ANCHOR';
      if (!at.length) {
        const s = all.reduce((a, b) => ((b.load || 0) > (a.load || 0) ? b : a)), here = s.state === 'attack';
        return { label: `${n} ${here ? '· LOADING' : 'COMING'}`, pct: here ? s.load : 0, hot: false };
      }
      const left = (s) => g.segmentHp[s.segId] / g.segmentById.get(s.segId).maxHp, s = at.reduce((a, b) => (left(b) < left(a) ? b : a));
      return { label: `${at.length > 1 ? `${at.length} WALLS` : 'WINDING'} · ${sideOf(s.segId).toUpperCase()}${at.length > 1 ? ' FIRST' : ' WALL'}`, pct: 1 - left(s), hot: true };
    },
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) { c.tick(dt, 20, () => {}); },
    trickle(t, intel, group) {
      const [w0, w1 = w0] = weak(director, intel), side = rand() < 0.6 ? w0 : w1;
      const n = c.send(side, [['drowned_blade', 62], ['drowned_spiner', 20], ['drowned_dancer', t > 60 ? 12 : 0], ['drowned_headsman', t > 90 ? 14 : 0]], Math.max(1, Math.round(group * (t < 70 ? 0.75 : t < 130 ? 1.05 : 1.25))));
      if (t > 28 && rand() < 0.26 * g.diff.siegeMul) director.scheduleWave({ side, type: 'ladder', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const [s0, s1 = s0, s2 = s1] = weak(director, intel);
      c.set(surge, c.waves({
        1: [[s0, 'drowned_blade', 5, 0.45], [s0, 'ladder', 1], [s0, 'drowned_spiner', 2, 0.8], [s1, 'drowned_blade', 3, 0.5]],
        2: [[s0, 'drowned_blade', 7, 0.35], [s0, 'drowned_headsman', 2, 0.8], [s0, 'drowned_spiner', 4, 0.6], [s1, 'ladder', 1], [s1, 'drowned_blade', 6, 0.35]],
        3: [[s0, 'tower', 1], [s0, 'drowned_blade', 14, 0.28], [s0, 'drowned_headsman', 6, 0.7], [s0, 'drowned_spiner', 5, 0.6], [s1, 'ladder', 1], [s1, 'drowned_blade', 12, 0.28], [s1, 'drowned_dancer', 5, 0.5], [s2, 'ladder', 1], [s2, 'drowned_blade', 7, 0.4]],
        4: [[s0, 'drowned_corvane', 1], [s0, 'tower', 1], [s0, 'drowned_blade', 18, 0.24], [s0, 'drowned_headsman', 8, 0.6], [s0, 'drowned_spiner', 6, 0.5], [s1, 'ladder', 1], [s1, 'drowned_blade', 15, 0.26], [s1, 'drowned_dancer', 7, 0.45], [s2, 'ladder', 1], [s2, 'drowned_blade', 10, 0.32], [s2, 'drowned_headsman', 3, 0.7]],
      }[surge.tier]));
      surge.anchorSides = [s0, s1, s2];
    },
    beforeLaunch(surge) {
      tier = surge.tier;
      weigh(surge.anchorSides, [0, 1, 2, 2, 3][tier]);
      if (tier === 4) director.at(6, () => c.say('himself', { force: true, mood: 'rage', dur: 5 }));
      bark(g, [
        'One anchor, to see how your walls hold. Handsomely now.',
        'Two sides, two anchors. He has only the one pair of legs.',
        'Keep them winding. And the tower. And the headsmen, they get bored.',
        'All three, and all hands. I want this castle at the BOTTOM.',
      ][tier - 1], { force: true, dur: 5, mood: tier === 4 ? 'rage' : 'normal' });
    },
    rollTowerSquad: () => c.squad('drowned_headsman', 'drowned_blade'),
  };
}

const EARLY = 17; // s before the assault that Velka's cage tower comes

function velkaPersona(director, g, rand) {
  const c = court(director, g, rand, 1.8, {
    open: [
      'Good evening. I have come for some of your men. You will not need all of them.',
      'Such a well kept wall. Such well kept men. I shall look after them.',
    ],
    marks: ['How nicely they stand together. Those, please.', 'That wall. All of it. Mind the hats.', 'They have already formed a queue. How thoughtful.'],
    taken: ['Those are mine now.', 'Hush. You are only changing employers.', 'Gently. Bruises lower the price.'],
    few: ['Is that ALL? I had a whole cage made.', 'You have put them all over the place. It is very untidy.'],
    comes: ['I am bringing your men back. Do come and say hello.', 'You left these lying about. I put them in something safe.'],
    cage: ['Five seconds each. I find it keeps the conversation going.', 'There they are. Which one did you like best?'],
    slain: ['Next.', 'He was not paying attention. Next.'],
    home: ['You broke my CAGE. Do you know how long it takes to get one that fits?', 'Keep them, then. They complained about the food.'],
    engine: ['One notices these things. One writes them down.'],
    breach: ['A door. How considerate.'],
    cmd: ['No, leave the captain. It is so much worse for a captain to watch.'],
    chatter: [
      'There is no need to shout. Nobody I keep has ever needed to shout.',
      'I once let one go. It was a mistake, and he agreed.',
      'Your walls are cold. My ships are dry, and there is soup.',
      'I never raise my voice. I raise the price.',
    ],
    late: ['It is late. I should like to have everybody indoors.'],
    himself: ['I will come and choose for myself.'],
  });
  const tower = () => g.sieges.find((s) => s.cage && s.cage.length && s.state !== 'destroyed');
  let look = { t: 0, n: 0 };
  const men = (n) => `${n} ${n > 1 ? 'MEN' : 'MAN'}`;
  startCaptives(g);
  g.events.on('chainsMark', () => {
    c.say('marks', { force: true, mood: 'glee' });
    toast(g, 'HER CHAINS COME DOWN THERE', `They take whoever stands close together, ${TAKES} at most. Space your men out`, VIOLET);
  });
  g.events.on('menTaken', ({ n }) => {
    c.say(n < 5 ? 'few' : 'taken', { force: true, mood: n < 5 ? 'grumble' : 'glee' });
    toast(g, `SHE HAS ${men(n)} OF YOURS`, 'In her cage, over there. They come with her assault', VIOLET);
  });
  g.events.on('cageComes', ({ s }) => {
    c.say('comes', { force: true, mood: 'glee' });
    toast(g, `${men(s.cage.length)} OF YOURS IN HER CAGE`, 'No bowman will shoot at that tower. Break it by hand at the wall', VIOLET);
  });
  g.events.on('cageOpens', ({ s }) => {
    c.say('cage', { force: true, mood: 'glee' });
    toast(g, `BREAK THE CAGE TOWER, ${SIDE[(g.segmentById.get(s.segId) || {}).side || 'N'].toUpperCase()} WALL`, 'By hand, and fast: they take one man every 5 seconds', VIOLET);
  });
  g.events.on('captiveSlain', () => c.say('slain', { mood: 'glee' }));
  g.events.on('menHome', ({ n }) => { c.say('home', { force: true, mood: 'rage' }); toast(g, `${men(n)} HOME`, 'They walk back to their posts', '#ffe484'); });

  return {
    surges: [
      { id: 'velka_1', name: 'The Invitations', at: 36, tier: 1 },
      { id: 'velka_2', name: 'The Cage', at: 88, tier: 2 },
      { id: 'velka_3', name: 'Visiting Hours', at: 140, tier: 3 },
      { id: 'velka_4', name: 'Everybody Stays', at: 190, tier: 4 },
    ],
    /** How long till the chains and whom they would take now; then the cage, and how soon the next one in it dies. */
    meter() {
      const s = tower(), P = g.captor;
      if (P.phase === 'marks') return { label: `CHAINS IN ${Math.max(1, Math.ceil(realSeconds(MARK - P.t)))}s · ${men(inCircle(g, P.at).length)}`, pct: P.t / MARK, hot: true };
      if (s) return s.cageSeen ? { label: `${men(s.cage.length)} IN THE CAGE`, pct: 1 - s.slayT / SLAY, hot: true } : { label: `${P.phase ? 'SHE HAS' : 'CAGE COMING ·'} ${men(s.cage.length)}`, pct: s.cage.length / TAKES, hot: !P.phase };
      const next = director.surges.find((q) => q.tier > 1 && !q.launched && !q.sent);
      if (P.phase) return { label: 'HER CAGE IS HERE', pct: 1, hot: true };
      if (!next) return { label: 'HER CAGE IS EMPTY', pct: 0, hot: false };
      if (!(g.time < look.t)) { const f = fullest(g); look = { t: g.time + 0.5, n: f ? f.n : 0 }; }
      const left = Math.max(0, next.at - EARLY - director.elapsed);
      return { label: `CHAINS IN ${Math.ceil(realSeconds(left))}s · WOULD TAKE ${look.n}`, pct: 1 - Math.min(1, left / 52), hot: false };
    },
    open() { c.say('open', { force: true, dur: 5 }); },
    update(dt) {
      c.tick(dt, 20, () => {});
      const q = director.surges.find((o) => o.tier > 1 && !o.launched && !o.sent && director.elapsed >= o.at - EARLY);
      if (!q) return;
      q.sent = true;
      const side = weak(director)[0];
      sendCage(g, (near) => g.spawnSiege('tower', director.pickRoad(side).id, { side, near }));
    },
    trickle(t, intel, group) {
      const [w0, w1 = w0] = weak(director, intel), side = rand() < 0.6 ? w0 : w1;
      const n = c.send(side, [['drowned_blade', 60], ['drowned_spiner', 20], ['drowned_dancer', t > 60 ? 16 : 6], ['drowned_headsman', t > 90 ? 14 : 0]], Math.max(1, Math.round(group * (t < 70 ? 0.75 : t < 130 ? 1.05 : 1.25))));
      if (t > 28 && rand() < 0.3 * g.diff.siegeMul) director.scheduleWave({ side, type: 'ladder', count: 1 }, 1 + rand() * 1.8);
      return n;
    },
    resolveSurge(surge, intel) {
      const ours = towerIsOut(g) && g.captor.side, [s0, s1 = s0, s2 = s1] = ours ? [g.captor.side, ...weak(director, intel).filter((s) => s !== g.captor.side)] : weak(director, intel);
      c.set(surge, c.waves({
        1: [[s0, 'ladder', 1], [s0, 'drowned_blade', 6, 0.45], [s0, 'drowned_spiner', 2, 0.8], [s1, 'ladder', 1], [s1, 'drowned_blade', 4, 0.5]],
        2: [[s0, 'tower', 1], [s0, 'drowned_blade', 7, 0.35], [s0, 'drowned_dancer', 3, 0.5], [s0, 'drowned_spiner', 4, 0.6], [s1, 'ladder', 1], [s1, 'ladder', 1], [s1, 'drowned_blade', 7, 0.35], [s1, 'drowned_headsman', 3, 0.7]],
        3: [[s0, 'tower', 1], [s0, 'drowned_blade', 12, 0.3], [s0, 'drowned_headsman', 5, 0.7], [s0, 'drowned_spiner', 5, 0.6], [s1, 'ladder', 1], [s1, 'ram', 1], [s1, 'drowned_blade', 11, 0.3], [s1, 'drowned_dancer', 5, 0.5], [s2, 'ladder', 1], [s2, 'drowned_blade', 6, 0.4]],
        4: [[s0, 'tower', 1], [s0, 'drowned_velka', 1], [s0, 'drowned_blade', 16, 0.24], [s0, 'drowned_headsman', 7, 0.6], [s0, 'drowned_spiner', 6, 0.5], [s1, 'ladder', 1], [s1, 'ram', 1], [s1, 'drowned_blade', 14, 0.26], [s1, 'drowned_dancer', 7, 0.45], [s2, 'ladder', 1], [s2, 'drowned_blade', 9, 0.32], [s2, 'drowned_headsman', 3, 0.7]],
      }[surge.tier]).filter((w) => !(towerIsOut(g) && w.type === 'tower'))); // (hers is there already)
    },
    beforeLaunch(surge) {
      letRoll(g);
      if (surge.tier === 4) director.at(6, () => c.say('himself', { force: true, dur: 5 }));
      bark(g, [
        'A few ladders first. I should like to see how they stand.',
        'Bring up the tower. And the cage, of course.',
        'Everybody in my book is to be read out today.',
        'I will take all of them now. All. It is tidier.',
      ][surge.tier - 1], { force: true, dur: 5 });
    },
    rollTowerSquad: () => c.squad('drowned_headsman', 'drowned_blade'),
  };
}

export const DROWNED_PERSONAS = { nerion: nerionPersona, corvane: corvanePersona, velka: velkaPersona };
