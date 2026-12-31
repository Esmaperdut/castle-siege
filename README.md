# KEEP & RAMPART

A zero-dependency, 100% procedural real-time medieval castle-defense game.
Hold a fortress for **4:00** until the Relief Army arrives — or watch the Keep fall.

Everything you see is generated at runtime, and nearly everything you hear: Canvas 2D vector art, a seeded-PRNG
baked terrain canvas, and Web Audio synthesis, plus recorded
voices, instruments and blows (`assets/sound`, see its CREDITS.md). **No PNGs, no fonts, no CDNs, no build step.**

## Run it

ES modules require HTTP (opening `index.html` from `file://` will fail):

```bash
node server.cjs          # serves this folder on http://localhost:8765
```

Then open <http://localhost:8765> in a desktop browser (1280×720 or larger recommended).

## Controls

| Key | Action |
| --- | --- |
| `W A S D` | Move the Commander — courtyard (layer 0), interior staircases, ramparts & watchtowers (layer 1) |
| `1`–`5` (`1`–`9` with orks) | Station a defender — the beacon auto-snaps to the nearest free, walkable spot around the Commander (no more "post too crowded" failures) |
| `M` / `P` / `R` / `G` | Mute · Pause · Restart · Debug overlay + geometry |
| `N` | "That sounded wrong": keeps the moment and the last sounds, in the match log and on `tests/sound-lab.html` |
| `Enter` / `Esc` | Start / rematch · menu |

Stationed defenders are not statues: their patrol zone is the same radius as the
Commander's aura, they roam and fight inside it, and walk home when the coast is
clear. Attackers are not either: melee invaders hunt defenders and the Commander
wherever they can reach them, and chew walls down until they breach.

### The garrison

| Key | Unit | Cost | Role |
| --- | --- | --- | --- |
| 1 | Shieldbearer | 35g | Front-line blocker; stops ladder climbers, plugs breaches |
| 2 | Longbowman | 45g | Arcing arrows; ×1.35–1.45 range on watchtowers / bastion |
| 3 | Crossbowman | 60g | Bolts, **2.2×** vs Heavy Knights, siege towers & rams |
| 4 | Halberdier | 70g | Cleave; boiling-oil AoE from the walls; **2×** vs ladders & rams |
| 5 | Castle Mason | 50g | Repairs walls within 130px; rebuilds a *clear* breach to 25% |

Or defend with the **Ork Horde** (start screen, `G`): Night Goblin 20g, Forest Goblin 40g, Orc Boyz 45g,
Savage Ork 60g, Black Ork 95g, Ork Shaman 85g, Troll 180g, Giant 340g, Scrap Mason 95g. Trolls and
Giants only stand in the yard. The Warboss hits two at once, and his aura is for brawlers only: +30% attack speed, no bows.

The other four armies defend too, each with its own Commander, builder and HUD:

- **Undead Host** (the Late King): Plague Zombie 30g, Skeleton Spearman 45g, Barrow Bowman 55g, Skeleton Swordsman 60g,
  Shroud Reaper 110g, Dread Rider 140g, Charnel Hulk 270g, Gravedigger 145g. Skeletons get up once; whoever a zombie kills
  fights for you for 20 s; the Hulk bursts into three zombies. Whoever the Late King kills with
  his own blade gets up as a Skeleton Spearman at half health, for good; his blow does 20, other Commanders' 30. A Gravedigger who closes a breach raises two Spearmen for 25 s.
- **Grudge Hold** (the Keywarden): Hold Warrior 50g, Oathless Berserker 65g, Handgunner 80g, Powder Miner 90g, Hammer Guard 95g,
  Stone Ancestor 300g, Hold Mason 170g. Lead ignores armour; kegs fall on crowds; every third hammer blow throws its man back.
  The Keywarden is slow and hard to kill (720 health); walls in his aura take 20% less damage and Hold Masons mend 35% faster.
- **Lily Kingdom** (the Lady Marshal): Peasant Mob 20g, Man-at-Arms 40g, Village Bowman 45g, Knight of the Lily 85g,
  Maiden of the Lake 60g, Tourney Knight 135g, Cathedral Mason 150g. The Maiden wards and heals those round her every 8 s.
  The Lady Marshal is the fastest, is back in 3.5 s, and those in her aura walk 20% faster and get a small ward every 6 s.
