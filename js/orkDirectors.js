// js/orkDirectors.js
// The two Ork Horde warlords. Each is a "persona" plugged into the shared Siege
// Director: the director keeps the bookkeeping (front intel, road picking, siege
// slot reservation, the scheduler), the persona decides WHAT to send, WHERE, and
// WHEN — and talks while doing it.
//
//   WARBOSS GORGRAK SKULLSPLITTA — "Brute Krump"
//     Seeks the strongest wall, holds a grudge, grows angrier with every dead ork.
//     RAGE 100% → BELLOW: the whole horde frenzies and fresh berserkers charge.
//
//   SKABNATCH MOONSNEER — "Dirty Tricks"
//     Lying war-horns (feints), avoids the Commander, drowns quiet walls in goblin
//     ladders, leashes trolls to breaches, and loses his NERVE when goblins die fast.
//
//   GRUBNAK DEEPDELVE — "Undermine"
//     Picks ONE dig site and sends Cave Goblin sappers at it, some popping out of
//     telegraphed TUNNELS. Sapper digging fills his DIG meter: at 100% a CAVE-IN
//     smashes the dig site — unless every sapper at that wall is dead in time.
//
//   ULKA FANGRUNNER — "Wolf Hunt"
//     Hammer and anvil: Orc Boyz shieldwalls pin your strongest wall while wolf
//     packs roam to the weakest. The pack HOWLS and turns on a new wall every
//     ~18s, smells every breach, and the HUNT meter ends in a Blood Moon hunt.

import { bark, toast, sfx } from './sim/state.js';
import { FINAL_WAVE_SECONDS } from './config.js';
import { clamp, dist, dirVec } from './utils.js';
import { invaderSolidAt, inCourtyard, isOnBattlefield } from './sim/movement.js';
import { frenzy } from './sim/orks.js';
import { emitPopup, emitRing, emitBurst } from './particles.js';
import { damageSegment, applyDamage } from './sim/combat.js';

// ------------------------------------------------------------------ helpers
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

function sideCenter(castle, side) {
  const segs = castle.segments.filter((s) => s.side === side);
  if (!segs.length) return { x: 640, y: 360 };
  let x = 0;
  let y = 0;
  for (const s of segs) { x += s.x + s.w * 0.5; y += s.y + s.h * 0.5; }
  return { x: x / segs.length, y: y / segs.length };
}

function aliveOfType(g, type) {
  let n = 0;
  for (const inv of g.invaders) if (inv.type === type && inv.state !== 'death' && !inv.remove) n++;
  return n;
}

function roleFor(type) {
  return type === 'ork_forest_goblin' || type === 'ork_shaman' ? 'archer' : 'assault';
}

const SIDE_NAMES = { N: 'NORTH', S: 'SOUTH', E: 'EAST', W: 'WEST' };
const GOBLINS = new Set(['ork_night_goblin', 'ork_forest_goblin', 'ork_cave_goblin']);

function alive(inv) {
  return inv.state !== 'death' && !inv.remove;
}

/** Segments of one side, the breached ones first, then the most damaged. */
function sideSegments(g, side) {
  return g.castle.segments
    .filter((s) => s.side === side)
    .sort((a, b) => {
      const ba = g.breached.has(a.id) ? 1 : 0;
      const bb = g.breached.has(b.id) ? 1 : 0;
      if (ba !== bb) return bb - ba;
      return g.segmentHp[a.id] / a.maxHp - g.segmentHp[b.id] / b.maxHp;
    });
}

/** Free to be re-routed to another wall: outside the castle, on foot, not on an engine. */
function canReroute(inv) {
  return alive(inv) && inv.entered && inv.layer === 0 && !inv.inCourt && !inv.climbing
    && !inv.descending && !inv.ladderId && !inv.towerId && !inv.ramId && inv.role !== 'archer';
}

function makeOpenBarks(g, lines) {
  return () => bark(g, lines[Math.floor(g.rng.next() * lines.length) % lines.length], { force: true, dur: 5 });
}

