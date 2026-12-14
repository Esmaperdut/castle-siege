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

import { bark, toast, sfx } from './sim/state.js';
import { FINAL_WAVE_SECONDS } from './config.js';
import { clamp, dist } from './utils.js';
import { emitPopup, emitRing } from './particles.js';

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
const GOBLINS = new Set(['ork_night_goblin', 'ork_forest_goblin']);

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
    const gate = g.castle.segments.find((s) => s.kind === 'gate' && !g.breached.has(s.id));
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
      director.scheduleWave({ side, type: 'ork_savage', role: 'assault', count: 5 + st.bellows, gap: 0.35 }, 0.6);
      director.scheduleWave({ side, type: 'ork_black', role: 'assault', count: 2, gap: 0.7 }, 1.4);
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
        ? [['ork_night_goblin', 40], ['ork_savage', 50], ['ork_black', 10]]
        : t < 120
          ? [['ork_night_goblin', 25], ['ork_savage', 40], ['ork_black', 25], ['ork_shaman', 10]]
          : [['ork_night_goblin', 15], ['ork_savage', 35], ['ork_black', 30], ['ork_shaman', 10], ['ork_troll', 10]];
      const n = Math.max(1, Math.round(group * 0.6));
      let delay = 0;
      let spawned = 0;
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'ork_troll' && aliveOfType(g, 'ork_troll') >= 3) type = 'ork_black';
        if (type === 'ork_shaman' && aliveOfType(g, 'ork_shaman') >= 4) type = 'ork_savage';
        const copies = type === 'ork_night_goblin' ? 2 : 1; // goblins come in pairs, at least
        for (let c = 0; c < copies; c++) {
          director.at(delay, () => g.spawnInvader(type, road.id, roleFor(type)));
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
        waves.push({ side: s0, type: 'ork_savage', role: 'assault', count: 8, gap: 0.35 });
        waves.push({ side: s0, type: 'ork_night_goblin', role: 'assault', count: 8, gap: 0.25 });
        waves.push({ side: s0, type: 'ram', count: 1 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 3, gap: 0.45 });
      } else if (surge.tier === 2) {
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 2.0 });
        waves.push({ side: s0, type: 'ram', count: 1, trollPush: true });
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 4, gap: 0.6 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 5, gap: 0.4 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 1 });
      } else if (surge.tier === 3) {
        if (giantOk) {
          waves.push({ side: s0, type: 'ork_giant', role: 'assault', count: 1 });
          st.giants++;
        } else {
          waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.5 });
        }
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 5, gap: 0.6 });
        waves.push({ side: s0, type: 'ork_shaman', role: 'archer', count: 2, gap: 1.0 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s1, type: 'ork_savage', role: 'assault', count: 5, gap: 0.4 });
        waves.push({ side: s1, type: 'ram', count: 1 });
      } else {
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.6 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s0, type: 'ram', count: 1, trollPush: true });
        waves.push({ side: s0, type: 'ork_black', role: 'assault', count: 6, gap: 0.55 });
        waves.push({ side: s0, type: 'ork_savage', role: 'assault', count: 6, gap: 0.35 });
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
      while (q.length < 4) q.push('ork_savage');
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
    chatter: [
      `More ladders! Gobbos love ladders!`,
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
        say(rand() < 0.35 ? 'dodge' : 'chatter', { mood: 'normal' });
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
        ? [['ork_night_goblin', 60], ['ork_forest_goblin', 35], ['ork_savage', 5]]
        : t < 125
          ? [['ork_night_goblin', 55], ['ork_forest_goblin', 28], ['ork_shaman', 7], ['ork_savage', 10]]
          : [['ork_night_goblin', 50], ['ork_forest_goblin', 25], ['ork_shaman', 10], ['ork_savage', 10], ['ork_black', 5]];
      const n = Math.max(1, Math.round(group * 1.25));
      for (let i = 0; i < n; i++) {
        let type = weightedPick(rand, table);
        if (type === 'ork_shaman' && aliveOfType(g, 'ork_shaman') >= 3) type = 'ork_forest_goblin';
        const road = i % 3 === 2 ? roadB : roadA;
        director.at(i * 0.32, () => g.spawnInvader(type, road.id, roleFor(type)));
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
          waves.push({ side: sd, type: 'ork_night_goblin', role: 'assault', count: 7, gap: 0.22 });
          waves.push({ side: sd, type: 'ork_forest_goblin', role: 'archer', count: 3, gap: 0.4 });
        }
      } else if (surge.tier === 2) {
        for (const sd of [s0, s1, s2, s3]) {
          waves.push({ side: sd, type: 'ladder', count: 1 });
          waves.push({ side: sd, type: 'ork_night_goblin', role: 'assault', count: 5, gap: 0.22 });
        }
        waves.push({ side: s0, type: 'ladder', count: 1 });
        waves.push({ side: s0, type: 'ork_shaman', role: 'archer', count: 1 });
        waves.push({ side: s1, type: 'ork_shaman', role: 'archer', count: 1 });
        waves.push({ side: s1, type: 'ork_forest_goblin', role: 'archer', count: 4, gap: 0.4 });
      } else if (surge.tier === 3) {
        waves.push({ side: s0, type: 'ork_troll', role: 'assault', count: 2, gap: 1.6 });
        waves.push({ side: s0, type: 'tower', count: 1 });
        waves.push({ side: s0, type: 'ork_night_goblin', role: 'assault', count: 8, gap: 0.22 });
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

export const ORK_PERSONAS = {
  gorgrak: gorgrakPersona,
  skabnatch: skabnatchPersona,
};