- **Patient Dynasty** (the Unsealed King): Mummy 20g, Lidbearer 60g, Tomb Bowman 60g, Embalmer 90g, Chariot 190g, Colossus 440g,
  Pyramid Mason 170g. Nobody is lost: whoever falls goes to the tomb under the Keep, which mends one man at a time
  (8 gold of soldier a second, half as fast again with an Embalmer in the yard), and walks back to his post.

Riders, the Chariot, the Embalmer, the Hulk, the Ancestor and the Colossus only stand in the yard. Prices come from `tests/garrison-value.mjs`;
`tests/garrison-orks.mjs` and `tests/garrison-hosts.mjs` check what each can do.

Defenders inside the Commander's golden aura gain a **permanent passive: +20% attack speed,
and +20% gold for the kills they make** — no key press, the presence alone is the buff. Standing near the
Commander is therefore part of every garrison plan.

## The siege

Invaders trickle in along `castle.approachRoads` with rising intensity, plus **4 telegraphed
Assault Surges** (Raider Rush 0:36 · Ladder Storm 1:28 · Ram Column 2:20 · Knight Onslaught
3:10), each warned 4 seconds early by pulsing crimson edge arrows and a war horn.
The horde is the weapon: individual invaders are **glass cannons** (raiders 58 HP, archers
48 HP) that arrive in numbers — up to 192 on the field at once.

- **Assault ladders** are carried to dock slots, hook the wall, and let raiders climb to the
  battlements — rampart defenders can hack the ladder down mid-climb. Melee attackers
  within reach of a docked ladder walk to it and climb instead of hacking stone —
  if both slots are taken they queue at its foot and are promoted the instant one
  frees; archers with nothing to shoot (or a target walled off from below) climb too.
  Nobody stays frozen on top: a climber who crests the wall is released from the
  ladder and fights on the rampart; raiders with nothing to fight up there walk the
  battlements and descend the **interior stone staircases** into the courtyard.
- **Siege towers** roll to a dock, lower their upper-deck drawbridge and disembark knights
  straight onto the rampart.
- Nobody needs a road: every army comes in from any bearing round the castle
  (`js/sim/freeRoads.js`), and an engine where the way to its wall is short.
- **Battering rams** wrap
  *around* the castle footprint when their dock is on another face — engines treat
  the whole footprint (walls, courtyard, Keep) as solid, so a ram can never roll
  through masonry or the Keep. They pick a same-side wall or gate to dock against
  and slam it on their `hitPhase`; if that segment breaches mid-roll they reroute
  to the next free wall (and withdraw only when no wall is left). At 0 HP a segment
  becomes a walkable **breach** and ground troops pour into the courtyard toward
  the Keep.

Win by surviving the timer; lose if the Keep reaches 0 HP.

### The attackers' objective

The central Keep is the target — but the horde does not simply beeline for it:

- A Keep rush is only attempted once **at least 12 invaders are already inside**
  the castle (`KEEP_ASSAULT.minInside`).
- Even then only a **share of the force** (40%, rolled per invader) assaults the
  Keep; the rest **hunt the garrison** — nearest reachable defender or the
  Commander — across the courtyard.
- Targets behind the solid Keep are never chased (that once froze units against
  its wall); unreachable chases drop on a cooldown and re-target.
- With the courtyard garrison cleared, everyone converges on the Keep.

There is no screen shake anywhere in the game — impact is communicated through
particles, popups, audio and the HUD, never by moving the camera.

### The Ork Horde

Two of the five warlords command a greenskin host instead of the human army
(pick them on the title screen, or meet them via *Unknown Warlord*). Each ork
unit has its own art, gait, attack and battlefield reaction — see the in-game
codex tab **Ork Horde**:

| Unit | Role & behaviour |
|---|---|
| Night Goblin | cheap spear mob; hits harder in packs, panics and flees when hurt unless a Black Ork is near; crews ladders and rams |
| Forest Goblin | feathered bowman; poison arrows (damage over time), cowardly like its cousins |
| Savage Ork | bare-chested berserker; double axe chops, attacks faster the more it is wounded, charges from far |
| Black Ork | armoured elite (shrugs arrows, resists melee); its presence stops goblins from fleeing |
| Troll | regenerates unless scalded by oil; cleaves several defenders; sometimes forgets what it was doing; pushes rams faster |
| Giant | one per assault at most; stomps groups, swats rampart defenders, smashes walls — and topples like a tree when slain, crushing what it lands on |
| Ork Shaman | green bolts with splash; chants a frenzy over nearby orks |