// ================================================================== GORGRAK
function gorgrakPersona(director, g, rand) {
  const diff = g.diff;
  const st = {
    rage: 0,
    bellowCd: 0,
    bellows: 0,
    grudgeSide: null,
    grudgeUntil: 0,
    impatient: false,
    giants: 0,
    cmdDead: false,
    chatterT: 30,
  };

  const lines = {
    open: [
      `OI! 'UMIES! COME OUT AN' FIGHT, OR I'LL COME IN AN' GET YA!`,
      `RED TUSK! RED TUSK! CHAAARGE, YA GITS!`,
      `I'M GORGRAK! I'M DA BIGGEST! SO I'M DA BOSS! SMASH DA CASTLE!`,
    ],
    grudge: [
      `DAT wall! Da one wiv all da 'umies! SMASH IT!`,
      `Where's da best fight? DERE! Everyone go DERE!`,
      `Dem lot fink dey're 'ard. Show 'em 'ard, boyz!`,
    ],
    breach: [
      `HAR! DA WALL'S GONE ALL SOFT!`,
      `A 'OLE! GET IN DA 'OLE! STOMP DA LITTLE GITS!`,
      `SEE? WALLS IS JUST ROCKS WAITIN' TO BE SMASHED!`,
    ],
    engine: [
      `DAT WAS MY BEST RAM! …I'LL BUILD A BIGGA ONE!`,
      `OI! STOP BREAKIN' MY TOYS!`,
      `Grr. Somebody's gettin' krumped for dat.`,
    ],
    bellow: [
      `RRRAAAAGH! NOW I'M PROPPA ANGRY!`,
      `YOU MADE GORGRAK MAD! KRUMP 'EM ALL!`,
      `FASTER! 'ARDER! MORE TEEF! GO GO GO!`,
    ],
    troll: [`Wot, dead? Trolls is s'posed ta grow back!`, `Dat troll owed me five teef.`],
    giant: [`…wot. Who's gonna carry me now?`, `TIMBERRR! …dat was MY giant!`],
    cmd: [`DA SHINY 'UMIE IS DOWN! HAR HAR HAR!`, `Dere goes yer boss! Dat's wot 'appens!`],
    impatient: [
      `OI! WHY'S DAT WALL STILL STANDIN'?! BASH DA GATE! BASH IT 'ARDER!`,
      `I'M BORED! ALL DA RAMS TO DA GATE, NOW!`,
    ],
    chatter: [
      `Is it krumpin' time yet? It's ALWAYS krumpin' time.`,
      `Dem 'umies taste like tin.`,
      `Shamans! More green! MORE!`,
      `Black Orks, keep dem gobbos in line!`,
      `Boyz! Shields up! Arrows is just angry splinters!`,
      `Wolf boyz, go round da side an' bite somefin'!`,
    ],
    late: [`Still alive?! Dat's… actually quite impressive. STILL GONNA KRUMP YA!`],
  };
  const say = (key, opts) => {
    const arr = lines[key];
    return bark(g, arr[Math.floor(rand() * arr.length) % arr.length], opts);
  };

  const strongest = (intel) => {
    const list = [...(intel || director.analyzeSides()).values()];
    list.sort((a, b) => {
      const sa = a.defPower + (a.hasGate ? 0.5 : 0) + (a.hasBreach ? 1.0 : 0);
      const sb = b.defPower + (b.hasGate ? 0.5 : 0) + (b.hasBreach ? 1.0 : 0);
      return sb - sa;
    });
    if (st.grudgeSide && director.elapsed < st.grudgeUntil) {
      const i = list.findIndex((x) => x.side === st.grudgeSide);
      if (i > 0) list.unshift(list.splice(i, 1)[0]);
    }
    return list;
  };

  const gateSide = () => {
    const gate = g.castle.segments.find((s) => !s.inner && s.kind === 'gate' && !g.breached.has(s.id));
    return gate ? gate.side : null;
  };

  function addRage(n) {
    st.rage = clamp(st.rage + n, 0, 100);
  }

  function bellow(forced) {
    st.rage = 0;
    st.bellowCd = 20;
    st.bellows++;
    let n = 0;
    for (const inv of g.invaders) {
      if (inv.state === 'death' || inv.remove || !inv.cfg || inv.cfg.faction !== 'ork') continue;
      inv.frenzyT = Math.max(inv.frenzyT || 0, 8);
      inv.frenzyRate = 1.35;
      inv.frenzySpeed = 1.25;
      n++;
      if (n % 6 === 0) emitRing(g.fx, inv.x, inv.y - 8, { r0: 4, r1: 26, life: 0.5, color: 'rgba(230, 70, 40, 0.85)', width: 2 });
    }
    if (director.elapsed < FINAL_WAVE_SECONDS) {
      const side = st.grudgeSide || strongest()[0]?.side;
      director.scheduleWave({ side, type: 'ork_savage', role: 'assault', count: 4 + st.bellows, gap: 0.35 }, 0.6);
      director.scheduleWave({ side, type: 'ork_boyz', role: 'assault', count: 3, gap: 0.5 }, 1.0);
      director.scheduleWave({ side, type: 'ork_black', role: 'assault', count: 2, gap: 0.7 }, 1.6);
    }
    sfx(g, 'orkRoar', true);
    toast(g, 'GORGRAK BELLOWS!', `Every ork on the field is FRENZIED for 8s${forced ? ' — the Great Krump begins' : ''}`, '#e8553a');
    say('bellow', { force: true, mood: 'rage' });
  }

  g.events.on('invaderDeath', ({ inv }) => {
    if (!inv.cfg || inv.cfg.faction !== 'ork') return;
    const add = {
      ork_night_goblin: 0.9, ork_forest_goblin: 0.9, ork_savage: 2.4, ork_shaman: 3,
      ork_black: 4.5, ork_troll: 12, ork_giant: 30,
      ork_boyz: 2.8, ork_wolf_rider: 2, ork_cave_goblin: 0.9,
    }[inv.type] || 1;
    addRage(add);
    if (inv.type === 'ork_troll') say('troll', { mood: 'grumble' });
    if (inv.type === 'ork_giant') say('giant', { force: true, mood: 'grumble' });
  });
  g.events.on('engineDestroyed', () => {
    addRage(10);
    say('engine', { mood: 'grumble' });
  });
  g.events.on('breach', () => {
    say('breach', { force: true, mood: 'glee' });
  });

  return {
    surges: [
      { id: 'gorgrak_1', name: 'Red Tusk Charge', at: 36, tier: 1 },
      { id: 'gorgrak_2', name: 'Troll Stampede', at: 88, tier: 2 },
      { id: 'gorgrak_3', name: 'Da Big Stompa', at: 140, tier: 3 },
      { id: 'gorgrak_4', name: "Gorgrak's Great Krump", at: 190, tier: 4 },
    ],

    meter() {
      return { label: 'RAGE', pct: st.rage / 100, hot: st.rage >= 80 };
    },

    open: makeOpenBarks(g, lines.open),

    update(dt) {
      if (st.bellowCd > 0) st.bellowCd -= dt;
      if (!st.impatient && director.elapsed > 100 && g.breached.size === 0) {
        st.impatient = true;
        say('impatient', { force: true, mood: 'rage' });
        const gs = gateSide();
        if (gs) {
          st.grudgeSide = gs;
          st.grudgeUntil = director.elapsed + 40;
          director.scheduleWave({ side: gs, type: 'ram', count: 2, gap: 2.5, trollPush: true }, 0.5);
        }
      }
      if (st.impatient && g.breached.size === 0) addRage(dt * 0.9);
      if (st.rage >= 100 && st.bellowCd <= 0) bellow(false);

      const cmdDead = !!g.commander.dead;
      if (cmdDead && !st.cmdDead) say('cmd', { force: true, mood: 'glee' });
      st.cmdDead = cmdDead;

      st.chatterT -= dt;
      if (st.chatterT <= 0) {
        st.chatterT = 28 + rand() * 14;
        say(director.elapsed > 200 ? 'late' : 'chatter', { mood: 'normal' });
      }
    },

    trickle(t, intel, group) {
      const ranked = strongest(intel);
      if (!st.grudgeSide || director.elapsed >= st.grudgeUntil) {
        const prev = st.grudgeSide;
        st.grudgeSide = ranked[0]?.side || null;
        st.grudgeUntil = director.elapsed + 25;
        if (prev && prev !== st.grudgeSide) say('grudge', { mood: 'normal' });
      }
      const primary = ranked[0]?.side;
      const secondary = ranked[1]?.side || primary;
      const side = rand() < 0.75 ? primary : secondary;
      const road = director.pickRoad(side);

      const table = t < 50
        ? [['ork_night_goblin', 30], ['ork_savage', 32], ['ork_boyz', 30], ['ork_black', 8]]
        : t < 120
          ? [['ork_night_goblin', 18], ['ork_savage', 25], ['ork_boyz', 27], ['ork_black', 18], ['ork_shaman', 7], ['ork_wolf_rider', 5]]
          : [['ork_night_goblin', 10], ['ork_savage', 24], ['ork_boyz', 24], ['ork_black', 22], ['ork_shaman', 7], ['ork_troll', 8], ['ork_wolf_rider', 5]];
      const n = Math.max(1, Math.round(group * 0.6));
      let delay = 0;
      let spawned = 0;
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'ork_troll' && aliveOfType(g, 'ork_troll') >= 3) type = 'ork_black';
        if (type === 'ork_shaman' && aliveOfType(g, 'ork_shaman') >= 4) type = 'ork_savage';
        // Red Tusk outriders ride round to the second wall
        const rRoad = type === 'ork_wolf_rider' ? director.pickRoad(secondary) : road;
        const copies = type === 'ork_night_goblin' ? 2 : 1; // goblins come in pairs, at least
        for (let c = 0; c < copies; c++) {
          director.at(delay, () => g.spawnInvader(type, rRoad.id, roleFor(type)));
          delay += 0.45;
          spawned++;
        }
      }
      if (t > 38 && rand() < 0.30 * diff.siegeMul) {
        const r = rand();
        let kind = 'ram';
        if (t > 100 && r < 0.3) kind = 'tower';
        else if (r > 0.85) kind = 'ladder';
        director.scheduleWave({ side, type: kind, count: 1, trollPush: kind === 'ram' && t > 90 && rand() < 0.4 }, 1.2 + rand() * 1.8);
      }
      return spawned;
    },

    resolveSurge(surge, intel) {
      const ranked = strongest(intel);
      const s0 = ranked[0]?.side || director.allSides[0];
      const s1 = ranked[1]?.side || s0;
      const waves = [];
      const giantOk = st.giants < (g.difficultyId === 'laststand' ? 2 : 1);
      if (surge.tier === 1) {
        waves.push({ side: s0, type: 'ork_savage', role: 'assault', count: 6, gap: 0.35 });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 5, gap: 0.45 });
        waves.push({ side: s0, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.25 });
        waves.push({ side: s0, type: 'ram', count: 1 });
        waves.push({ side: s1, type: 'ork_wolf_rider', role: 'assault', count: 3, gap: 0.5 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 2, gap: 0.45 });
      } else if (surge.tier === 2) {
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 2.0 });
        waves.push({ side: s0, type: 'ram', count: 1, trollPush: true });
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 3, gap: 0.6 });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 4, gap: 0.5 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 5, gap: 0.4 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 1 });
      } else if (surge.tier === 3) {
        if (giantOk) {
          waves.push({ side: s0, type: 'ork_giant', role: 'assault', count: 1 });
          st.giants++;
        } else {
          waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.5 });
        }
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 4, gap: 0.6 });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 5, gap: 0.5 });
        waves.push({ side: s0, type: 'ork_shaman', role: 'archer', count: 2, gap: 1.0 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s1, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.45 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 5, gap: 0.4 });
        waves.push({ side: s1, type: 'ram', count: 1 });
      } else {
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.6 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s0, type: 'ram', count: 1, trollPush: true });
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 5, gap: 0.55 });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 6, gap: 0.45 });
        waves.push({ side: s0, type: 'ork_savage', role: 'assault', count: 5, gap: 0.35 });
        waves.push({ side: s1, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.45 });
        waves.push({ side: s1, type: 'ork_black', role: 'assault', count: 3, gap: 0.6 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 5, gap: 0.4 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 2, gap: 0.9 });
        waves.push({ side: s1, type: 'ork_troll', role: 'assault', count: 1 });
        if (giantOk && g.difficultyId === 'laststand') {
          waves.push({ side: s1, type: 'ork_giant', role: 'assault', count: 1 });
          st.giants++;
        }
      }
      surge.sides = [...new Set(waves.map((w) => w.side))];
      surge.waves = waves;
    },

    beforeLaunch(surge) {
      if (surge.tier === 3 && surge.waves.some((w) => w.type === 'ork_giant')) {
        bark(g, "OI, BIG 'UN! STOMP DAT WALL FLAT!", { force: true, mood: 'glee' });
      } else if (surge.tier === 4) {
        st.rage = 100;
        bellow(true);
      } else {
        bark(g, `${surge.name.toUpperCase()}! AT DA ${SIDE_NAMES[surge.sides[0]] || 'BIG'} WALL!`, { force: true, mood: 'rage' });
      }
      sfx(g, 'orkRoar', false);
    },

    rollTowerSquad() {
      const w = {
        skirmish: [[0, 60], [1, 30], [2, 10]],
        assault: [[0, 40], [1, 35], [2, 20], [3, 5]],
        siege: [[0, 20], [1, 35], [2, 30], [3, 15]],
        onslaught: [[0, 10], [1, 28], [2, 34], [3, 20], [4, 8]],
        laststand: [[1, 20], [2, 35], [3, 30], [4, 15]],
      }[g.difficultyId] || [[1, 1]];
      const blacks = weightedPick(rand, w);
      const q = [];
      for (let i = 0; i < blacks; i++) q.push('ork_black');
      while (q.length < 4) q.push(q.length % 2 ? 'ork_boyz' : 'ork_savage');
      return q;
    },
  };
}

