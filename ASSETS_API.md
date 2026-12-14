# Keep & Rampart — Procedural Asset & Castle Library API

All visuals and castle layouts are 100% pure Canvas 2D ES modules (`WORLD_W = 1280`, `WORLD_H = 720`), zero external files or CDNs.

## 1. `js/castles.js`
- `WORLD_W` (`1280`), `WORLD_H` (`720`), `CASTLES` (`stonekeep`, `ironcrag`), `CASTLE_LIST`
- `getCastle(id)` → castle config object containing:
  - `courtyard`, `keep` (`x, y, w, h, maxHp`), `keepDoor` (`x, y`), `commanderStart` (`x, y, layer`)
  - `ramparts[]`, `towers[]` (`x, y, r, rangeBonus`), `stairs[]` (`x, y, w, h, topPt, botPt`)
  - `segments[]` (breachable walls & gates: `id, name, kind, side, x, y, w, h, maxHp, approachDir, dockPoint, entryPoint, rampartPoint`)
  - `dockSlots[]` (`id, side, approachDir, types: ['ladder'|'tower'], groundPt, rampartPt, segmentId`)
  - `approachRoads[]` (`id, side, spawnPt, targetSegment, waypoints[]`)
- `resolveDefenderMovement(castle, x, y, layer, nx, ny, breachedSet)` → `{ x, y, layer }` (handles courtyard/rampart bounds & smooth stair elevation transitions automatically)
- `isWalkableForDefender(castle, x, y, layer, breachedSet)` → `boolean`
- `getTowerBonusAt(castle, x, y)` → `{ onTower, towerId, towerName, rangeMult }`
- `getNearestStair(castle, targetX, targetY)` → stair object (`topPt`, `botPt`)

## 2. `js/terrain.js`
- `bakeCastleBase(castle, scale = 2)` → offscreen `HTMLCanvasElement` (blit once per frame at `(0, 0, WORLD_W, WORLD_H)`)
- `drawCastleDynamic(ctx, castle, { time, segmentHp, keepHpPct })` → waving Keep banner, progressive wall/gate cracks, and full breached rubble rendering when `segmentHp[id] <= 0`
- `drawCommanderAura(ctx, x, y, radius, time, rallyActive)`
- `drawStationBeacon(ctx, x, y, time)`
- `drawDebugGeometry(ctx, castle)` (bind to `G` key)

## 3. `js/unitArt.js`
- `UNIT_TYPES` keys:
  - Defenders: `defender_commander`, `defender_shieldbearer`, `defender_longbowman`, `defender_crossbowman`, `defender_halberdier`, `defender_mason`
  - Invaders: `invader_raider`, `invader_knight`, `invader_archer`
- `drawUnit(ctx, type, x, y, { state, phase, facing, time, buffed, flash, scale })`
  - `state`: `'idle' | 'walk' | 'attack' | 'death'`, `phase`: `0..1`, `facing`: `1 | -1`
  - Trigger combat damage / arrow spawn / repair tick when `phase` crosses `UNIT_TYPES[type].hitPhase`!
- `drawUnitPortrait(ctx, type, cx, cy, size)` → renders clean unit portrait inside HUD buttons

## 4. `js/siegeArt.js`
- `SIEGE_TYPES` keys: `'ladder'`, `'tower'`, `'ram'` (each has `hitPhase`)
- `drawSiege(ctx, type, x, y, { dir, state, phase, hpPct, time, flash, scale })`
  - `dir`: `'up' | 'down' | 'left' | 'right'` (match `segment.approachDir` or `slot.approachDir`!)
  - `state`: `'approach' | 'docked' | 'attack' | 'destroyed'`
  - For `'tower'`, `state: 'docked'` with `phase: 0..1` lowers the upper-deck rampart drawbridge onto the wall top.
  - For `'ram'`, `state: 'attack'` with `phase: 0..1` swings the iron ram head back and slams forward at `hitPhase: 0.62`.
- `drawProjectile(ctx, kind, x, y, vx, vy, z, { faction })` (`kind`: `'arrow' | 'bolt' | 'oil'`)