Ork engines: **Gobbo ladders** (3 climbers, carried by goblins), the **Jaw Tower**
(teeth drawbridge, unloads Savage/Black Orks) and the **Boar-Head Ram**
(goblin crew, sometimes troll-pushed).

- **Warboss Gorgrak** (Brute Krump) hits the *strongest* wall and holds grudges.
  His **RAGE** meter fills as orks die and engines burn; at full rage he bellows,
  sending every ork into a frenzy and a fresh mob into the fight. Impatience
  sends troll-pushed rams at the gate if no breach comes.
- **Skabnatch Moonsneer** (Dirty Tricks) attacks where the Commander *isn't*,
  floods ladders and **feints** — the surge warning shows the wrong sides, then
  the real attack lands elsewhere. Kill goblins fast and his **NERVE** breaks:
  he sulks, then sends a spiteful wave.

Both warlords bark in a speech bubble under the threat bar. Ork logic lives in
`js/orkDirectors.js` (personas) and `js/sim/orks.js` (unit traits); ork art in
`js/orkArt.js` (the PRE-BUILT art modules are untouched).

## Castles & difficulties

- **Stonekeep Bastion** — four-front plains square fortress, 4 corner watchtowers.
- **Ironcrag Citadel** — open highland, 5 towers incl. the North Great Bastion (×1.45),
  off-center Eastern Keep.
- **Every army its own castle** — a castle is painted for whoever holds it (`js/castleStyles.js`: Ork Horde, Undead
  Host, Grudge Hold, Patient Dynasty, Walking Wood; the others keep its own stone), and each of these five has one rule of its own
  (`castle` in `GARRISONS`, `js/config.js`; `js/sim/castleRules.js`; checked by `tests/castle-rules.mjs`).
- **Skirmish / Siege / Last Stand** — spawn rate, invader toughness and treasury multipliers.

## Architecture

```
index.html            DOM shell: canvas + title / pause / end overlays
css/style.css         dark-bronze chrome (system serif, em-scaled to the frame)
server.cjs            no-cache static dev server (verification only)
js/main.js            boot, screens, keyboard, fixed-timestep loop, __GAME_DEBUG__ hook
js/game.js            simulation: commander, aura, defenders, invaders, sieges, damage
js/siegeDirector.js   continuous spawns + 4 named surges (pure scheduling, no cheats)
js/orkDirectors.js    Gorgrak & Skabnatch personas (meters, barks, feints, surges)
js/castleStyles.js    how the castle looks when the Orks, the Undead, the dwarfs, the Dynasty or the Wood hold it
js/sim/castleRules.js what their castle means for the siege: ruins, the dead in the walls, walls built stronger, great blocks, living walls
js/sim/wallDead.js    the dead in an Undead wall: they hold the gap it leaves
js/sim/orks.js        ork unit traits (frenzy, panic, regen, stomp, topple, chant)
js/orkArt.js          ork units, portraits, engines and green bolts
js/render.js          world draw order: terrain → decals → ground → towers → ramparts → FX
js/hud.js             battle HUD: one panel per corner (enemy, castle, recruits, Commander), sides kept clear
js/hudThemes.js       what the HUD panels are made of, by the race you defend with; emblems and warlord faces
js/orkGarrison.js     the Ork Horde as defenders: numbers and prices (what they do: js/sim/garrisonOrks.js)
js/garrisons.js       every other army as defenders: the Undead, the dwarfs, the Lily, the Dynasty (what they do: js/sim/garrisonHosts.js)
js/hostCommanders.js  their Commanders and builders, drawn
js/warlordTroops.js   what each warlord really sends (written by tests/warlord-troops.mjs)
js/warRoom.js         start screen: fortress, garrison, difficulty, warlord
js/audio.js           the one audio object: first-click start, remembered volumes
js/sound/engine.js    the mix: alarms first, a budget for everyday blows, the rest as a battle roar; softer over a long session
js/sound/recipes.js   how every sound is made (rendered once in a worker, js/sound/dsp.js)
js/sound/orchestra.js horns, bells and drums: recorded, or generated when the recordings are missing
js/sound/music.js     music written as it plays, bar by bar, from the state of the siege; your side's song and each warlord's call
js/sound/scenery.js   the music's instruments and the air of each castle
tests/sound-lab.html  listening page: old against new, on real recorded battles
tests/sound-check.mjs measures loudness and how far alarms stand above the battle
js/particles.js       particles, rings, floating popups
js/config.js          all balance constants in one place
js/utils.js           math / geometry helpers
js/castles.js         PRE-BUILT: castle geometry, layers, stairs, towers, dock slots
js/terrain.js         PRE-BUILT: baked biome/castle baker, cracks, breaches, aura, beacons
js/unitArt.js         PRE-BUILT: 9 animated characters + HUD portraits
js/siegeArt.js        PRE-BUILT: ladder / tower / ram animations + projectiles
```