// ================================================================== SKABNATCH
function skabnatchPersona(director, g, rand) {
  const diff = g.diff;
  const st = {
    gobDeaths: [],
    nerve: 100,
    sulkUntil: 0,
    sulkCd: 0,
    spitePending: false,
    leashCd: 0,
    cmdDead: false,
    chatterT: 26,
  };

  const lines = {
    open: [
      `Psst… 'umies… we's NOT 'ere. Definitely not. Go back to sleep.`,
      `Hee hee… quiet, ladz… QUIET! Dey'll 'ear ya!`,
      `Skabnatch sees you, shiny boss… but you don't see Skabnatch!`,
    ],
    feint: [
      `HAH! WRONG WALL, STOOPID!`,
      `Hee hee hee! Fooled ya! Dey're over HERE!`,
      `Never trust a gobbo's horn! NEVER!`,
    ],
    breach: [
      `Hee hee! A hole! Let da troll off 'is leash!`,
      `Ooh, a door! Didn't even 'ave to knock!`,
    ],
    sulk: [
      `RUN AW— er… TACTICAL REGROUPIN'!`,
      `Dis is fine. Dis is all part of da plan. Da SECRET plan.`,
      `Too many dead gobbos! Too many! Fall back! FALL BACK!`,
    ],
    spite: [
      `Right. Dat does it. EVERYBODY GO! EVEN DA SCARED ONES!`,
      `You fink dat's funny?! Get 'em, ladz! ALL of ya!`,
    ],
    engine: [
      `Dat ladder cost me three gobbos!`,
      `Who broke da tower?! Somebody owes me a tower!`,
    ],
    cmd: [`DA SHINY BOSS IS DOWN! Quick, quick! Up da ladders!`, `Hee! Nobody's watchin' da walls now!`],
    dodge: [
      `Da big shiny 'umie is over DERE. So we go… round 'ere.`,
      `Don't go near da shiny one. He's got a POINTY.`,
    ],
    sappers: [
      `Cave boyz! Dig where nobody's lookin'! Hee hee!`,
      `Psst… dig, dig… quietly…`,
    ],
    chatter: [
      `More ladders! Gobbos love ladders!`,
      `Wolfies! Go bite da ones round da back!`,
      `Shoot 'em in da toes, forest boyz! Da toes!`,
      `Don't tell da troll where we're going. He gets excited.`,
      `Is da moon out? Feels like a sneaky night.`,
    ],
  };
  const say = (key, opts) => {
    const arr = lines[key];
    return bark(g, arr[Math.floor(rand() * arr.length) % arr.length], opts);
  };

  /** Quietest walls first: far from the Commander, weakly held, with free slots. */
  const sneaky = (intel) => {
    const list = [...(intel || director.analyzeSides()).values()];
    const c = g.commander;
    const scoreOf = (x) => {
      const cc = sideCenter(g.castle, x.side);
      const cmdD = c.dead ? 400 : dist(c.x, c.y, cc.x, cc.y);
      return x.defPower - cmdD / 200 - (x.freeSlots > 0 ? 0.5 : 0) - (x.hasBreach ? 0.7 : 0);
    };
    return list.sort((a, b) => scoreOf(a) - scoreOf(b));
  };

  g.events.on('invaderDeath', ({ inv }) => {
    if (!GOBLINS.has(inv.type)) return;
    st.gobDeaths.push(director.elapsed);
  });
  g.events.on('engineDestroyed', () => say('engine', { mood: 'grumble' }));
  g.events.on('breach', ({ seg }) => {
    say('breach', { force: true, mood: 'glee' });
    if (st.leashCd > 0) return;
    st.leashCd = 25;
    const side = seg.side;
    director.scheduleWave({ side, type: 'ork_troll', role: 'assault', count: 1 }, 2.0);
    director.scheduleWave({ side, type: 'ork_night_goblin', role: 'assault', count: 5, gap: 0.25 }, 2.4);
    director.scheduleWave({ side, type: 'ork_wolf_rider', role: 'assault', count: 2, gap: 0.5 }, 3.0);
    emitPopup(g.fx, seg.x + seg.w * 0.5, seg.y - 18, 'TROLL UNLEASHED!', '#b8d6c4', 12, { priority: true });
  });

  const telegraphFeint = (surge) => surge.tier === 1 || surge.tier === 3 || (surge.tier === 4 && rand() < 0.5);

  return {
    surges: [
      { id: 'skab_1', name: 'Moonless Creep', at: 36, tier: 1 },
      { id: 'skab_2', name: 'Ladders Everywhere!', at: 88, tier: 2 },
      { id: 'skab_3', name: 'Troll Leash Party', at: 140, tier: 3 },
      { id: 'skab_4', name: 'Da Big Sneaky', at: 190, tier: 4 },
    ],

    meter() {
      return { label: director.elapsed < st.sulkUntil ? 'SULKING' : 'NERVE', pct: st.nerve / 100, hot: st.nerve <= 30 };
    },

    open: makeOpenBarks(g, lines.open),

    paused() {
      return director.elapsed < st.sulkUntil;
    },

    update(dt) {
      if (st.leashCd > 0) st.leashCd -= dt;
      if (st.sulkCd > 0) st.sulkCd -= dt;
      const now = director.elapsed;
      while (st.gobDeaths.length && now - st.gobDeaths[0] > 8) st.gobDeaths.shift();
      st.nerve = clamp(100 - st.gobDeaths.length * 7, 0, 100);

      if (st.nerve <= 0 && st.sulkCd <= 0 && now >= st.sulkUntil) {
        st.sulkUntil = now + 6;
        st.sulkCd = 35;
        st.spitePending = true;
        say('sulk', { force: true, mood: 'scared' });
        // goblins near the front lose their nerve too
        for (const inv of g.invaders) {
          if (!GOBLINS.has(inv.type) || inv.state === 'death' || inv.remove) continue;
          if (inv.hp < inv.maxHp * 0.8 && inv.fleeT !== undefined && inv.layer === 0) {
            inv.fleeT = 1.2;
            inv.panicCd = 4;
          }
        }
      }
      if (st.spitePending && now >= st.sulkUntil) {
        st.spitePending = false;
        st.gobDeaths.length = 0;
        if (director.elapsed < FINAL_WAVE_SECONDS) {
          const side = sneaky()[0]?.side || director.allSides[0];
          say('spite', { force: true, mood: 'rage' });
          sfx(g, 'gobShriek');
          director.scheduleWave({ side, type: 'ork_night_goblin', role: 'assault', count: 12, gap: 0.2 }, 0);
          director.scheduleWave({ side, type: 'ork_forest_goblin', role: 'archer', count: 4, gap: 0.4 }, 0.8);
          director.scheduleWave({ side, type: 'ork_shaman', role: 'archer', count: 1 }, 1.5);
          director.scheduleWave({ side, type: 'ork_wolf_rider', role: 'assault', count: 3, gap: 0.5 }, 2.0);
          director.scheduleWave({ side, type: 'ladder', count: 1 }, 0.5);
        }
      }

      const cmdDead = !!g.commander.dead;
      if (cmdDead && !st.cmdDead) {
        say('cmd', { force: true, mood: 'glee' });
        if (director.elapsed < FINAL_WAVE_SECONDS) {
          const side = sneaky()[0]?.side;
          director.scheduleWave({ side, type: 'ladder', count: 1 }, 0.4);
          director.scheduleWave({ side, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.25 }, 0.6);
        }
      }
      st.cmdDead = cmdDead;

      st.chatterT -= dt;
      if (st.chatterT <= 0) {
        st.chatterT = 24 + rand() * 14;
        const r = rand();
        say(r < 0.3 ? 'dodge' : r < 0.45 ? 'sappers' : 'chatter', { mood: 'normal' });
      }
    },

    trickle(t, intel, group) {
      if (director.elapsed < st.sulkUntil) return 0;
      const ranked = sneaky(intel);
      const sideA = ranked[0]?.side || director.allSides[0];
      const sideB = ranked[1]?.side || sideA;
      const roadA = director.pickRoad(sideA);
      const roadB = director.pickRoad(sideB);
      const table = t < 55
        ? [['ork_night_goblin', 50], ['ork_forest_goblin', 30], ['ork_cave_goblin', 15], ['ork_savage', 5]]
        : t < 125
          ? [['ork_night_goblin', 45], ['ork_forest_goblin', 24], ['ork_cave_goblin', 13], ['ork_shaman', 6], ['ork_savage', 6], ['ork_wolf_rider', 6]]
          : [['ork_night_goblin', 40], ['ork_forest_goblin', 22], ['ork_cave_goblin', 12], ['ork_shaman', 8], ['ork_savage', 6], ['ork_wolf_rider', 7], ['ork_black', 5]];
      const n = Math.max(1, Math.round(group * 1.25));
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'ork_shaman' && aliveOfType(g, 'ork_shaman') >= 3) type = 'ork_forest_goblin';
        // sappers and wolves go for the second-quietest wall: two fronts to watch
        const road = (i % 3 === 2 || type === 'ork_cave_goblin' || type === 'ork_wolf_rider') ? roadB : roadA;
        director.at(director.gap(i, 0.32), () => g.spawnInvader(type, road.id, roleFor(type)));
      }
      if (t > 22 && rand() < 0.5 * diff.siegeMul) {
        const slotSide = ranked.find((w) => w.freeSlots > 0)?.side || sideA;
        let kind = 'ladder';
        const r = rand();
        if (t > 110 && r < 0.2) kind = 'tower';
        else if (t > 140 && r > 0.95) kind = 'ram';
        director.scheduleWave({ side: slotSide, type: kind, count: 1 }, 0.8 + rand() * 1.6);
      }
      return n;
    },

    resolveSurge(surge, intel) {
      const ranked = sneaky(intel);
      const s0 = ranked[0]?.side || director.allSides[0];
      const s1 = ranked[1]?.side || s0;
      const s2 = ranked[2]?.side || s1;
      const s3 = ranked[3]?.side || s2;
      const waves = [];
      if (surge.tier === 1) {
        for (const sd of [s0, s1]) {
          waves.push({ side: sd, type: 'ladder', count: 1 });
          waves.push({ side: sd, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.22 });
          waves.push({ side: sd, type: 'ork_forest_goblin', role: 'archer', count: 3, gap: 0.4 });
        }
        waves.push({ side: s0, type: 'ork_cave_goblin', role: 'assault', count: 4, gap: 0.3 });
      } else if (surge.tier === 2) {
        for (const sd of [s0, s1, s2, s3]) {
          waves.push({ side: sd, type: 'ladder', count: 1 });
          waves.push({ side: sd, type: 'ork_night_goblin', role: 'assault', count: 5, gap: 0.22 });
        }
        waves.push({ side: s0, type: 'ladder', count: 1 });
        waves.push({ side: s0, type: 'ork_shaman', role: 'archer', count: 1 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 1 });
        waves.push({ side: s1, type: 'ork_forest_goblin', role: 'archer', count: 4, gap: 0.4 });
        waves.push({ side: s2, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.45 });
      } else if (surge.tier === 3) {
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.6 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s0, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.22 });
        waves.push({ side: s0, type: 'ork_cave_goblin', role: 'assault', count: 5, gap: 0.3 });
        waves.push({ side: s0, type: 'ork_savage', role: 'assault', count: 3, gap: 0.5 });
        waves.push({ side: s1, type: 'ladder', count: 2, gap: 2.5 });
        waves.push({ side: s1, type: 'ork_forest_goblin', role: 'archer', count: 4, gap: 0.4 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 1 });
      } else {
        for (const sd of [s0, s1, s2, s3]) {
          waves.push({ side: sd, type: 'ladder', count: 1 });
          waves.push({ side: sd, type: 'ork_night_goblin', role: 'assault', count: 7, gap: 0.2 });
          waves.push({ side: sd, type: 'ork_forest_goblin', role: 'archer', count: 2, gap: 0.4 });
        }
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.4 });
        waves.push({ side: s1, type: 'ork_troll', role: 'assault', count: 1 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s1, type: 'tower', count: 1 });
        waves.push({ side: s0, type: 'ork_shaman', role: 'archer', count: 2, gap: 0.8 });
        waves.push({ side: s2, type: 'ork_savage', role: 'assault', count: 4, gap: 0.4 });
        waves.push({ side: s3, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.45 });
        waves.push({ side: s1, type: 'ork_cave_goblin', role: 'assault', count: 5, gap: 0.3 });
      }
      const real = [...new Set(waves.map((w) => w.side))];
      surge.realSides = real;
      surge.waves = waves;
      if (telegraphFeint(surge)) {
        const others = director.allSides.filter((s) => !real.includes(s));
        const decoy = others.length ? others : [ranked[ranked.length - 1]?.side || real[0]];
        surge.feint = true;
        surge.sides = decoy;
      } else {
        surge.sides = real;
      }
    },

    beforeLaunch(surge) {
      if (surge.feint) {
        surge.sides = surge.realSides;
        const names = surge.realSides.map((s) => SIDE_NAMES[s] || s).join(' & ');
        g.surgeWarn = { name: `FEINT! Real attack: ${names}`, sides: surge.realSides, t: 3.0 };
        say('feint', { force: true, mood: 'glee' });
        toast(g, 'IT WAS A FEINT!', `The horns lied — goblins strike the ${names} wall${surge.realSides.length > 1 ? 's' : ''}`, '#c8e86a');
      } else {
        bark(g, `${surge.name.toUpperCase()} Hee hee hee!`, { force: true, mood: 'glee' });
      }
      sfx(g, 'gobShriek');
    },

    rollTowerSquad() {
      const q = ['ork_night_goblin', 'ork_night_goblin', 'ork_night_goblin', 'ork_night_goblin', 'ork_night_goblin'];
      const rank = g.diff.rank ?? 2;
      const savages = rank >= 3 ? 2 : rank >= 2 ? 1 : 0;
      for (let i = 0; i < savages; i++) q.push('ork_savage');
      return q;
    },
  };
}

// ================================================================== GRUBNAK
function grubnakPersona(director, g, rand) {
  const diff = g.diff;
  const st = {
    dig: 0,
    digBySeg: {},
    site: null,        // segment id of the current dig site
    caveIn: null,      // { segId, t } while a cave-in is rumbling
    caveInCd: 0,
    caveIns: 0,
    tunnels: [],       // { x, y, t, puffT, spawn: [[type, n], ...], segId }
    chatterT: 30,
  };

  const lines = {
    open: [
      `Can ya 'ear it, 'umies? Tap… tap… tap… Dat's US. Under ya.`,
      `Grubnak don't climb walls. Grubnak goes UNDER 'em!`,
      `Picks out, ladz! Dis castle's built on nice soft dirt!`,
    ],
    site: [
      `Dat bit o' wall! Dig DERE! It's all crumbly!`,
      `New dig site, ladz! Follow da cracks!`,
    ],
    tunnel: [
      `SURPRISE! Mind yer feet!`,
      `Pop up, ladz! POP UP!`,
      `Out da 'ole! Out da 'ole!`,
    ],
    rumble: [
      `Feel dat? Dat's da ground givin' up! Hee hee!`,
      `Stand back from da wall, ladz… it's comin' DOWN!`,
    ],
    caveIn: [
      `CAVE-IN! HAR! Who needs a ram?!`,
      `DOWN SHE GOES! Every rock, every 'umie!`,
    ],
    fizzle: [
      `Oi! Who killed me diggers?! Da shaft's all floppy now…`,
      `No diggers, no cave-in. Grrr. DIG ANUVVER ONE!`,
    ],
    breach: [`See? Rocks is just dirt wot got ideas!`, `In da 'ole! Mind da loose bits!`],
    engine: [`Dat ram was for knockin' on da door POLITE-like!`, `Who cares, we got TUNNELS!`],
    chatter: [
      `Dig, dig, DIG! Diggy diggy DIG!`,
      `If ya find a gem, it's MINE.`,
      `Mind da candle, Snotlik! Last time ya set da tunnel on fire!`,
      `Boyz! Stand round da diggers an' look scary!`,
    ],
  };
  const say = (key, opts) => {
    const arr = lines[key];
    return bark(g, arr[Math.floor(rand() * arr.length) % arr.length], opts);
  };

  const segOf = (id) => g.castle.segments.find((s) => s.id === id) || null;
  const sapperDigNear = (seg) => g.invaders.some((inv) => alive(inv) && inv.type === 'ork_cave_goblin' && inv.segId === seg.id
    && dist(inv.x, inv.y, seg.x + seg.w * 0.5, seg.y + seg.h * 0.5) < Math.max(seg.w, seg.h) * 0.5 + 90);

  /** The dig site: the most damaged intact wall on the weakest-held side (it sticks until breached). */
  function pickSite(intel) {
    const cur = st.site && segOf(st.site);
    if (cur && !g.breached.has(cur.id)) return cur;
    const ranked = director.rankedSides('weakest', intel || director.analyzeSides());
    for (const r of ranked) {
      const seg = sideSegments(g, r.side).find((s) => !g.breached.has(s.id));
      if (seg) {
        if (st.site && st.site !== seg.id) say('site', { mood: 'glee' });
        st.site = seg.id;
        return seg;
      }
    }
    return null;
  }

  /** A ground point `out` px outside a wall segment, on open battlefield. */
  function tunnelExit(seg) {
    const dv = dirVec(seg.approachDir);
    const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
    for (const out of [92, 76, 62, 48]) {
      for (const lat of [0, -0.25, 0.25]) {
        const x = horiz ? seg.x + seg.w * (0.5 + lat) : (seg.approachDir === 'right' ? seg.x : seg.x + seg.w) - dv.x * out;
        const y = horiz ? (seg.approachDir === 'down' ? seg.y : seg.y + seg.h) - dv.y * out : seg.y + seg.h * (0.5 + lat);
        if (isOnBattlefield(x, y, 24) && !invaderSolidAt(g, x, y) && !inCourtyard(g, x, y)) return { x, y };
      }
    }
    return null;
  }

  /** Telegraphs a tunnel for `delay` s (dust + popup), then units climb out of it. */
  function digTunnel(seg, spawn, delay = 3.2) {
    const p = seg && tunnelExit(seg);
    if (!p) {
      // no room to surface: walk in by road instead
      for (const [type, n] of spawn) director.scheduleWave({ side: seg ? seg.side : director.allSides[0], type, role: roleFor(type), count: n, gap: 0.3 });
      return;
    }
    st.tunnels.push({ x: p.x, y: p.y, t: delay, puffT: 0, spawn, segId: seg.id });
    emitPopup(g.fx, p.x, p.y - 20, 'TUNNEL!', '#d8c08a', 11, { priority: true });
    emitRing(g.fx, p.x, p.y, { r0: 4, r1: 30, life: 0.8, color: 'rgba(150, 120, 80, 0.9)', width: 3 });
  }

  function surface(tn) {
    say('tunnel', { mood: 'glee' });
    sfx(g, 'gobShriek');
    emitBurst(g.fx, tn.x, tn.y, { count: 18, kind: 'dust', color: '#8a7350', speed: 90, life: 0.9, size: 4.5, gravity: 40 });
    emitBurst(g.fx, tn.x, tn.y, { count: 10, kind: 'debris', color: '#6b5a40', speed: 110, life: 0.6, size: 2.2, gravity: 200 });
    const road = director.pickRoad(segOf(tn.segId)?.side);
    let k = 0;
    for (const [type, n] of tn.spawn) {
      for (let i = 0; i < n; i++, k++) {
        director.at(k * 0.28, () => {
          const inv = g.spawnInvader(type, road.id, roleFor(type));
          if (!inv) return;
          const a = k * 2.4;
          let x = tn.x + Math.cos(a) * (4 + (k % 4) * 4);
          let y = tn.y + Math.sin(a) * (3 + (k % 4) * 3);
          if (invaderSolidAt(g, x, y)) { x = tn.x; y = tn.y; }
          inv.x = x; inv.y = y;
          inv.entered = true;
          inv.segId = tn.segId;
          inv.tunnelled = true;
        });
      }
    }
  }

  function startCaveIn(seg) {
    st.caveIn = { segId: seg.id, t: 6, puffT: 0 };
    st.dig = 0;
    const name = SIDE_NAMES[seg.side] || seg.side;
    g.surgeWarn = { name: `CAVE-IN! ${seg.name} — kill the sappers!`, sides: [seg.side], t: 6 };
    toast(g, 'THE GROUND RUMBLES!', `Kill every Cave Goblin at the ${name} wall within 6s or it caves in`, '#d8c08a');
    say('rumble', { force: true, mood: 'glee' });
  }

  function finishCaveIn() {
    const seg = segOf(st.caveIn.segId);
    st.caveIn = null;
    st.caveInCd = 28;
    if (!seg || g.breached.has(seg.id)) return;
    const cx = seg.x + seg.w * 0.5;
    const cy = seg.y + seg.h * 0.5;
    if (!sapperDigNear(seg)) {
      emitPopup(g.fx, cx, cy - 24, 'TUNNEL COLLAPSED — SAFE!', '#b8e0a0', 12, { priority: true });
      toast(g, 'CAVE-IN STOPPED', 'No sappers left to finish the shaft', '#b8e0a0');
      say('fizzle', { force: true, mood: 'grumble' });
      return;
    }
    st.caveIns++;
    damageSegment(g, seg.id, seg.maxHp * 0.42);
    // the rampart above shakes: defenders standing on it take a knock
    for (const d of g.defenders) {
      if (!alive(d) || d.layer !== 1) continue;
      if (dist(d.x, d.y, cx, cy) <= Math.max(seg.w, seg.h) * 0.5 + 20) applyDamage(g, { ref: d, kind: 'unit' }, 22, 'ork_cave_goblin');
    }
    emitBurst(g.fx, cx, cy, { count: 22, kind: 'dust', color: '#9a8662', speed: 120, life: 1.1, size: 6, gravity: 20 });
    emitBurst(g.fx, cx, cy, { count: 16, kind: 'debris', color: '#857e6c', speed: 140, life: 0.8, size: 3, gravity: 220 });
    emitPopup(g.fx, cx, cy - 30, 'CAVE-IN!', '#ff9a7a', 14, { priority: true });
    sfx(g, 'ramImpact', true);
    g.hitstop = Math.max(g.hitstop, 0.05);
    say('caveIn', { force: true, mood: 'glee' });
  }

  g.events.on('sapperDig', ({ seg, amount }) => {
    st.digBySeg[seg.id] = (st.digBySeg[seg.id] || 0) + amount;
    if (!st.caveIn) st.dig = clamp(st.dig + amount * 0.11, 0, 100);
  });
  g.events.on('invaderDeath', ({ inv }) => {
    if (inv.type === 'ork_cave_goblin' && !st.caveIn) st.dig = clamp(st.dig - 3.5, 0, 100);
  });
  g.events.on('breach', ({ seg }) => {
    say('breach', { force: true, mood: 'glee' });
    if (seg.id === st.site) st.site = null;
  });
  g.events.on('engineDestroyed', () => say('engine', { mood: 'grumble' }));

  const SAPPER_TABLE = (t) => (t < 55
    ? [['ork_cave_goblin', 35], ['ork_night_goblin', 38], ['ork_boyz', 15], ['ork_forest_goblin', 12]]
    : t < 125
      ? [['ork_cave_goblin', 45], ['ork_night_goblin', 20], ['ork_boyz', 22], ['ork_forest_goblin', 8], ['ork_shaman', 5]]
      : [['ork_cave_goblin', 40], ['ork_night_goblin', 15], ['ork_boyz', 25], ['ork_forest_goblin', 8], ['ork_shaman', 5], ['ork_black', 7]]);

  return {
    surges: [
      { id: 'grub_1', name: 'Da First Dig', at: 36, tier: 1 },
      { id: 'grub_2', name: 'Rockbiter Rush', at: 88, tier: 2 },
      { id: 'grub_3', name: 'Under Da Gate', at: 140, tier: 3 },
      { id: 'grub_4', name: 'Da Big Collapse', at: 190, tier: 4 },
    ],

    meter() {
      if (st.caveIn) return { label: 'CAVE-IN', pct: 1, hot: true };
      return { label: 'DIG', pct: st.dig / 100, hot: st.dig >= 75 };
    },

    open: makeOpenBarks(g, lines.open),

    update(dt) {
      if (st.caveInCd > 0) st.caveInCd -= dt;
      for (let i = st.tunnels.length - 1; i >= 0; i--) {
        const tn = st.tunnels[i];
        tn.t -= dt;
        tn.puffT -= dt;
        if (tn.puffT <= 0) {
          tn.puffT = 0.45;
          emitBurst(g.fx, tn.x + (rand() - 0.5) * 10, tn.y, { count: 3, kind: 'dust', color: '#8a7350', speed: 30, life: 0.7, size: 4, gravity: -10 });
        }
        if (tn.t <= 0) {
          st.tunnels.splice(i, 1);
          surface(tn);
        }
      }
      if (st.caveIn) {
        st.caveIn.t -= dt;
        st.caveIn.puffT -= dt;
        const seg = segOf(st.caveIn.segId);
        if (seg && st.caveIn.puffT <= 0) {
          st.caveIn.puffT = 0.35;
          emitBurst(g.fx, seg.x + rand() * seg.w, seg.y + rand() * seg.h, { count: 2, kind: 'dust', color: '#9a8662', speed: 35, life: 0.6, size: 3.5, gravity: 30 });
        }
        if (st.caveIn.t <= 0) finishCaveIn();
      } else if (st.dig >= 100 && st.caveInCd <= 0) {
        // cave in where the sappers dug deepest
        let best = null;
        let bestD = -1;
        for (const seg of g.castle.segments) {
          if (seg.inner || g.breached.has(seg.id)) continue;
          const d = (st.digBySeg[seg.id] || 0) * (sapperDigNear(seg) ? 1 : 0.2);
          if (d > bestD) { bestD = d; best = seg; }
        }
        if (best) startCaveIn(best);
      }
      st.chatterT -= dt;
      if (st.chatterT <= 0) {
        st.chatterT = 26 + rand() * 14;
        say('chatter', { mood: 'normal' });
      }
    },

    trickle(t, intel, group) {
      const site = pickSite(intel);
      const siteSide = site ? site.side : director.allSides[0];
      const ranked = director.rankedSides('weakest', intel);
      const other = ranked.find((x) => x.side !== siteSide)?.side || siteSide;
      const table = SAPPER_TABLE(t);
      const n = Math.max(1, Math.round(group * 1.0));
      const roadSite = director.pickRoad(siteSide);
      const roadOther = director.pickRoad(other);
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'ork_shaman' && aliveOfType(g, 'ork_shaman') >= 3) type = 'ork_boyz';
        // sappers (and half the Boyz, as guards) go to the dig site; the rest keep the other wall busy
        const toSite = type === 'ork_cave_goblin' || rand() < (type === 'ork_boyz' ? 0.5 : 0.3);
        const road = toSite ? roadSite : roadOther;
        director.at(director.gap(i, 0.34), () => {
          const inv = g.spawnInvader(type, road.id, roleFor(type));
          if (inv && toSite && site && !g.breached.has(site.id)) inv.segId = site.id;
        });
      }
      // now and then a small tunnel pops up at the dig site
      if (t > 46 && site && rand() < 0.2 * diff.siegeMul && st.tunnels.length < 2) {
        digTunnel(site, [['ork_cave_goblin', 3 + Math.floor(rand() * 2)]]);
      }
      if (t > 60 && rand() < 0.22 * diff.siegeMul) {
        director.scheduleWave({ side: rand() < 0.65 ? siteSide : other, type: rand() < 0.7 ? 'ram' : 'ladder', count: 1 }, 1.2 + rand() * 1.5);
      }
      return n;
    },

    resolveSurge(surge, intel) {
      const site = pickSite(intel);
      const s0 = site ? site.side : director.allSides[0];
      const ranked = director.rankedSides('weakest', intel).filter((x) => x.side !== s0);
      const s1 = ranked[0]?.side || s0;
      const s2 = ranked[1]?.side || s1;
      const gate = g.castle.segments.find((s) => !s.inner && s.kind === 'gate' && !g.breached.has(s.id));
      const waves = [];
      const tunnels = [];
      const firstSeg = (side) => sideSegments(g, side).find((s) => !g.breached.has(s.id)) || sideSegments(g, side)[0];
      if (surge.tier === 1) {
        tunnels.push({ seg: site, spawn: [['ork_cave_goblin', 4]] });
        tunnels.push({ seg: firstSeg(s1), spawn: [['ork_cave_goblin', 3]] });
        waves.push({ side: s0, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.25 });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 3, gap: 0.5 });
      } else if (surge.tier === 2) {
        tunnels.push({ seg: site, spawn: [['ork_cave_goblin', 7], ['ork_boyz', 2]] });
        waves.push({ side: s0, type: 'ram', count: 1 });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 4, gap: 0.5 });
        waves.push({ side: s1, type: 'ladder', count: 2, gap: 2.5 });
        waves.push({ side: s1, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.25 });
        waves.push({ side: s1, type: 'ork_forest_goblin', role: 'archer', count: 3, gap: 0.4 });
      } else if (surge.tier === 3) {
        const target = gate || site;
        tunnels.push({ seg: target, spawn: [['ork_cave_goblin', 7], ['ork_troll', 1]] });
        tunnels.push({ seg: firstSeg(s1), spawn: [['ork_cave_goblin', 5]] });
        waves.push({ side: target ? target.side : s0, type: 'ram', count: 1 });
        waves.push({ side: target ? target.side : s0, type: 'ork_boyz', role: 'assault', count: 6, gap: 0.45 });
        waves.push({ side: target ? target.side : s0, type: 'ork_shaman', role: 'archer', count: 1 });
      } else {
        tunnels.push({ seg: site, spawn: [['ork_cave_goblin', 6], ['ork_troll', 1]] });
        tunnels.push({ seg: firstSeg(s1), spawn: [['ork_cave_goblin', 6]] });
        tunnels.push({ seg: firstSeg(s2), spawn: [['ork_cave_goblin', 5], ['ork_boyz', 2]] });
        waves.push({ side: s0, type: 'ork_boyz', role: 'assault', count: 7, gap: 0.45 });
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 3, gap: 0.6 });
        waves.push({ side: s0, type: 'ram', count: 1 });
        waves.push({ side: s1, type: 'ork_troll', role: 'assault', count: 1 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 2, gap: 0.8 });
        waves.push({ side: s2, type: 'ladder', count: 1 });
        waves.push({ side: s2, type: 'ork_night_goblin', role: 'assault', count: 6, gap: 0.25 });
      }
      surge.tunnels = tunnels.filter((x) => x.seg);
      surge.waves = waves;
      surge.sides = [...new Set([...waves.map((w) => w.side), ...surge.tunnels.map((x) => x.seg.side)])];
    },

    beforeLaunch(surge) {
      for (const tn of surge.tunnels || []) digTunnel(tn.seg, tn.spawn, 2.6);
      if (surge.tier === 4) {
        st.dig = 100;
        st.caveInCd = 0;
      }
      bark(g, `${surge.name.toUpperCase()}! WATCH YER FEET, 'UMIES!`, { force: true, mood: 'glee' });
      sfx(g, 'orkRoar', false);
    },

    rollTowerSquad() {
      return ['ork_boyz', 'ork_boyz', 'ork_cave_goblin', 'ork_cave_goblin', 'ork_cave_goblin'];
    },
  };
}