The four `PRE-BUILT` modules are used exactly as delivered (`ASSETS_API.md`); the game layer
only calls their public API.

### Debug hook

`window.__GAME_DEBUG__` is a read-only snapshot (callable, or property access):

```js
__GAME_DEBUG__()            // full frozen snapshot
__GAME_DEBUG__.commander    // { x, y, layer, facing, facingFlips, flipsPerSec, hp, ... }
__GAME_DEBUG__.segmentHp    // live wall/gate HP by id
__GAME_DEBUG__.breaches     // currently breached segment ids
__GAME_DEBUG__.aura         // { radius, buffed, atkSpeedBonus, dmgReduction }
```

`window.__KR_TEST__` exposes development helpers (gold, segment damage, time skip) used by
the automated Playwright verification pass; they are not reachable from gameplay UI.

## Automated invariant tests

`tests/geometry-audit.mjs` fast-forwards headless simulations through
`window.__KR_AUDIT_API__` and fails on any broken invariant: units inside solid
masonry, engines inside the castle footprint, climbers without ladders (or
stranded on the ramparts still tied to one), frozen soldiers (idle-stuck), walls
that attackers chew but never damage, sleeping garrisons, wrong elevation
layers, ladders on breaches, rams that fail to reroute, archers that never use
a ladder, keep rushes below the 12-inside gate, and — in a dedicated siege
intelligence pass — raiders that fail to *use* a ladder or siege tower they reach
(no walk-to-it, no queueing at a full foot, no cresting onto the rampart, no
stair descent, or tower knights that never disembark).
It also self-tests by injecting violations and asserting the audit catches them.

```bash
npm i -D playwright && npx playwright install chromium   # once
node tests/geometry-audit.mjs
```

The audit module (`js/audit.js`) is read-only inspection; the shipped game never
calls it. Guards against regressions of the wall-clipping, no-chip-damage and
limit-cycle bugs found during the first polish pass.

### Hard rules the sim enforces (and the audit checks)

1. **Never inside impassable objects** — ground units collide with the wall ring
   and the Keep (axis-sliding, breached segments are the only holes); an
   end-of-step post-pass ejects anybody masonry still holds. Siege engines treat
   the *whole* footprint as solid and wrap around it (`engine-in-footprint`).
2. **Attackers are never idle** — every live invader moves, attacks (wall/Keep/
   unit), climbs or follows its engine; unreachable chases are dropped on a
   cooldown instead of freezing against solid geometry.
3. **Rampart raiders never loiter** — with nothing to fight on the battlements
   they patrol the wall and descend the **interior stone staircases** (a timed
   top→bottom lerp with the layer flip mid-way — never a teleport over the
   parapet, `teleport-jump`) to rejoin the ground fight; nobody stays tied to a
   ladder after cresting it (`stranded-climber`).
4. **Ladders never lean on a breach** — breaching a segment topples its ladders,
   and the slot/ram pickers exclude breached segments entirely.
5. **Defenders hold their zone** — same radius as the Commander's aura; they
   fight threats inside it and march home when the zone empties; parking
   outside with an empty zone is a violation.
6. **Nobody leaves the 1280×720 field**, and elevation layers always match the
   walkable surfaces (courtyard / ramparts / towers).