// ================================================================== ULKA
function ulkaPersona(director, g, rand) {
  const diff = g.diff;
  const st = {
    hunt: 0,
    huntCd: 0,
    howlT: 34,
    packSide: null,
    hunts: 0,
    cmdDead: false,
    chatterT: 28,
  };

  const lines = {
    open: [
      `Boyz, hold 'em in front. Wolves… go find da soft bits.`,
      `Da pack is 'ungry, 'umies. Run if ya like. Dey LOVE dat.`,
      `AWOOOO! Ulka's 'ere! Hide yer sheep!`,
    ],
    howl: [
      `AWOOO! Da pack smells somefin' — ${'{side}'} WALL!`,
      `Turn, pack! Turn! Dey left da ${'{side}'} side all lonely!`,
      `Round da back, wolfies! ${'{side}'} WALL!`,
    ],
    blood: [
      `I SMELL BLOOD! Da pack goes in!`,
      `A 'OLE! Wolfies, IN DA 'OLE!`,
    ],
    moon: [
      `BLOOD MOON! RUN 'EM DOWN! EVERY LAST ONE!`,
      `Da 'unt is ON! No stoppin' now, wolfies!`,
    ],
    fed: [`Good wolfie. Good. Now get anuvver one.`, `Crunchy! Da pack likes da crunchy ones.`],
    wolfDead: [`Oi! Dat was me fav'rit!`, `Dey'll pay for dat one. In bites.`],
    cmd: [`Da shiny one's down! Wolves, go sniff 'is boots!`],
    chatter: [
      `Shields together, Boyz! Let dem waste arrows!`,
      `Wolfies don't climb. Wolfies WAIT. For a door.`,
      `Keep 'em lookin' at da Boyz…`,
      `Who's a good wolfie? Not dat one. Dat one bit me.`,
    ],
  };
  const say = (key, opts, side) => {
    const arr = lines[key];
    let text = arr[Math.floor(rand() * arr.length) % arr.length];
    if (side) text = text.replace('{side}', SIDE_NAMES[side] || side);
    return bark(g, text, opts);
  };

  function preySides(intel) {
    const list = [...(intel || director.analyzeSides()).values()];
    const scoreOf = (x) => x.defPower * 1.0 + x.minWallPct * 1.6 - (x.hasBreach ? 5 : 0);
    list.sort((a, b) => scoreOf(a) - scoreOf(b));
    return list.map((x) => x.side);
  }
  /** Where the pack goes: any breach first, else the least-defended, most-damaged wall. */
  function preySide(intel) {
    return preySides(intel)[0] || director.allSides[0];
  }
  function sideHasBreach(side) {
    return sideSegments(g, side).some((s) => g.breached.has(s.id) || g.segmentHp[s.id] <= 0);
  }
  function countWolvesOnSide(side) {
    const ids = new Set(sideSegments(g, side).map((s) => s.id));
    let n = 0;
    for (const inv of g.invaders) {
      if (inv.type === 'ork_wolf_rider' && alive(inv) && inv.layer === 0 && !inv.inCourt && ids.has(inv.segId)) n++;
    }
    return n;
  }
  /** Where the Boyz go: the wall you hold hardest (the anvil pins your best troops). */
  function anvilSide(intel) {
    const list = [...(intel || director.analyzeSides()).values()];
    list.sort((a, b) => (b.defPower + (b.hasGate ? 0.6 : 0)) - (a.defPower + (a.hasGate ? 0.6 : 0)));
    return list[0]?.side || director.allSides[0];
  }

  /** Every wolf outside the walls turns towards `side` (capped per intact side so packs split). */
  function turnPack(side, label) {
    const seg = sideSegments(g, side)[0];
    if (!seg) return 0;
    const breached = sideHasBreach(side);
    const sides = preySides();
    const altSide = sides.find((s) => s !== side) || side;
    const altSeg = sideSegments(g, altSide)[0] || seg;
    let onMain = countWolvesOnSide(side);
    let n = 0;
    for (const inv of g.invaders) {
      if (inv.type !== 'ork_wolf_rider' || !canReroute(inv) || inv.segId === seg.id) continue;
      if (!breached && onMain >= 8) {
        if (altSeg.id !== seg.id && inv.segId !== altSeg.id) {
          inv.segId = altSeg.id;
          inv.chaseCd = 0;
          n++;
        }
        continue;
      }
      inv.segId = seg.id;
      inv.chaseCd = 0;
      onMain++;
      n++;
    }
    st.packSide = side;
    return n;
  }

  function bloodMoon(forced) {
    st.hunt = 0;
    st.huntCd = 22;
    st.hunts++;
    const side = preySide();
    for (const inv of g.invaders) {
      if (inv.type !== 'ork_wolf_rider' || !alive(inv)) continue;
      frenzy(inv, 8, 1.3, 1.3);
    }
    turnPack(side, 'AWOOOO!');
    if (director.elapsed < FINAL_WAVE_SECONDS) {
      director.scheduleWave({ side, type: 'ork_wolf_rider', role: 'assault', count: 4 + st.hunts, gap: 0.4 }, 0.5);
    }
    g.surgeWarn = { name: `BLOOD MOON HUNT: ${SIDE_NAMES[side] || side} wall`, sides: [side], t: 3 };
    toast(g, 'BLOOD MOON HUNT!', `Every wolf FRENZIES and the pack runs for the ${SIDE_NAMES[side] || side} wall${forced ? ' — the final hunt' : ''}`, '#e8553a');
    say('moon', { force: true, mood: 'rage' });
    sfx(g, 'orkRoar', true);
  }

  g.events.on('defenderDeath', ({ sourceType }) => {
    if (sourceType === 'ork_wolf_rider') {
      st.hunt = clamp(st.hunt + 11, 0, 100);
      if (rand() < 0.4) say('fed', { mood: 'glee' });
    }
  });
  g.events.on('invaderDeath', ({ inv }) => {
    if (inv.type === 'ork_wolf_rider') {
      st.hunt = clamp(st.hunt + 2.5, 0, 100); // grief makes the pack hungrier
      if (rand() < 0.12) say('wolfDead', { mood: 'grumble' });
    }
  });
  g.events.on('breach', ({ seg }) => {
    // SMELL BLOOD: the pack drops everything and runs for the hole
    const n = turnPack(seg.side, 'BLOOD!');
    say('blood', { force: true, mood: 'glee' });
    if (director.elapsed < FINAL_WAVE_SECONDS) {
      director.scheduleWave({ side: seg.side, type: 'ork_wolf_rider', role: 'assault', count: n < 3 ? 3 : 2, gap: 0.45 }, 1.5);
    }
  });

  return {
    surges: [
      { id: 'ulka_1', name: 'First Blood', at: 36, tier: 1 },
      { id: 'ulka_2', name: 'Da Shieldwall', at: 88, tier: 2 },
      { id: 'ulka_3', name: 'Wolf Moon', at: 140, tier: 3 },
      { id: 'ulka_4', name: 'Da Last Hunt', at: 190, tier: 4 },
    ],

    meter() {
      return { label: 'HUNT', pct: st.hunt / 100, hot: st.hunt >= 80 };
    },

    open: makeOpenBarks(g, lines.open),

    update(dt) {
      if (st.huntCd > 0) st.huntCd -= dt;
      st.hunt = clamp(st.hunt + dt * 0.45, 0, 100);
      if (st.hunt >= 100 && st.huntCd <= 0) bloodMoon(false);

      // HOWL: the pack picks a new prey wall every ~18s
      st.howlT -= dt;
      if (st.howlT <= 0) {
        st.howlT = 16 + rand() * 6;
        const side = preySide();
        if (side !== st.packSide) {
          const n = turnPack(side, 'AWOOO!');
          if (n > 0) {
            g.surgeWarn = { name: `THE PACK TURNS: ${SIDE_NAMES[side] || side} wall`, sides: [side], t: 2.5 };
            say('howl', { force: true, mood: 'glee' }, side);
            sfx(g, 'gobShriek');
          }
        }
      }

      const cmdDead = !!g.commander.dead;
      if (cmdDead && !st.cmdDead) say('cmd', { force: true, mood: 'glee' });
      st.cmdDead = cmdDead;

      st.chatterT -= dt;
      if (st.chatterT <= 0) {
        st.chatterT = 26 + rand() * 14;
        say('chatter', { mood: 'normal' });
      }
    },

    trickle(t, intel, group) {
      const anvil = anvilSide(intel);
      const preys = preySides(intel);
      const prey = st.packSide || preys[0] || anvil;
      const altPrey = preys.find((s) => s !== prey && s !== anvil) || preys.find((s) => s !== prey) || anvil;
      const roadA = director.pickRoad(anvil);
      const roadP = director.pickRoad(prey);
      const roadP2 = director.pickRoad(altPrey);
      const table = t < 50
        ? [['ork_boyz', 45], ['ork_wolf_rider', 28], ['ork_night_goblin', 20], ['ork_forest_goblin', 7]]
        : t < 120
          ? [['ork_boyz', 40], ['ork_wolf_rider', 28], ['ork_night_goblin', 12], ['ork_forest_goblin', 8], ['ork_shaman', 6], ['ork_savage', 6]]
          : [['ork_boyz', 36], ['ork_wolf_rider', 28], ['ork_black', 10], ['ork_forest_goblin', 8], ['ork_shaman', 6], ['ork_troll', 5], ['ork_savage', 7]];
      const n = Math.max(1, Math.round(group * 0.8));
      let wolvesPlanned = countWolvesOnSide(prey);
      const preyOpen = sideHasBreach(prey);
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'ork_troll' && aliveOfType(g, 'ork_troll') >= 2) type = 'ork_boyz';
        if (type === 'ork_shaman' && aliveOfType(g, 'ork_shaman') >= 3) type = 'ork_boyz';
        let road = roadA;
        if (type === 'ork_wolf_rider') {
          if (!preyOpen && wolvesPlanned >= 8) {
            if (rand() < 0.35) {
              type = 'ork_cave_goblin';
              road = roadP;
            } else {
              road = roadP2;
            }
          } else {
            road = roadP;
            wolvesPlanned++;
          }
        }
        director.at(director.gap(i, 0.4), () => g.spawnInvader(type, road.id, roleFor(type)));
      }
      if (t > 40 && rand() < 0.28 * diff.siegeMul) {
        const r = rand();
        const helpPrey = !preyOpen && countWolvesOnSide(prey) >= 4 && rand() < 0.4;
        const kind = helpPrey ? 'ram' : (t > 105 && r < 0.3 ? 'tower' : r > 0.85 ? 'ladder' : 'ram');
        director.scheduleWave({ side: helpPrey ? prey : anvil, type: kind, count: 1 }, 1.2 + rand() * 1.5);
      }
      return n;
    },

    resolveSurge(surge, intel) {
      const anvil = anvilSide(intel);
      const list = [...intel.values()].map((x) => x.side).filter((s) => s !== anvil);
      const preys = preySides(intel);
      const p0 = preys.find((s) => s !== anvil) || list[0] || anvil;
      const p1 = preys.find((s) => s !== anvil && s !== p0) || list.find((s) => s !== p0) || p0;
      const waves = [];
      if (surge.tier === 1) {
        waves.push({ side: anvil, type: 'ork_boyz', role: 'assault', count: 8, gap: 0.45 });
        waves.push({ side: anvil, type: 'ram', count: 1 });
        waves.push({ side: p0, type: 'ork_wolf_rider', role: 'assault', count: 6, gap: 0.4 });
        waves.push({ side: p0, type: 'ork_cave_goblin', role: 'assault', count: 4, gap: 0.35 });
      } else if (surge.tier === 2) {
        waves.push({ side: anvil, type: 'ork_boyz', role: 'assault', count: 9, gap: 0.45 });
        waves.push({ side: anvil, type: 'tower', count: 1 });
        waves.push({ side: anvil, type: 'ork_shaman', role: 'archer', count: 1 });
        waves.push({ side: p0, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.4 });
        waves.push({ side: p0, type: 'ork_cave_goblin', role: 'assault', count: 4, gap: 0.35 });
        waves.push({ side: p1, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.4 });
        waves.push({ side: p1, type: 'ladder', count: 1 });
        waves.push({ side: p1, type: 'ork_night_goblin', role: 'assault', count: 4, gap: 0.25 });
      } else if (surge.tier === 3) {
        waves.push({ side: anvil, type: 'ork_boyz', role: 'assault', count: 6, gap: 0.45 });
        waves.push({ side: anvil, type: 'ork_black', role: 'assault', count: 3, gap: 0.6 });
        waves.push({ side: anvil, type: 'ork_troll', role: 'assault', count: 1 });
        waves.push({ side: anvil, type: 'ram', count: 1, trollPush: true });
        waves.push({ side: p0, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.4 });
        waves.push({ side: p0, type: 'ork_cave_goblin', role: 'assault', count: 4, gap: 0.35 });
        waves.push({ side: p0, type: 'ram', count: 1 });
        waves.push({ side: p1, type: 'ork_wolf_rider', role: 'assault', count: 4, gap: 0.4 });
      } else {
        waves.push({ side: anvil, type: 'ork_boyz', role: 'assault', count: 10, gap: 0.4 });
        waves.push({ side: anvil, type: 'ork_black', role: 'assault', count: 4, gap: 0.6 });
        waves.push({ side: anvil, type: 'ork_troll', role: 'assault', count: 2, gap: 1.5 });
        waves.push({ side: anvil, type: 'tower', count: 1 });
        waves.push({ side: anvil, type: 'ram', count: 1 });
        waves.push({ side: anvil, type: 'ork_shaman', role: 'archer', count: 2, gap: 0.8 });
        waves.push({ side: p0, type: 'ork_wolf_rider', role: 'assault', count: 5, gap: 0.35 });
        waves.push({ side: p0, type: 'ork_cave_goblin', role: 'assault', count: 4, gap: 0.35 });
        waves.push({ side: p0, type: 'ram', count: 1 });
        waves.push({ side: p1, type: 'ork_wolf_rider', role: 'assault', count: 5, gap: 0.35 });
      }
      surge.sides = [...new Set(waves.map((w) => w.side))];
      surge.waves = waves;
    },

    beforeLaunch(surge) {
      if (surge.tier === 3 || surge.tier === 4) {
        st.hunt = 100;
        st.huntCd = 0;
        director.at(4, () => bloodMoon(surge.tier === 4));
      }
      bark(g, `${surge.name.toUpperCase()}! AWOOOOO!`, { force: true, mood: 'rage' });
      sfx(g, 'orkRoar', false);
    },

    rollTowerSquad() {
      const q = ['ork_boyz', 'ork_boyz', 'ork_boyz', 'ork_boyz'];
      if ((g.diff.rank ?? 2) >= 3) q[0] = 'ork_black';
      return q;
    },
  };
}

export const ORK_PERSONAS = {
  gorgrak: gorgrakPersona,
  skabnatch: skabnatchPersona,
  grubnak: grubnakPersona,
  ulka: ulkaPersona,
};
