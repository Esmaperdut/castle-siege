// js/castles.js
// Single source of truth for castle geometry, elevation layers, staircases,
// watchtowers, breachable walls/gates, ladder/tower dock slots, and approach roads.
// Canonical logical coordinate system: 1280 x 720.
import { makeWhole, faceOf } from './wholeCastle.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const WALL_FACE_H = 16;
export const TOWER_FACE_H = 12;
export const INNER_NORTH_FACE_H = 10;
// A wall's top is drawn WALL_FACE_H above its foot: on the south it hangs a face down to the
// foot, but a north wall faces away and its foot lies hidden that far inside the drawn top
// edge. Ground units outside a north wall stand on that hidden foot, NORTH_FOOT_INSET px
// past the drawn edge (their legs behind the wall's top), a body's clearance short of it.
export const NORTH_FOOT_INSET = WALL_FACE_H - 7;

export const CASTLES = {
  stonekeep: {
    id: 'stonekeep',
    name: 'Stonekeep Bastion',
    subtitle: 'Open Plains · Four-Front Square Fortress',
    description: 'Balanced square stone keep on sun-baked plains. Broad 62px ramparts and four corner watchtowers look out over open ground on every side. Every wall and tower can fall, and be rebuilt.',
    biome: 'plains',
    seed: 20260701,
    hudSafeTop: 46,
    hudSafeBottom: 58,
    // Outer wall rectangle (stonework outer perimeter)
    outerRect: { x: 392, y: 158, w: 496, h: 404 },
    wallThickness: 62,
    // Walkable courtyard (layer 0) - inner floor rectangle
    courtyard: { x: 454, y: 220, w: 372, h: 280 },
    // Central Keep (solid obstacle on courtyard; spawns defenders at keepDoor)
    keep: { x: 586, y: 310, w: 108, h: 92, bannerX: 640, bannerY: 344, maxHp: 1125 },
    keepDoor: { x: 640, y: 414 },
    commanderStart: { x: 640, y: 446, layer: 0 },
    // Walkable rampart rectangles (layer 1)
    ramparts: [
      { id: 'ramp_n', side: 'N', x: 392, y: 158, w: 496, h: 62 },
      { id: 'ramp_s', side: 'S', x: 392, y: 500, w: 496, h: 62 },
      { id: 'ramp_w', side: 'W', x: 392, y: 158, w: 62,  h: 404 },
      { id: 'ramp_e', side: 'E', x: 826, y: 158, w: 62,  h: 404 },
    ],
    // Watchtowers (layer 1, grant ranged bonus)
    towers: [
      { id: 'tower_nw', name: 'NW Tower', x: 418, y: 184, r: 42, rangeBonus: 1.35 },
      { id: 'tower_ne', name: 'NE Tower', x: 862, y: 184, r: 42, rangeBonus: 1.35 },
      { id: 'tower_sw', name: 'SW Tower', x: 418, y: 536, r: 42, rangeBonus: 1.35 },
      { id: 'tower_se', name: 'SE Tower', x: 862, y: 536, r: 42, rangeBonus: 1.35 },
    ],
    // Interior quarter-round corner fan staircases bridging layer 0 (courtyard) <-> layer 1 (ramparts)
    stairs: [
      { id: 'stair_nw', x: 454, y: 220, w: 66, h: 66, ascendDir: 'left',  topPt: { x: 444, y: 204 }, botPt: { x: 506, y: 272 }, fan: { cx: 454, cy: 220, r: 66, a0: 0,               a1: Math.PI * 0.5 } },
      { id: 'stair_ne', x: 760, y: 220, w: 66, h: 66, ascendDir: 'right', topPt: { x: 836, y: 204 }, botPt: { x: 774, y: 272 }, fan: { cx: 826, cy: 220, r: 66, a0: Math.PI * 0.5,   a1: Math.PI } },
      { id: 'stair_sw', x: 454, y: 434, w: 66, h: 66, ascendDir: 'left',  topPt: { x: 444, y: 516 }, botPt: { x: 506, y: 448 }, fan: { cx: 454, cy: 500, r: 66, a0: -Math.PI * 0.5,  a1: 0 } },
      { id: 'stair_se', x: 760, y: 434, w: 66, h: 66, ascendDir: 'right', topPt: { x: 836, y: 516 }, botPt: { x: 774, y: 448 }, fan: { cx: 826, cy: 500, r: 66, a0: Math.PI,         a1: Math.PI * 1.5 } },
    ],
    // All of it can fall: js/wholeCastle.js cuts the rest of the wall into pieces and gives each its place for ladders
    whole: true,
    segments: [
      {
        id: 'south_gate', name: 'South Main Gate', kind: 'gate', side: 'S',
        x: 592, y: 498, w: 96, h: 66, maxHp: 900,
        approachDir: 'up',
        dockPoint: { x: 640, y: 598 },
        entryPoint: { x: 640, y: 484 },
        rampartPoint: { x: 640, y: 546 },
        hasTurrets: true,
      },
      {
        id: 'north_gate', name: 'North Postern Gate', kind: 'gate', side: 'N',
        x: 602, y: 156, w: 76, h: 66, maxHp: 680,
        approachDir: 'down',
        dockPoint: { x: 640, y: 122 },
        entryPoint: { x: 640, y: 236 },
        rampartPoint: { x: 640, y: 174 },
        hasTurrets: false,
      },
    ],
    // Enemy spawn lanes (roads from outside screen edge toward fortress)
    approachRoads: [
      { id: 'road_n',  side: 'N', spawnPt: { x: 640,  y: -44 }, targetSegment: 'north_gate', waypoints: [{ x: 640, y: -44 },   { x: 640, y: 102 },  { x: 640, y: 122 }] },
      { id: 'road_s',  side: 'S', spawnPt: { x: 640,  y: 774 }, targetSegment: 'south_gate', waypoints: [{ x: 640, y: 774 },  { x: 640, y: 618 },  { x: 640, y: 598 }] },
      { id: 'road_w',  side: 'W', spawnPt: { x: -52,  y: 360 }, targetSegment: 'west_wall',  waypoints: [{ x: -52, y: 360 },   { x: 220, y: 360 },  { x: 356, y: 360 }] },
      { id: 'road_e',  side: 'E', spawnPt: { x: 1332, y: 360 }, targetSegment: 'east_wall',  waypoints: [{ x: 1332, y: 360 }, { x: 1060, y: 360 }, { x: 924, y: 360 }] },
      { id: 'road_nw', side: 'N', spawnPt: { x: -52,  y: 118 }, targetSegment: 'north_gate', waypoints: [{ x: -52, y: 118 },   { x: 130, y: 118 },  { x: 340, y: 124 }, { x: 526, y: 128 }] },
      { id: 'road_ne', side: 'N', spawnPt: { x: 1332, y: 118 }, targetSegment: 'north_gate', waypoints: [{ x: 1332, y: 118 }, { x: 1150, y: 118 }, { x: 940, y: 124 }, { x: 754, y: 128 }] },
      { id: 'road_sw', side: 'S', spawnPt: { x: -52,  y: 636 }, targetSegment: 'south_gate', waypoints: [{ x: -52, y: 636 },   { x: 160, y: 628 },  { x: 340, y: 608 }, { x: 522, y: 592 }] },
      { id: 'road_se', side: 'S', spawnPt: { x: 1332, y: 636 }, targetSegment: 'south_gate', waypoints: [{ x: 1332, y: 636 }, { x: 1120, y: 628 }, { x: 940, y: 608 }, { x: 758, y: 592 }] },
    ],
    // Scenic props outside castle (avoiding roads)
    scenicTrees: [
      { x: 215, y: 195, count: 4 }, { x: 175, y: 265, count: 3 }, { x: 265, y: 475, count: 3 },
      { x: 135, y: 520, count: 4 }, { x: 1020, y: 185, count: 4 }, { x: 1110, y: 245, count: 3 },
      { x: 990, y: 465, count: 3 }, { x: 1135, y: 520, count: 4 }, { x: 310, y: 225, count: 2 },
      { x: 970, y: 230, count: 2 },
    ],
    cliffs: [],
  },

  ironcrag: {
    id: 'ironcrag',
    whole: true, // every wall and tower can fall (js/wholeCastle.js)
    name: 'Ironcrag Citadel',
    subtitle: 'Open Highland · 5-Tower Asymmetric Fortress',
    description: 'Elongated citadel alone on a bare highland. Thick 60px walls, a North Great Bastion, and an off-center East Keep guard it, and the enemy may come from anywhere.',
    biome: 'highlands',
    seed: 20260819,
    hudSafeTop: 46,
    hudSafeBottom: 58,
    outerRect: { x: 330, y: 178, w: 620, h: 364 },
    wallThickness: 60,
    courtyard: { x: 390, y: 238, w: 500, h: 244 },
    // Off-center Eastern Keep!
    keep: { x: 708, y: 314, w: 106, h: 92, bannerX: 761, bannerY: 348, maxHp: 1170 },
    keepDoor: { x: 761, y: 418 },
    commanderStart: { x: 640, y: 366, layer: 0 },
    ramparts: [
      { id: 'ramp_n', side: 'N', x: 330, y: 178, w: 620, h: 60 },
      { id: 'ramp_s', side: 'S', x: 330, y: 482, w: 620, h: 60 },
      { id: 'ramp_w', side: 'W', x: 330, y: 178, w: 60,  h: 364 },
      { id: 'ramp_e', side: 'E', x: 890, y: 178, w: 60,  h: 364 },
    ],
    towers: [
      { id: 'tower_nw',     name: 'NW Watchtower',     x: 356, y: 204, r: 40, rangeBonus: 1.35 },
      { id: 'tower_ne',     name: 'NE Watchtower',     x: 924, y: 204, r: 40, rangeBonus: 1.35 },
      { id: 'tower_sw',     name: 'SW Watchtower',     x: 356, y: 516, r: 40, rangeBonus: 1.35 },
      { id: 'tower_se',     name: 'SE Watchtower',     x: 924, y: 516, r: 40, rangeBonus: 1.35 },
      { id: 'tower_bastion',name: 'North Great Bastion',x: 640, y: 208, r: 50, rangeBonus: 1.45 },
    ],
    stairs: [
      { id: 'stair_nw',  x: 390, y: 238, w: 62, h: 62, ascendDir: 'left',  topPt: { x: 380, y: 222 }, botPt: { x: 440, y: 288 }, fan: { cx: 390, cy: 238, r: 62, a0: 0,              a1: Math.PI * 0.5 } },
      { id: 'stair_bnw', x: 512, y: 238, w: 76, h: 38, ascendDir: 'up',    topPt: { x: 550, y: 222 }, botPt: { x: 550, y: 286 }, fan: { cx: 550, cy: 238, r: 38, a0: 0,              a1: Math.PI } },
      { id: 'stair_bne', x: 692, y: 238, w: 76, h: 38, ascendDir: 'up',    topPt: { x: 730, y: 222 }, botPt: { x: 730, y: 286 }, fan: { cx: 730, cy: 238, r: 38, a0: 0,              a1: Math.PI } },
      { id: 'stair_ne',  x: 828, y: 238, w: 62, h: 62, ascendDir: 'right', topPt: { x: 900, y: 222 }, botPt: { x: 840, y: 288 }, fan: { cx: 890, cy: 238, r: 62, a0: Math.PI * 0.5,  a1: Math.PI } },
      { id: 'stair_sw',  x: 390, y: 420, w: 62, h: 62, ascendDir: 'left',  topPt: { x: 380, y: 498 }, botPt: { x: 440, y: 432 }, fan: { cx: 390, cy: 482, r: 62, a0: -Math.PI * 0.5, a1: 0 } },
      { id: 'stair_se',  x: 828, y: 420, w: 62, h: 62, ascendDir: 'right', topPt: { x: 900, y: 498 }, botPt: { x: 840, y: 432 }, fan: { cx: 890, cy: 482, r: 62, a0: Math.PI,        a1: Math.PI * 1.5 } },
    ],
    segments: [
      {
        id: 'west_gate', name: 'West Twin-Turret Gate', kind: 'gate', side: 'W',
        x: 328, y: 312, w: 64, h: 96, maxHp: 1050,
        approachDir: 'right',
        dockPoint: { x: 292, y: 360 },
        entryPoint: { x: 408, y: 360 },
        rampartPoint: { x: 346, y: 360 },
        hasTurrets: true,
      },
      {
        id: 'east_gate', name: 'East Postern Gate', kind: 'gate', side: 'E',
        x: 888, y: 322, w: 64, h: 76, maxHp: 700,
        approachDir: 'left',
        dockPoint: { x: 988, y: 360 },
        entryPoint: { x: 872, y: 360 },
        rampartPoint: { x: 934, y: 360 },
        hasTurrets: false,
      },
    ],
    // (the bays get their own, of the kinds these are; at a gate between two corners these are the places)
    dockSlots: [
      { id: 'nw_wall', side: 'N', approachDir: 'down',  types: ['ladder'], groundPt: { x: 492, y: 148 }, rampartPt: { x: 492, y: 194 }, segmentId: 'N452' },
      { id: 'ne_wall', side: 'N', approachDir: 'down',  types: ['ladder'], groundPt: { x: 788, y: 148 }, rampartPt: { x: 788, y: 194 }, segmentId: 'N768' },
      { id: 's_west',  side: 'S', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 520, y: 572 }, rampartPt: { x: 520, y: 526 }, segmentId: 'S602' },
      { id: 's_east',  side: 'S', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 760, y: 572 }, rampartPt: { x: 760, y: 526 }, segmentId: 'S602' },
      { id: 'w_north', side: 'W', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 300, y: 270 }, rampartPt: { x: 346, y: 270 }, segmentId: 'west_gate' },
      { id: 'w_south', side: 'W', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 300, y: 450 }, rampartPt: { x: 346, y: 450 }, segmentId: 'west_gate' },
      { id: 'e_north', side: 'E', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 980, y: 270 }, rampartPt: { x: 934, y: 270 }, segmentId: 'east_gate' },
      { id: 'e_south', side: 'E', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 980, y: 450 }, rampartPt: { x: 934, y: 450 }, segmentId: 'east_gate' },
    ],
    approachRoads: [
      { id: 'road_w',  side: 'W', spawnPt: { x: -52,  y: 360 }, targetSegment: 'west_gate',    waypoints: [{ x: -52, y: 360 },  { x: 170, y: 360 },  { x: 292, y: 360 }] },
      { id: 'road_e',  side: 'E', spawnPt: { x: 1332, y: 360 }, targetSegment: 'east_gate',    waypoints: [{ x: 1332, y: 360 }, { x: 1110, y: 360 }, { x: 988, y: 360 }] },
      { id: 'road_nw', side: 'N', spawnPt: { x: -52,  y: 148 }, targetSegment: 'N452', waypoints: [{ x: -52, y: 148 },  { x: 64, y: 148 },   { x: 255, y: 148 }, { x: 492, y: 148 }] },
      { id: 'road_ne', side: 'N', spawnPt: { x: 1332, y: 148 }, targetSegment: 'N768', waypoints: [{ x: 1332, y: 148 }, { x: 1216, y: 148 }, { x: 1020, y: 148 }, { x: 788, y: 148 }] },
      { id: 'road_sw', side: 'S', spawnPt: { x: -52,  y: 592 }, targetSegment: 'S602',   waypoints: [{ x: -52, y: 592 },  { x: 85, y: 592 },   { x: 265, y: 578 }, { x: 520, y: 572 }] },
      { id: 'road_se', side: 'S', spawnPt: { x: 1332, y: 592 }, targetSegment: 'S602',   waypoints: [{ x: 1332, y: 592 }, { x: 1195, y: 592 }, { x: 1015, y: 578 }, { x: 760, y: 572 }] },
    ],
    scenicTrees: [
      { x: 140, y: 245, count: 4 }, { x: 225, y: 270, count: 2 }, { x: 150, y: 470, count: 4 },
      { x: 240, y: 500, count: 2 }, { x: 1120, y: 238, count: 4 }, { x: 1050, y: 280, count: 2 },
      { x: 1125, y: 475, count: 4 }, { x: 1045, y: 512, count: 2 },
    ],
    cliffs: [],
  },

  riverwatch: {
    id: 'riverwatch',
    whole: true, // all of it the enemy can reach can fall (js/wholeCastle.js)
    name: 'Riverwatch Keep',
    subtitle: 'Dry River · T-Shaped Barbican & Enfilade Wings',
    description: 'T-shaped citadel. The river it watched has run dry, so its northern Keep has only a wall before it now, while overhanging West/East wings create lethal crossfire pockets around the narrow Southern Barbican.',
    biome: 'river',
    seed: 20261011,
    hudSafeTop: 46,
    hudSafeBottom: 58,
    outerRect: { x: 344, y: 144, w: 592, h: 444 },
    outerRects: [
      { x: 344, y: 144, w: 592, h: 264 },
      { x: 492, y: 344, w: 296, h: 244 },
    ],
    wallThickness: 64,
    courtyard: { x: 408, y: 208, w: 464, h: 316 },
    courtyardRects: [
      { x: 408, y: 208, w: 464, h: 136 },
      { x: 556, y: 312, w: 168, h: 212 },
    ],
    keep: { x: 588, y: 244, w: 104, h: 82, bannerX: 640, bannerY: 274, maxHp: 1150 },
    keepDoor: { x: 640, y: 338 },
    commanderStart: { x: 640, y: 374, layer: 0 },
    zoneNames: {
      courtyard: { name: 'Barbican & River Yard', shortName: 'RIVER YARD' },
      wall_n:    { name: 'North River Gallery',   shortName: 'NORTH GALLERY' },
      wall_w:    { name: 'West Causeway Wing',    shortName: 'WEST WING' },
      wall_e:    { name: 'East Causeway Wing',    shortName: 'EAST WING' },
      wall_s:    { name: 'South Barbican',        shortName: 'SOUTH BARBICAN' },
    },
    zoneLabelPts: {
      courtyard: { x: 640, y: 386 },
      wall_n:    { x: 640, y: 126 },
      wall_s:    { x: 640, y: 508 },
      wall_w:    { x: 298, y: 340 },
      wall_e:    { x: 982, y: 340 },
    },
    ramparts: [
      { id: 'ramp_n',       side: 'N', zoneGroup: 'N', x: 344, y: 144, w: 592, h: 64 },
      { id: 'ramp_w',       side: 'W', zoneGroup: 'W', x: 344, y: 144, w: 64,  h: 264 },
      { id: 'ramp_sw_wing', side: 'S', zoneGroup: 'W', x: 344, y: 344, w: 212, h: 64 },
      { id: 'ramp_e',       side: 'E', zoneGroup: 'E', x: 872, y: 144, w: 64,  h: 264 },
      { id: 'ramp_se_wing', side: 'S', zoneGroup: 'E', x: 724, y: 344, w: 212, h: 64 },
      { id: 'ramp_barb_w',  side: 'W', zoneGroup: 'S', x: 492, y: 344, w: 64,  h: 244 },
      { id: 'ramp_barb_e',  side: 'E', zoneGroup: 'S', x: 724, y: 344, w: 64,  h: 244 },
      { id: 'ramp_s',       side: 'S', zoneGroup: 'S', x: 492, y: 524, w: 296, h: 64 },
    ],
    towers: [
      { id: 'tower_river',   name: 'North River Spire',     x: 640, y: 172, r: 42, rangeBonus: 1.45 },
      { id: 'tower_w_wing',  name: 'West Enfilade Bastion', x: 374, y: 376, r: 42, rangeBonus: 1.40 },
      { id: 'tower_e_wing',  name: 'East Enfilade Bastion', x: 906, y: 376, r: 42, rangeBonus: 1.40 },
      { id: 'tower_barb_sw', name: 'SW Barbican Turret',    x: 522, y: 558, r: 40, rangeBonus: 1.35 },
      { id: 'tower_barb_se', name: 'SE Barbican Turret',    x: 758, y: 558, r: 40, rangeBonus: 1.35 },
    ],
    stairs: [
      { id: 'stair_nw',     x: 408, y: 208, w: 60, h: 60, ascendDir: 'left',  topPt: { x: 394, y: 192 }, botPt: { x: 456, y: 256 }, fan: { cx: 408, cy: 208, r: 60, a0: 0,              a1: Math.PI * 0.5 } },
      { id: 'stair_ne',     x: 812, y: 208, w: 60, h: 60, ascendDir: 'right', topPt: { x: 886, y: 192 }, botPt: { x: 824, y: 256 }, fan: { cx: 872, cy: 208, r: 60, a0: Math.PI * 0.5,  a1: Math.PI } },
      { id: 'stair_barb_w', x: 556, y: 470, w: 54, h: 54, ascendDir: 'down',  topPt: { x: 542, y: 540 }, botPt: { x: 600, y: 480 }, fan: { cx: 556, cy: 524, r: 54, a0: -Math.PI * 0.5, a1: 0 } },
      { id: 'stair_barb_e', x: 670, y: 470, w: 54, h: 54, ascendDir: 'down',  topPt: { x: 738, y: 540 }, botPt: { x: 680, y: 480 }, fan: { cx: 724, cy: 524, r: 54, a0: Math.PI,        a1: Math.PI * 1.5 } },
    ],
    segments: [
      {
        id: 'west_gate', name: 'West Causeway Gate', kind: 'gate', side: 'W', zoneGroup: 'W',
        x: 342, y: 228, w: 68, h: 96, maxHp: 940,
        approachDir: 'right',
        dockPoint: { x: 306, y: 276 },
        entryPoint: { x: 426, y: 276 },
        rampartPoint: { x: 376, y: 276 },
        hasTurrets: true,
      },
      {
        id: 'east_gate', name: 'East Causeway Gate', kind: 'gate', side: 'E', zoneGroup: 'E',
        x: 870, y: 228, w: 68, h: 96, maxHp: 940,
        approachDir: 'left',
        dockPoint: { x: 974, y: 276 },
        entryPoint: { x: 854, y: 276 },
        rampartPoint: { x: 904, y: 276 },
        hasTurrets: true,
      },
      {
        id: 'south_gate', name: 'South Barbican Gate', kind: 'gate', side: 'S', zoneGroup: 'S',
        x: 584, y: 522, w: 112, h: 68, maxHp: 900,
        approachDir: 'up',
        dockPoint: { x: 640, y: 622 },
        entryPoint: { x: 640, y: 506 },
        rampartPoint: { x: 640, y: 556 },
        hasTurrets: false,
      },
    ],
    dockSlots: [
      { id: 'w_north', side: 'W', zoneGroup: 'W', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 314, y: 196 }, rampartPt: { x: 376, y: 196 }, segmentId: 'west_gate' },
      { id: 'e_north', side: 'E', zoneGroup: 'E', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 966, y: 196 }, rampartPt: { x: 904, y: 196 }, segmentId: 'east_gate' },
      { id: 'sw_wing', side: 'W', zoneGroup: 'W', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 434, y: 438 }, rampartPt: { x: 434, y: 376 }, segmentId: 'west_gate' },
      { id: 'se_wing', side: 'E', zoneGroup: 'E', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 846, y: 438 }, rampartPt: { x: 846, y: 376 }, segmentId: 'east_gate' },
      { id: 'barb_w',  side: 'S', zoneGroup: 'S', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 462, y: 486 }, rampartPt: { x: 524, y: 486 }, segmentId: 'south_gate' },
      { id: 'barb_e',  side: 'S', zoneGroup: 'S', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 818, y: 486 }, rampartPt: { x: 756, y: 486 }, segmentId: 'south_gate' },
    ],
    approachRoads: [
      { id: 'road_w_top', side: 'W', spawnPt: { x: -52,  y: 270 }, targetSegment: 'west_gate',  waypoints: [{ x: -52, y: 270 },   { x: 56, y: 270 },   { x: 220, y: 270 },  { x: 306, y: 276 }] },
      { id: 'road_w_bot', side: 'W', spawnPt: { x: -52,  y: 344 }, targetSegment: 'west_gate',  waypoints: [{ x: -52, y: 344 },   { x: 56, y: 344 },   { x: 220, y: 344 },  { x: 306, y: 296 }] },
      { id: 'road_e_top', side: 'E', spawnPt: { x: 1332, y: 270 }, targetSegment: 'east_gate',  waypoints: [{ x: 1332, y: 270 }, { x: 1224, y: 270 }, { x: 1060, y: 270 }, { x: 974, y: 276 }] },
      { id: 'road_e_bot', side: 'E', spawnPt: { x: 1332, y: 344 }, targetSegment: 'east_gate',  waypoints: [{ x: 1332, y: 344 }, { x: 1224, y: 344 }, { x: 1060, y: 344 }, { x: 974, y: 296 }] },
      { id: 'road_n',     side: 'N', spawnPt: { x: 480,  y: -44 }, targetSegment: 'tower_river', waypoints: [{ x: 480, y: -44 },   { x: 480, y: 54 },   { x: 480, y: 110 }] },
      { id: 'road_sw',    side: 'S', spawnPt: { x: -52,  y: 616 }, targetSegment: 'south_gate', waypoints: [{ x: -52, y: 616 },   { x: 140, y: 616 },  { x: 420, y: 616 },  { x: 604, y: 622 }] },
      { id: 'road_se',    side: 'S', spawnPt: { x: 1332, y: 616 }, targetSegment: 'south_gate', waypoints: [{ x: 1332, y: 616 }, { x: 1140, y: 616 }, { x: 860, y: 616 },  { x: 676, y: 622 }] },
    ],
    scenicTrees: [
      { x: 292, y: 174, count: 2 }, { x: 296, y: 465, count: 3 },
      { x: 984, y: 174, count: 2 }, { x: 984, y: 465, count: 3 },
      { x: 375, y: 545, count: 3 }, { x: 905, y: 545, count: 3 },
    ],
    cliffs: [],
    // what is left of the river: a bed of gravel and a thread of water, for the eye alone
    brook: [[-20, 176], [150, 128], [330, 92], [520, 74], [700, 84], [900, 70], [1090, 104], [1300, 158]],
  },

  emberhold: {
    id: 'emberhold',
    whole: true, // all of it the enemy can reach can fall (js/wholeCastle.js)
    name: 'Emberhold Caldera',
    subtitle: 'Volcanic Crucible · Cruciform Star Fortress',
    description: 'Cruciform obsidian fortress with four protruding 72px bastion arms and four recessed Star-Notch mega-towers. Each inner tower overlaps fire across two arms while cross-corridors force defense-in-depth.',
    biome: 'volcanic',
    seed: 20261204,
    hudSafeTop: 46,
    hudSafeBottom: 58,
    outerRect: { x: 312, y: 112, w: 656, h: 496 },
    outerRects: [
      { x: 452, y: 112, w: 376, h: 496 },
      { x: 312, y: 208, w: 656, h: 304 },
    ],
    wallThickness: 72,
    courtyard: { x: 384, y: 184, w: 512, h: 352 },
    courtyardRects: [
      { x: 524, y: 184, w: 232, h: 352 },
      { x: 384, y: 280, w: 512, h: 160 },
    ],
    keep: { x: 588, y: 314, w: 104, h: 90, bannerX: 640, bannerY: 348, maxHp: 1215 },
    keepDoor: { x: 640, y: 416 },
    commanderStart: { x: 640, y: 448, layer: 0 },
    zoneNames: {
      courtyard: { name: 'Cross Cloister',       shortName: 'CROSS CLOISTER' },
      wall_n:    { name: 'North Caldera Bastion', shortName: 'NORTH BASTION' },
      wall_s:    { name: 'South Ash Bastion',     shortName: 'SOUTH BASTION' },
      wall_w:    { name: 'West Obsidian Bastion', shortName: 'WEST BASTION' },
      wall_e:    { name: 'East Obsidian Bastion', shortName: 'EAST BASTION' },
    },
    zoneLabelPts: {
      courtyard: { x: 640, y: 456 },
      wall_n:    { x: 640, y: 96 },
      wall_s:    { x: 640, y: 522 },
      wall_w:    { x: 266, y: 360 },
      wall_e:    { x: 1014, y: 360 },
    },
    ramparts: [
      { id: 'ramp_n',   side: 'N', zoneGroup: 'N', x: 452, y: 112, w: 376, h: 72 },
      { id: 'ramp_n_w', side: 'W', zoneGroup: 'N', x: 452, y: 112, w: 72,  h: 168 },
      { id: 'ramp_n_e', side: 'E', zoneGroup: 'N', x: 756, y: 112, w: 72,  h: 168 },
      { id: 'ramp_s',   side: 'S', zoneGroup: 'S', x: 452, y: 536, w: 376, h: 72 },
      { id: 'ramp_s_w', side: 'W', zoneGroup: 'S', x: 452, y: 440, w: 72,  h: 168 },
      { id: 'ramp_s_e', side: 'E', zoneGroup: 'S', x: 756, y: 440, w: 72,  h: 168 },
      { id: 'ramp_w',   side: 'W', zoneGroup: 'W', x: 312, y: 208, w: 72,  h: 304 },
      { id: 'ramp_w_n', side: 'N', zoneGroup: 'W', x: 312, y: 208, w: 212, h: 72 },
      { id: 'ramp_w_s', side: 'S', zoneGroup: 'W', x: 312, y: 440, w: 212, h: 72 },
      { id: 'ramp_e',   side: 'E', zoneGroup: 'E', x: 896, y: 208, w: 72,  h: 304 },
      { id: 'ramp_e_n', side: 'N', zoneGroup: 'E', x: 756, y: 208, w: 212, h: 72 },
      { id: 'ramp_e_s', side: 'S', zoneGroup: 'E', x: 756, y: 440, w: 212, h: 72 },
    ],
    towers: [
      { id: 'tower_nw_notch',  name: 'NW Star Bastion',    x: 486, y: 242, r: 46, rangeBonus: 1.45 },
      { id: 'tower_ne_notch',  name: 'NE Star Bastion',    x: 794, y: 242, r: 46, rangeBonus: 1.45 },
      { id: 'tower_sw_notch',  name: 'SW Star Bastion',    x: 486, y: 478, r: 46, rangeBonus: 1.45 },
      { id: 'tower_se_notch',  name: 'SE Star Bastion',    x: 794, y: 478, r: 46, rangeBonus: 1.45 },
      { id: 'tower_w_bastion', name: 'West Ember Bastion', x: 348, y: 360, r: 42, rangeBonus: 1.40 },
      { id: 'tower_e_bastion', name: 'East Ember Bastion', x: 932, y: 360, r: 42, rangeBonus: 1.40 },
    ],
    stairs: [
      // each fan sits exactly in its courtyard corner, so both walls of the corner are reached
      // from anywhere on the steps (the corner stairs of every castle work this way)
      { id: 'stair_nw', x: 524, y: 184, w: 50, h: 50, ascendDir: 'up',   topPt: { x: 514, y: 168 }, botPt: { x: 564, y: 224 }, fan: { cx: 524, cy: 184, r: 50, a0: 0,              a1: Math.PI * 0.5 } },
      { id: 'stair_ne', x: 706, y: 184, w: 50, h: 50, ascendDir: 'up',   topPt: { x: 766, y: 168 }, botPt: { x: 716, y: 224 }, fan: { cx: 756, cy: 184, r: 50, a0: Math.PI * 0.5,  a1: Math.PI } },
      { id: 'stair_sw', x: 524, y: 486, w: 50, h: 50, ascendDir: 'down', topPt: { x: 514, y: 552 }, botPt: { x: 564, y: 496 }, fan: { cx: 524, cy: 536, r: 50, a0: -Math.PI * 0.5, a1: 0 } },
      { id: 'stair_se', x: 706, y: 486, w: 50, h: 50, ascendDir: 'down', topPt: { x: 766, y: 552 }, botPt: { x: 716, y: 496 }, fan: { cx: 756, cy: 536, r: 50, a0: Math.PI,        a1: Math.PI * 1.5 } },
      { id: 'stair_w',  x: 384, y: 386, w: 54, h: 54, ascendDir: 'left',  topPt: { x: 374, y: 456 }, botPt: { x: 427, y: 397 }, fan: { cx: 384, cy: 440, r: 54, a0: -Math.PI * 0.5, a1: 0 } },
      { id: 'stair_e',  x: 842, y: 280, w: 54, h: 54, ascendDir: 'right', topPt: { x: 906, y: 264 }, botPt: { x: 853, y: 323 }, fan: { cx: 896, cy: 280, r: 54, a0: Math.PI * 0.5,  a1: Math.PI } },
    ],
    segments: [
      {
        id: 'north_gate', name: 'North Caldera Gate', kind: 'gate', side: 'N', zoneGroup: 'N',
        x: 584, y: 110, w: 112, h: 76, maxHp: 980,
        approachDir: 'down',
        dockPoint: { x: 640, y: 78 },
        entryPoint: { x: 640, y: 202 },
        rampartPoint: { x: 640, y: 148 },
        hasTurrets: true,
      },
      {
        id: 'south_gate', name: 'South Ash Gate', kind: 'gate', side: 'S', zoneGroup: 'S',
        x: 584, y: 534, w: 112, h: 76, maxHp: 980,
        approachDir: 'up',
        dockPoint: { x: 640, y: 642 },
        entryPoint: { x: 640, y: 518 },
        rampartPoint: { x: 640, y: 572 },
        hasTurrets: true,
      },
    ],
    dockSlots: [
      { id: 'n_left',  side: 'N', zoneGroup: 'N', approachDir: 'down',  types: ['ladder', 'tower'], groundPt: { x: 526, y: 82 },  rampartPt: { x: 526, y: 148 }, segmentId: 'north_gate' },
      { id: 'n_right', side: 'N', zoneGroup: 'N', approachDir: 'down',  types: ['ladder', 'tower'], groundPt: { x: 754, y: 82 },  rampartPt: { x: 754, y: 148 }, segmentId: 'north_gate' },
      { id: 's_left',  side: 'S', zoneGroup: 'S', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 526, y: 638 }, rampartPt: { x: 526, y: 572 }, segmentId: 'south_gate' },
      { id: 's_right', side: 'S', zoneGroup: 'S', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 754, y: 638 }, rampartPt: { x: 754, y: 572 }, segmentId: 'south_gate' },
      { id: 'w_north', side: 'W', zoneGroup: 'W', approachDir: 'right', types: ['ladder'], groundPt: { x: 282, y: 264 }, rampartPt: { x: 348, y: 264 }, segmentId: 'west_wall' },
      { id: 'w_south', side: 'W', zoneGroup: 'W', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 282, y: 456 }, rampartPt: { x: 348, y: 456 }, segmentId: 'south_gate' },
      { id: 'e_north', side: 'E', zoneGroup: 'E', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 998, y: 264 }, rampartPt: { x: 932, y: 264 }, segmentId: 'north_gate' },
      { id: 'e_south', side: 'E', zoneGroup: 'E', approachDir: 'left',  types: ['ladder'], groundPt: { x: 998, y: 456 }, rampartPt: { x: 932, y: 456 }, segmentId: 'east_wall' },
    ],
    approachRoads: [
      { id: 'road_n',  side: 'N', spawnPt: { x: 640,  y: -44 }, targetSegment: 'north_gate', waypoints: [{ x: 640, y: -44 },  { x: 640, y: 54 },   { x: 640, y: 78 }] },
      { id: 'road_nw', side: 'N', spawnPt: { x: 400,  y: -44 }, targetSegment: 'north_gate', waypoints: [{ x: 400, y: -44 },  { x: 400, y: 54 },   { x: 526, y: 82 }] },
      { id: 'road_ne', side: 'N', spawnPt: { x: 880,  y: -44 }, targetSegment: 'north_gate', waypoints: [{ x: 880, y: -44 },  { x: 880, y: 54 },   { x: 754, y: 82 }] },
      { id: 'road_s',  side: 'S', spawnPt: { x: 640,  y: 774 }, targetSegment: 'south_gate', waypoints: [{ x: 640, y: 774 },  { x: 640, y: 664 },  { x: 640, y: 642 }] },
      { id: 'road_w',  side: 'W', spawnPt: { x: -52,  y: 360 }, targetSegment: 'west_wall',  waypoints: [{ x: -52, y: 360 },  { x: 180, y: 360 },  { x: 276, y: 264 }] },
      { id: 'road_e',  side: 'E', spawnPt: { x: 1332, y: 360 }, targetSegment: 'east_wall',  waypoints: [{ x: 1332, y: 360 }, { x: 1100, y: 360 }, { x: 1004, y: 456 }] },
    ],
    scenicTrees: [
      { x: 280, y: 178, count: 2 }, { x: 1000, y: 178, count: 2 },
      { x: 280, y: 540, count: 2 }, { x: 1000, y: 540, count: 2 },
      { x: 392, y: 152, count: 2 }, { x: 888, y: 568, count: 2 },
    ],
    cliffs: [],
  },

  frostmarch: {
    id: 'frostmarch',
    whole: true, // (js/wholeCastle.js)
    name: 'Frostmarch Bastion',
    subtitle: 'Frozen Plains · H-Shaped Citadel',
    description: 'Open snowfields on every side. Twin forward bastion wings carve deep North and South killing pockets where recessed horn-towers crossfire.',
    biome: 'frost',
    seed: 20261214,
    hudSafeTop: 46,
    hudSafeBottom: 58,
    outerRect: { x: 328, y: 128, w: 624, h: 464 },
    outerRects: [
      { x: 328, y: 128, w: 208, h: 464 },
      { x: 744, y: 128, w: 208, h: 464 },
      { x: 472, y: 208, w: 336, h: 304 },
    ],
    wallThickness: 64,
    courtyard: { x: 392, y: 192, w: 496, h: 336 },
    courtyardRects: [
      { x: 392, y: 192, w: 80,  h: 336 },
      { x: 808, y: 192, w: 80,  h: 336 },
      { x: 392, y: 272, w: 496, h: 176 },
    ],
    keep: { x: 584, y: 318, w: 112, h: 84, bannerX: 640, bannerY: 350, maxHp: 1190 },
    keepDoor: { x: 640, y: 416 },
    commanderStart: { x: 640, y: 428, layer: 0 },
    zoneNames: {
      courtyard: { name: 'Citadel Cloister',  shortName: 'CLOISTER' },
      wall_n:    { name: 'North Kill-Pocket', shortName: 'N KILL-POCKET' },
      wall_s:    { name: 'South Kill-Pocket', shortName: 'S KILL-POCKET' },
      wall_w:    { name: 'West Bastion Wing', shortName: 'WEST WING' },
      wall_e:    { name: 'East Bastion Wing', shortName: 'EAST WING' },
    },
    zoneLabelPts: {
      courtyard: { x: 640,  y: 424 },
      wall_n:    { x: 640,  y: 192 },
      wall_s:    { x: 640,  y: 528 },
      wall_w:    { x: 278,  y: 360 },
      wall_e:    { x: 1002, y: 360 },
    },
    ramparts: [
      { id: 'w_outer',    side: 'W', zoneGroup: 'W', x: 328, y: 128, w: 64,  h: 464 },
      { id: 'w_cap_n',    side: 'N', zoneGroup: 'W', x: 328, y: 128, w: 144, h: 64 },
      { id: 'w_cap_s',    side: 'S', zoneGroup: 'W', x: 328, y: 528, w: 144, h: 64 },
      { id: 'e_outer',    side: 'E', zoneGroup: 'E', x: 888, y: 128, w: 64,  h: 464 },
      { id: 'e_cap_n',    side: 'N', zoneGroup: 'E', x: 808, y: 128, w: 144, h: 64 },
      { id: 'e_cap_s',    side: 'S', zoneGroup: 'E', x: 808, y: 528, w: 144, h: 64 },
      { id: 'w_pocket_n', side: 'E', zoneGroup: 'N', x: 472, y: 128, w: 64,  h: 144 },
      { id: 'e_pocket_n', side: 'W', zoneGroup: 'N', x: 744, y: 128, w: 64,  h: 144 },
      { id: 'n_bridge',   side: 'N', zoneGroup: 'N', x: 472, y: 208, w: 336, h: 64 },
      { id: 'w_pocket_s', side: 'E', zoneGroup: 'S', x: 472, y: 448, w: 64,  h: 144 },
      { id: 'e_pocket_s', side: 'W', zoneGroup: 'S', x: 744, y: 448, w: 64,  h: 144 },
      { id: 's_bridge',   side: 'S', zoneGroup: 'S', x: 472, y: 448, w: 336, h: 64 },
    ],
    towers: [
      { id: 'tower_nw_horn', name: 'NW Horn Bastion', x: 504, y: 160, r: 38, rangeBonus: 1.42 },
      { id: 'tower_ne_horn', name: 'NE Horn Bastion', x: 776, y: 160, r: 38, rangeBonus: 1.42 },
      { id: 'tower_sw_horn', name: 'SW Horn Bastion', x: 504, y: 560, r: 38, rangeBonus: 1.42 },
      { id: 'tower_se_horn', name: 'SE Horn Bastion', x: 776, y: 560, r: 38, rangeBonus: 1.42 },
    ],
    stairs: [
      { id: 'stair_nw',  x: 392, y: 192, w: 56, h: 56, ascendDir: 'up',   topPt: { x: 378, y: 176 }, botPt: { x: 438, y: 238 }, fan: { cx: 392, cy: 192, r: 56, a0: 0,              a1: Math.PI * 0.5 } },
      { id: 'stair_sw',  x: 392, y: 472, w: 56, h: 56, ascendDir: 'down', topPt: { x: 378, y: 544 }, botPt: { x: 438, y: 482 }, fan: { cx: 392, cy: 528, r: 56, a0: -Math.PI * 0.5, a1: 0 } },
      { id: 'stair_ne',  x: 832, y: 192, w: 56, h: 56, ascendDir: 'up',   topPt: { x: 902, y: 176 }, botPt: { x: 842, y: 238 }, fan: { cx: 888, cy: 192, r: 56, a0: Math.PI * 0.5,  a1: Math.PI } },
      { id: 'stair_se',  x: 832, y: 472, w: 56, h: 56, ascendDir: 'down', topPt: { x: 902, y: 544 }, botPt: { x: 842, y: 482 }, fan: { cx: 888, cy: 528, r: 56, a0: Math.PI,        a1: Math.PI * 1.5 } },
      { id: 'stair_n_w', x: 512, y: 272, w: 72, h: 36, ascendDir: 'up',   topPt: { x: 548, y: 254 }, botPt: { x: 548, y: 316 }, fan: { cx: 548, cy: 272, r: 36, a0: 0,              a1: Math.PI } },
      { id: 'stair_n_e', x: 696, y: 272, w: 72, h: 36, ascendDir: 'up',   topPt: { x: 732, y: 254 }, botPt: { x: 732, y: 316 }, fan: { cx: 732, cy: 272, r: 36, a0: 0,              a1: Math.PI } },
      { id: 'stair_s_w', x: 512, y: 412, w: 72, h: 36, ascendDir: 'down', topPt: { x: 548, y: 466 }, botPt: { x: 548, y: 404 }, fan: { cx: 548, cy: 448, r: 36, a0: Math.PI,        a1: Math.PI * 2 } },
      { id: 'stair_s_e', x: 696, y: 412, w: 72, h: 36, ascendDir: 'down', topPt: { x: 732, y: 466 }, botPt: { x: 732, y: 404 }, fan: { cx: 732, cy: 448, r: 36, a0: Math.PI,        a1: Math.PI * 2 } },
    ],
    segments: [
      {
        id: 'north_gate', name: 'North Forecourt Gate', kind: 'gate', side: 'N', zoneGroup: 'N',
        x: 590, y: 206, w: 100, h: 68, maxHp: 900,
        approachDir: 'down',
        dockPoint: { x: 640, y: 174 },
        entryPoint: { x: 640, y: 288 },
        rampartPoint: { x: 640, y: 240 },
        hasTurrets: true,
      },
      {
        id: 'south_gate', name: 'South Forecourt Gate', kind: 'gate', side: 'S', zoneGroup: 'S',
        x: 590, y: 446, w: 100, h: 68, maxHp: 900,
        approachDir: 'up',
        dockPoint: { x: 640, y: 546 },
        entryPoint: { x: 640, y: 432 },
        rampartPoint: { x: 640, y: 480 },
        hasTurrets: true,
      },
      {
        id: 'west_gate', name: 'West Wing Gate', kind: 'gate', side: 'W', zoneGroup: 'W',
        x: 326, y: 312, w: 68, h: 96, maxHp: 880,
        approachDir: 'right',
        dockPoint: { x: 294, y: 360 },
        entryPoint: { x: 408, y: 360 },
        rampartPoint: { x: 360, y: 360 },
        hasTurrets: true,
      },
      {
        id: 'east_gate', name: 'East Wing Gate', kind: 'gate', side: 'E', zoneGroup: 'E',
        x: 886, y: 312, w: 68, h: 96, maxHp: 880,
        approachDir: 'left',
        dockPoint: { x: 986, y: 360 },
        entryPoint: { x: 872, y: 360 },
        rampartPoint: { x: 920, y: 360 },
        hasTurrets: true,
      },
    ],
    dockSlots: [
      { id: 'slot_n1', side: 'N', zoneGroup: 'W', approachDir: 'down',  types: ['ladder', 'tower'], groundPt: { x: 400, y: 92 },  rampartPt: { x: 400, y: 160 }, segmentId: 'north_gate' },
      { id: 'slot_n2', side: 'N', zoneGroup: 'E', approachDir: 'down',  types: ['ladder', 'tower'], groundPt: { x: 880, y: 92 },  rampartPt: { x: 880, y: 160 }, segmentId: 'north_gate' },
      { id: 'slot_s1', side: 'S', zoneGroup: 'W', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 400, y: 628 }, rampartPt: { x: 400, y: 560 }, segmentId: 'south_gate' },
      { id: 'slot_s2', side: 'S', zoneGroup: 'E', approachDir: 'up',    types: ['ladder', 'tower'], groundPt: { x: 880, y: 628 }, rampartPt: { x: 880, y: 560 }, segmentId: 'south_gate' },
      { id: 'slot_w1', side: 'W', zoneGroup: 'W', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 292, y: 236 }, rampartPt: { x: 360, y: 236 }, segmentId: 'west_gate' },
      { id: 'slot_w2', side: 'W', zoneGroup: 'W', approachDir: 'right', types: ['ladder', 'tower'], groundPt: { x: 292, y: 484 }, rampartPt: { x: 360, y: 484 }, segmentId: 'west_gate' },
      { id: 'slot_e1', side: 'E', zoneGroup: 'E', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 988, y: 236 }, rampartPt: { x: 920, y: 236 }, segmentId: 'east_gate' },
      { id: 'slot_e2', side: 'E', zoneGroup: 'E', approachDir: 'left',  types: ['ladder', 'tower'], groundPt: { x: 988, y: 484 }, rampartPt: { x: 920, y: 484 }, segmentId: 'east_gate' },
    ],
    approachRoads: [
      { id: 'road_n',       side: 'N', spawnPt: { x: 640,  y: -48 }, targetSegment: 'north_gate', waypoints: [{ x: 640, y: -48 },  { x: 640, y: 92 },  { x: 640, y: 174 }] },
      { id: 'road_n_flank', side: 'N', spawnPt: { x: 400,  y: -48 }, targetSegment: 'north_gate', waypoints: [{ x: 400, y: -48 },  { x: 400, y: 80 },  { x: 560, y: 108 }, { x: 640, y: 174 }] },
      { id: 'road_s',       side: 'S', spawnPt: { x: 640,  y: 774 }, targetSegment: 'south_gate', waypoints: [{ x: 640, y: 774 },  { x: 640, y: 632 }, { x: 640, y: 546 }] },
      { id: 'road_s_flank', side: 'S', spawnPt: { x: 880,  y: 774 }, targetSegment: 'south_gate', waypoints: [{ x: 880, y: 774 },  { x: 880, y: 642 }, { x: 720, y: 612 }, { x: 640, y: 546 }] },
      { id: 'road_w',       side: 'W', spawnPt: { x: -52,  y: 360 }, targetSegment: 'west_gate',  waypoints: [{ x: -52, y: 360 },  { x: 180, y: 360 }, { x: 294, y: 360 }] },
      { id: 'road_e',       side: 'E', spawnPt: { x: 1332, y: 360 }, targetSegment: 'east_gate',  waypoints: [{ x: 1332, y: 360 }, { x: 1100, y: 360 }, { x: 986, y: 360 }] },
    ],
    scenicTrees: [
      { x: 118,  y: 132, count: 5 }, { x: 176,  y: 568, count: 5 },
      { x: 242,  y: 214, count: 4 }, { x: 1146, y: 142, count: 5 },
      { x: 1094, y: 572, count: 5 }, { x: 1034, y: 492, count: 4 },
      { x: 264,  y: 504, count: 3 }, { x: 1020, y: 204, count: 3 },
    ],
    cliffs: [],
  },
  greyhorn: {
    id: 'greyhorn',
    whole: true, // (js/wholeCastle.js) the Long Wall and the citadel's front, not the wall between its two yards
    placesStand: true,
    name: 'Greyhorn Deep',
    subtitle: 'Mountain Gorge · Long Wall & Rock Citadel',
    description: 'A storm-lashed gorge sealed by a long curving wall. The Horn Tower stands on a walled platform in a citadel backed against the mountain, reached by a walled causeway or through the inner gate from the Deep.',
    biome: 'gorge',
    ambient: 'storm',
    seed: 20261402,
    hudSafeTop: 46,
    hudSafeBottom: 58,
    // Seen from behind: the enemy comes from the north across the open coomb (the whole top
    // third of the map is free ground). The Long Wall bows out across the gorge in five straight
    // runs; the steps between them hide behind four bastions.
    outerRect: { x: 80, y: 274, w: 1090, h: 366 },
    outerRects: [
      { x: 80,   y: 280, w: 390, h: 360 },   // the citadel: its north and east walls, the mountains close the rest
      { x: 470,  y: 322, w: 140, h: 288 },   // Long Wall run 1 + the Deep
      { x: 610,  y: 294, w: 140, h: 316 },   // run 2
      { x: 750,  y: 274, w: 140, h: 336 },   // run 3 (the Culvert)
      { x: 890,  y: 294, w: 140, h: 316 },   // run 4
      { x: 1030, y: 322, w: 140, h: 288 },   // run 5
    ],
    wallThickness: 56,
    courtyard: { x: 80, y: 330, w: 1090, h: 310 },
    courtyardRects: [
      // citadel yard (the inner ward), around the walled platform of the Horn Tower
      { x: 80,   y: 336, w: 334, h: 80,  zone: 'yard' },
      { x: 80,   y: 560, w: 334, h: 80,  zone: 'yard' },
      { x: 80,   y: 416, w: 95,  h: 144, zone: 'yard' },
      { x: 319,  y: 416, w: 95,  h: 144, zone: 'yard' },
      { x: 414,  y: 522, w: 56,  h: 88,  zone: 'yard' },    // inner gate passage, citadel <-> Deep
      { x: 470,  y: 378, w: 140, h: 232 },   // the Deep, under each wall run
      { x: 610,  y: 350, w: 140, h: 260 },
      { x: 750,  y: 330, w: 140, h: 280 },
      { x: 890,  y: 350, w: 140, h: 260 },
      { x: 1030, y: 378, w: 140, h: 232 },
    ],
    // the citadel yard can only be entered through its gates (or over its walls)
    innerWard: { x: 80, y: 336, w: 334, h: 304 },
    // the hold: the slender Horn Tower, standing on a square walled platform in the middle of
    // the citadel yard. The platform's wall-walk is reached only by its stairs (keepStairs); the
    // tower can only be struck from up there.
    keep: { id: 'horn', name: 'Horn Tower', shortName: 'HORN TOWER', style: 'horn', x: 225, y: 466, w: 44, h: 44, bannerX: 262, bannerY: 474, maxHp: 1125 },
    keepDoor: { x: 247, y: 606 },
    // its troops step out of the tower's own door, up on the platform, and take its stairs down
    keepMuster: { x: 247, y: 522, layer: 1 },
    keepPlatform: { x: 175, y: 416, w: 144, h: 144, faceH: 14 },
    towerDrumH: 20, // the citadel's towers stand tall (the turret and bastions override)
    // the citadel ring stands taller than the Long Wall: no walking between their wall-walks
    wallSteps: [{ x: 470, y0: 250, y1: 400 }],
    keepStairs: ['stair_keep', 'stair_keep_w'],
    // the stone causeway: a walled ramp up to the Citadel Gate, entered only at its foot
    causeway: {
      pts: [{ x: 378, y: 104 }, { x: 366, y: 150 }, { x: 330, y: 196 }, { x: 296, y: 228 }, { x: 290, y: 258 }, { x: 290, y: 300 }],
      halfWidth: 38, // its parapets line up with the Citadel Gate (76 px wide)
      wall: 8,
    },
    commanderStart: { x: 700, y: 440, layer: 0 },
    zoneNames: {
      courtyard: { name: 'The Deep',                shortName: 'THE DEEP' },
      yard:      { name: 'Citadel Yard',            shortName: 'CITADEL YARD' },
      wall_n:    { name: 'The Long Wall',           shortName: 'LONG WALL' },
      wall_w:    { name: 'Greyhorn Citadel',        shortName: 'CITADEL' },
      wall_e:    { name: 'Horn Tower Walls',        shortName: 'HORN TOWER' },
    },
    zoneLabelPts: {
      courtyard: { x: 700, y: 574 },
      yard:      { x: 127, y: 600 },
      wall_n:    { x: 820, y: 252 },
      wall_w:    { x: 275, y: 258 },
      wall_e:    { x: 247, y: 406 },
    },
    ramparts: [
      // the citadel: a north wall from the mountain to the Long Wall, and an east wall down to
      // the inner gate (the mountains close its west and south sides)
      { id: 'cit_n',  side: 'N', zoneGroup: 'W', runs: true, x: 80,   y: 280, w: 390, h: 56, faceH: 18 },
      { id: 'cit_e',  side: 'E', zoneGroup: 'W', stands: true, x: 414,  y: 280, w: 56,  h: 242 },
      // the Horn Tower's walled platform
      { id: 'kp_n', stands: true,   side: 'N', zoneGroup: 'E', x: 175,  y: 416, w: 144, h: 52 },
      { id: 'kp_s', stands: true,   side: 'S', zoneGroup: 'E', x: 175,  y: 508, w: 144, h: 52 },
      { id: 'kp_w', stands: true,   side: 'W', zoneGroup: 'E', x: 175,  y: 468, w: 52,  h: 40 },
      { id: 'kp_e', stands: true,   side: 'E', zoneGroup: 'E', x: 267,  y: 468, w: 52,  h: 40 },
      { id: 'lw_1',   side: 'N', zoneGroup: 'N', runs: true, x: 470,  y: 322, w: 140, h: 56, faceH: 12 },
      { id: 'lw_2',   side: 'N', zoneGroup: 'N', runs: true, x: 610,  y: 294, w: 140, h: 56, faceH: 12 },
      { id: 'lw_3',   side: 'N', zoneGroup: 'N', runs: true, x: 750,  y: 274, w: 140, h: 56, faceH: 12 },
      { id: 'lw_4',   side: 'N', zoneGroup: 'N', runs: true, x: 890,  y: 294, w: 140, h: 56, faceH: 12 },
      { id: 'lw_5',   side: 'N', zoneGroup: 'N', runs: true, x: 1030, y: 322, w: 140, h: 56, faceH: 12 },
    ],
    towers: [
      { id: 'tower_cit_nw', name: 'Citadel North-West', x: 112, y: 312, r: 42, rangeBonus: 1.40 },
      { id: 'tower_gate_w', name: 'Gate Tower West',    x: 218, y: 302, r: 34, rangeBonus: 1.45 },
      { id: 'tower_gate_e', name: 'Gate Tower East',    x: 362, y: 302, r: 34, rangeBonus: 1.45 },
      { id: 'tower_cit_ne', name: 'Citadel North-East', x: 438, y: 312, r: 40, rangeBonus: 1.40 },
      { id: 'tower_gate_turret', name: 'Inner Gate Turret', x: 442, y: 498, r: 24, rangeBonus: 1.25, drumH: 8 },
      { id: 'bastion_1',    name: 'First Bastion',      x: 610, y: 308, r: 28, rangeBonus: 1.35, drumH: 0 },
      { id: 'bastion_2',    name: 'Culvert Bastion W',  x: 750, y: 284, r: 26, rangeBonus: 1.35, drumH: 0 },
      { id: 'bastion_3',    name: 'Culvert Bastion E',  x: 890, y: 284, r: 26, rangeBonus: 1.35, drumH: 0 },
      { id: 'bastion_4',    name: 'Far Bastion',        x: 1030, y: 308, r: 28, rangeBonus: 1.35, drumH: 0 },
    ],
    stairs: [
      // the citadel walls: up to the north wall beside the north-west tower, and in the corner
      { id: 'stair_cit_nw', x: 150, y: 336, w: 68, h: 34, ascendDir: 'up',    topPt: { x: 184, y: 320 }, botPt: { x: 184, y: 380 }, fan: { cx: 184, cy: 336, r: 34, a0: 0, a1: Math.PI } },
      { id: 'stair_cit_ne', x: 364, y: 336, w: 50, h: 50, ascendDir: 'right', topPt: { x: 424, y: 352 }, botPt: { x: 380, y: 372 }, fan: { cx: 414, cy: 336, r: 50, a0: Math.PI * 0.5, a1: Math.PI } },
      // the Horn Tower platform: two stairs, at its bottom and on its left
      { id: 'stair_keep',   x: 217, y: 560, w: 60, h: 30, ascendDir: 'up',    topPt: { x: 247, y: 544 }, botPt: { x: 247, y: 598 }, fan: { cx: 247, cy: 560, r: 30, a0: 0, a1: Math.PI } },
      { id: 'stair_keep_w', x: 145, y: 458, w: 30, h: 60, ascendDir: 'right', topPt: { x: 191, y: 488 }, botPt: { x: 137, y: 488 }, fan: { cx: 175, cy: 488, r: 30, a0: Math.PI * 0.5, a1: Math.PI * 1.5 } },
      { id: 'stair_lw_2',  x: 642, y: 350, w: 76, h: 38, ascendDir: 'up', topPt: { x: 680, y: 334 }, botPt: { x: 680, y: 398 }, fan: { cx: 680, cy: 350, r: 38, a0: 0, a1: Math.PI } },
      { id: 'stair_lw_4',  x: 922, y: 350, w: 76, h: 38, ascendDir: 'up', topPt: { x: 960, y: 334 }, botPt: { x: 960, y: 398 }, fan: { cx: 960, cy: 350, r: 38, a0: 0, a1: Math.PI } },
    ],
    segments: [
      {
        id: 'citadel_gate', name: 'Citadel Gate', kind: 'gate', side: 'N', zoneGroup: 'W',
        x: 252, y: 278, w: 76, h: 60, maxHp: 1000,
        approachDir: 'down',
        dockPoint: { x: 290, y: 246 },
        entryPoint: { x: 290, y: 354 },
        rampartPoint: { x: 290, y: 306 },
        hasTurrets: false,
      },
      {
        // inner gate: struck from the Deep, opens the citadel yard
        // wooden: archers in the Deep can shoot it (arrows bite into timber, not stone)
        // timber: every blow does 1.5x damage (and no ram can reach it)
        id: 'inner_gate', name: 'Inner Gate', kind: 'gate', inner: true, wooden: true, dmgTakenMul: 1.5, side: 'E', zoneGroup: 'W',
        // at the foot of the east wall, between its turret and the mountain
        x: 414, y: 522, w: 56, h: 88, maxHp: 900,
        approachDir: 'left',
        dockPoint: { x: 496, y: 566 },
        entryPoint: { x: 392, y: 566 },
        rampartPoint: { x: 442, y: 494 },
        hasTurrets: false,
      },
      {
        id: 'wall_west', name: 'West Wall Run', kind: 'wall', side: 'N', zoneGroup: 'N',
        x: 500, y: 320, w: 80, h: 60, maxHp: 780,
        approachDir: 'down',
        dockPoint: { x: 540, y: 288 },
        entryPoint: { x: 540, y: 394 },
        rampartPoint: { x: 540, y: 350 },
      },
      {
        id: 'wall_second', name: 'Second Wall Run', kind: 'wall', side: 'N', zoneGroup: 'N',
        x: 640, y: 292, w: 80, h: 60, maxHp: 780,
        approachDir: 'down',
        dockPoint: { x: 680, y: 260 },
        entryPoint: { x: 680, y: 366 },
        rampartPoint: { x: 680, y: 322 },
      },
      {
        id: 'culvert', name: 'The Culvert', kind: 'wall', side: 'N', zoneGroup: 'N',
        x: 780, y: 272, w: 80, h: 60, maxHp: 585, // the river undercuts it: 25% weaker than the other runs
        approachDir: 'down',
        dockPoint: { x: 820, y: 240 },
        entryPoint: { x: 820, y: 346 },
        rampartPoint: { x: 820, y: 302 },
      },
      {
        id: 'wall_fourth', name: 'Fourth Wall Run', kind: 'wall', side: 'N', zoneGroup: 'N',
        x: 920, y: 292, w: 80, h: 60, maxHp: 780,
        approachDir: 'down',
        dockPoint: { x: 960, y: 260 },
        entryPoint: { x: 960, y: 366 },
        rampartPoint: { x: 960, y: 322 },
      },
      {
        id: 'wall_east', name: 'East Wall Run', kind: 'wall', side: 'N', zoneGroup: 'N',
        x: 1060, y: 320, w: 80, h: 60, maxHp: 780,
        approachDir: 'down',
        dockPoint: { x: 1100, y: 288 },
        entryPoint: { x: 1100, y: 394 },
        rampartPoint: { x: 1100, y: 350 },
      },
    ],
    dockSlots: [
      { id: 'cit_1', side: 'N', zoneGroup: 'W', approachDir: 'down', types: ['ladder', 'tower'], groundPt: { x: 168,  y: 250 }, rampartPt: { x: 168,  y: 298 }, segmentId: 'citadel_gate' },
      { id: 'lw_1',  side: 'N', zoneGroup: 'N', approachDir: 'down', types: ['ladder'], single: true, groundPt: { x: 500,  y: 292 }, rampartPt: { x: 500,  y: 340 }, segmentId: 'wall_west' },
      { id: 'lw_2',  side: 'N', zoneGroup: 'N', approachDir: 'down', types: ['ladder', 'tower'], groundPt: { x: 680,  y: 264 }, rampartPt: { x: 680,  y: 312 }, segmentId: 'culvert' },
      { id: 'lw_4',  side: 'N', zoneGroup: 'N', approachDir: 'down', types: ['ladder', 'tower'], groundPt: { x: 960,  y: 264 }, rampartPt: { x: 960,  y: 312 }, segmentId: 'culvert' },
      { id: 'lw_5',  side: 'N', zoneGroup: 'N', approachDir: 'down', types: ['ladder'], single: true, groundPt: { x: 1150, y: 292 }, rampartPt: { x: 1150, y: 340 }, segmentId: 'wall_east' },
      // inside: the citadel's east wall over the Deep, beside the inner gate. Ladders only, carried
      // in through a breach in the Long Wall (none is offered while the Long Wall stands)
      { id: 'cit_e', side: 'N', zoneGroup: 'W', approachDir: 'left', inner: true, types: ['ladder'], groundPt: { x: 494, y: 427 }, rampartPt: { x: 442, y: 427 }, segmentId: 'inner_gate' },
      // against the towers' fronts, onto their tops (each linked to the nearest wall that falls)
      { id: 'tw_cnw', side: 'N', zoneGroup: 'W', approachDir: 'down', types: ['ladder'], tower: 'tower_cit_nw', single: true, segmentId: 'citadel_gate' },
      { id: 'tw_gw',  side: 'N', zoneGroup: 'W', approachDir: 'down', types: ['ladder'], tower: 'tower_gate_w', segmentId: 'citadel_gate' },
      { id: 'tw_cne', side: 'N', zoneGroup: 'W', approachDir: 'down', types: ['ladder'], tower: 'tower_cit_ne', segmentId: 'citadel_gate' },
    ],
    approachRoads: [
      // the stone causeway starts where the track bends towards the gate (causewayFrom = waypoint index)
      { id: 'road_causeway', side: 'N', spawnPt: { x: 380,  y: -44 }, targetSegment: 'citadel_gate', causeway: true, causewayFrom: 1, waypoints: [{ x: 380, y: -44 }, { x: 378, y: 104 }, { x: 366, y: 150 }, { x: 330, y: 196 }, { x: 296, y: 228 }, { x: 290, y: 246 }] },
      { id: 'road_nw',       side: 'N', spawnPt: { x: -52,  y: 120 }, targetSegment: 'citadel_gate', waypoints: [{ x: -52, y: 120 },  { x: 200, y: 84 },  { x: 378, y: 104 }, { x: 366, y: 150 }, { x: 330, y: 196 }, { x: 296, y: 228 }, { x: 290, y: 246 }] },
      { id: 'road_n_west',   side: 'N', spawnPt: { x: 560,  y: -44 }, targetSegment: 'wall_west',    waypoints: [{ x: 560, y: -44 },  { x: 556, y: 140 }, { x: 540, y: 288 }] },
      { id: 'road_n',        side: 'N', spawnPt: { x: 740,  y: -44 }, targetSegment: 'culvert',      waypoints: [{ x: 740, y: -44 },  { x: 764, y: 120 }, { x: 820, y: 240 }] },
      { id: 'road_n_east',   side: 'N', spawnPt: { x: 1100, y: -44 }, targetSegment: 'wall_east',    waypoints: [{ x: 1100, y: -44 }, { x: 1100, y: 140 }, { x: 1100, y: 288 }] },
      { id: 'road_ne',       side: 'N', spawnPt: { x: 1332, y: 120 }, targetSegment: 'wall_east',    waypoints: [{ x: 1332, y: 120 }, { x: 1210, y: 160 }, { x: 1100, y: 288 }] },
    ],
    scenicTrees: [],
    // a shallow stream: wadeable everywhere (units slow down in it). It rises in the coomb,
    // passes under the Culvert, crosses the Deep and leaves through a cleft in the back rocks.
    stream: [
      { x: 900, y: -10 }, { x: 884, y: 70 }, { x: 856, y: 140 }, { x: 832, y: 205 }, { x: 820, y: 262 },
      { x: 820, y: 340 }, { x: 830, y: 420 }, { x: 850, y: 500 }, { x: 864, y: 570 }, { x: 872, y: 640 }, { x: 880, y: 730 },
    ],
    streamWidth: 20,
    streamSpeedMul: 0.75,
    // mountain walls of the gorge: impassable for everyone
    cliffs: [
      // the side mountains start level with the walls they close against
      { x: 0,    y: 280, w: 80,  h: 440, kind: 'mountain', edge: 'left' },
      { x: 1170, y: 322, w: 110, h: 398, kind: 'mountain', edge: 'right' },
      { x: 414,  y: 610, w: 756, h: 110, kind: 'mountain', edge: 'bottom' },
      { x: 80,   y: 640, w: 334, h: 80,  kind: 'mountain', edge: 'bottom' },
    ],
    // "battle-ready" opening garrison: archers lining the Long Wall, crossbows on the citadel
    // towers, shields and halberds behind the Culvert, the gates and the Horn Tower.
    garrison: [
      { type: 'defender_longbowman',  x: 500,  y: 340, layer: 1 },
      { type: 'defender_longbowman',  x: 660,  y: 312, layer: 1 },
      { type: 'defender_longbowman',  x: 720,  y: 312, layer: 1 },
      { type: 'defender_longbowman',  x: 780,  y: 292, layer: 1 },
      { type: 'defender_longbowman',  x: 860,  y: 292, layer: 1 },
      { type: 'defender_longbowman',  x: 920,  y: 312, layer: 1 },
      { type: 'defender_longbowman',  x: 1000, y: 312, layer: 1 },
      { type: 'defender_longbowman',  x: 1140, y: 340, layer: 1 },
      { type: 'defender_crossbowman', x: 218,  y: 302, layer: 1 },
      { type: 'defender_crossbowman', x: 362,  y: 302, layer: 1 },
      { type: 'defender_crossbowman', x: 112,  y: 312, layer: 1 },
      { type: 'defender_crossbowman', x: 438,  y: 312, layer: 1 },
      { type: 'defender_halberdier',  x: 820,  y: 302, layer: 1 },
      { type: 'defender_shieldbearer', x: 540, y: 350, layer: 1 },
      { type: 'defender_shieldbearer', x: 1100, y: 350, layer: 1 },
      { type: 'defender_shieldbearer', x: 168, y: 300, layer: 1 },
      { type: 'defender_shieldbearer', x: 790, y: 392, layer: 0 },
      { type: 'defender_shieldbearer', x: 290, y: 360, layer: 0 },
      { type: 'defender_crossbowman', x: 200,  y: 440, layer: 1 },
      { type: 'defender_crossbowman', x: 442,  y: 498, layer: 1 },
      { type: 'defender_halberdier',  x: 392,  y: 580, layer: 0 },
      { type: 'defender_mason',       x: 247,  y: 616, layer: 0 },
    ],
  },
};

/**
 * Speed multiplier for a ground unit at (x, y): units wading the shallow stream of a map
 * (castle.stream, a polyline) move at castle.streamSpeedMul; elsewhere 1. Cached on an 8px grid.
 */
/**
 * True at a step between wall-walks of different heights (castle.wallSteps: vertical lines where a
 * taller wall meets a lower one). Nobody walks across one on layer 1.
 */
export function inWallStep(castle, x, y, pad = 0) {
  for (const w of castle.wallSteps) {
    if (Math.abs(x - w.x) < 3 + pad && y >= w.y0 && y <= w.y1) return true;
  }
  return false;
}

/** The stairs that lead onto a hold's walled platform (Greyhorn Deep); empty when it has none. */
export function keepStairsOf(castle) {
  if (!castle.keepStairs) return [];
  return castle.keepStairs.map((id) => castle.stairs.find((s) => s.id === id)).filter(Boolean);
}
/** True on the walled platform around a hold (its wall-walk surrounds the hold). */
export function onKeepPlatform(castle, x, y, pad = 0) {
  const p = castle.keepPlatform;
  return !!p && x >= p.x - pad && x <= p.x + p.w + pad && y >= p.y - pad && y <= p.y + p.h + pad;
}
/**
 * True inside the parapet walls of a walled causeway (solid for invaders and engines). The
 * causeway is open only at its foot (before its first point); it ends inside the castle wall.
 */
export function inCausewayWall(castle, x, y, pad = 0) {
  const cw = castle.causeway;
  if (!cw) return false;
  const pts = cw.pts, far = cw.halfWidth + cw.wall + pad;
  const o = cw.box || (cw.box = { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) });
  if (x < o.x0 - far || x > o.x1 + far || y < o.y0 - far || y > o.y1 + far) return false;
  let best = Infinity;
  let bestI = 0;
  let bestT = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    const tr = ((x - a.x) * dx + (y - a.y) * dy) / l2;
    const t = Math.max(0, Math.min(1, tr));
    const d = Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
    if (d < best) { best = d; bestI = i; bestT = tr; }
  }
  if (bestI === 0 && bestT < 0) return false; // the open foot of the ramp
  if (bestI === pts.length - 2 && bestT > 1) return false; // its head runs into the gate
  return best >= cw.halfWidth - pad && best <= cw.halfWidth + cw.wall + pad;
}

// Inner gates that are currently shut (they stand open until attacked). Kept per castle so the
// static movement helpers below can see it; the simulation updates it every step.
const closedGates = new WeakMap();
export function setClosedGates(castle, segs) {
  if (segs && segs.length) closedGates.set(castle, segs);
  else closedGates.delete(castle);
}
/** The inner gates that are shut now. */
export const closedGatesOf = (castle) => closedGates.get(castle) || [];
export function inClosedGate(castle, x, y, pad = 0) {
  const segs = closedGates.get(castle);
  if (!segs) return false;
  for (const s of segs) if (x >= s.x - pad && x <= s.x + s.w + pad && y >= s.y - pad && y <= s.y + s.h + pad) return true;
  return false;
}

export function waterSpeedMul(castle, x, y) {
  if (!castle.stream) return 1;
  let grid = castle._waterGrid;
  if (!grid) {
    const C = 8, cols = Math.ceil(WORLD_W / C), rows = Math.ceil(WORLD_H / C);
    grid = new Uint8Array(cols * rows);
    const half = (castle.streamWidth || 20) * 0.5;
    const pts = castle.stream;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * C + C * 0.5, py = r * C + C * 0.5;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y;
          const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
          if (Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)) <= half) { grid[r * cols + c] = 1; break; }
        }
      }
    }
    Object.defineProperty(castle, '_waterGrid', { value: grid, enumerable: false });
  }
  const cols = Math.ceil(WORLD_W / 8);
  const c = Math.floor(x / 8), r = Math.floor(y / 8);
  if (c < 0 || r < 0 || c >= cols || r * cols + c >= grid.length) return 1;
  return grid[r * cols + c] ? (castle.streamSpeedMul ?? 0.75) : 1;
}

export const CASTLE_LIST = [CASTLES.stonekeep, CASTLES.ironcrag, CASTLES.riverwatch, CASTLES.emberhold, CASTLES.frostmarch, CASTLES.greyhorn];

/**
 * Every hold of a castle: the single Keep on most maps, or several (Greyhorn Deep has two).
 * Each hold is a solid rect with its own door, HP and treasury income; troops muster at the
 * door of whichever living hold is closest to their post.
 */
export function getKeeps(castle) {
  if (castle._keepList) return castle._keepList;
  const list = castle.keeps && castle.keeps.length
    ? castle.keeps
    : [{ id: 'keep', name: 'The Keep', shortName: 'KEEP', ...castle.keep, door: castle.keepDoor, muster: castle.keepMuster }];
  Object.defineProperty(castle, '_keepList', { value: list, enumerable: false });
  return list;
}

/**
 * Where a hold's new troops step out, and where the commander regroups: its door on the yard,
 * unless the hold names its own spot (`muster`: a tower door up on a platform). The door
 * itself stays the hold's foot on the yard, where it is attacked and repaired.
 */
export function musterPointOf(keepDef) {
  return keepDef.muster || { x: keepDef.door.x, y: keepDef.door.y, layer: 0 };
}

/** True when (x, y) lies inside any hold rect (grown by pad). */
export function pointInAnyKeep(castle, x, y, pad = 0) {
  const ks = getKeeps(castle);
  for (let i = 0; i < ks.length; i++) if (pointInRect(x, y, ks[i], pad)) return ks[i];
  return null;
}

/**
 * How far (x, y) is sideways from the nearest hold it stands beside (Infinity: not beside one).
 * A body stands up from its feet: in front of a hold, or behind it, it overlaps nothing; beside
 * it, it needs its own width.
 */
export function besideKeep(castle, x, y) {
  let s = Infinity;
  for (const k of getKeeps(castle)) if (y > k.y && y < k.y + k.h) s = Math.min(s, Math.max(k.x - x, x - k.x - k.w));
  return s;
}

/** The same up on a wall-walk: from (x, y) to its edge, on the nearer side (a breach in it is no edge). */
export function besideDrop(castle, x, y) {
  const on = [];
  for (const r of [...castle.ramparts, ...castle.stairs]) if (y >= r.y && y <= r.y + r.h) on.push([r.x, r.x + r.w]);
  for (const t of castle.towers) if (Math.abs(y - t.y) <= t.r) { const w = Math.sqrt(t.r * t.r - (y - t.y) ** 2); on.push([t.x - w, t.x + w]); }
  let a = x, b = x;
  for (let more = true; more;) {
    more = false;
    for (const [l, r] of on) if (l <= b && r >= a && (l < a || r > b)) { a = Math.min(a, l); b = Math.max(b, r); more = true; }
  }
  return Math.min(x - a, b - x);
}

const SIDE_META = {
  N: { name: 'North Wall', shortName: 'NORTH WALL' },
  S: { name: 'South Wall', shortName: 'SOUTH WALL' },
  W: { name: 'West Wall', shortName: 'WEST WALL' },
  E: { name: 'East Wall', shortName: 'EAST WALL' },
};

export function getOuterRects(castle) {
  return castle.outerRects || [castle.outerRect];
}

export function getCourtyardRects(castle) {
  return castle.courtyardRects || [castle.courtyard];
}

export function isInOuterFootprint(castle, x, y, pad = 0) {
  const rects = getOuterRects(castle);
  for (let i = 0; i < rects.length; i++) {
    if (pointInRect(x, y, rects[i], pad)) return true;
  }
  return false;
}

/** Height of a tower's drum: the face drawn below its circle where it stands over open ground. */
export function towerDrumH(castle, t) {
  return t.drumH ?? castle.towerDrumH ?? TOWER_FACE_H;
}

/** Height of the inner face drawn under the wall-walk whose courtyard-side edge is at (x, y). */
export function innerFaceH(castle, x, y) {
  let h = INNER_NORTH_FACE_H;
  for (const r of castle.ramparts) {
    if (r.faceH && x >= r.x && x <= r.x + r.w && Math.abs(y - (r.y + r.h)) <= 6) h = Math.max(h, r.faceH);
  }
  return h;
}

/**
 * Masonry a ground unit can't stand on although it lies in the courtyard area, as the art
 * draws it: the inner face under a north wall-walk (feet stop at its foot), and the drum
 * under a tower. `faces = false` skips the faces (a breach has knocked them down).
 */
export function inWallFoot(castle, x, y, pad = 0, faces = true) {
  if (faces) {
    if (!isInCourtyardArea(castle, x, y - INNER_NORTH_FACE_H, 0)) return true;
    for (const r of castle.ramparts) {
      if (r.faceH && x >= r.x && x <= r.x + r.w && y >= r.y + r.h && y < r.y + r.h + r.faceH) return true;
    }
    const p = castle.keepPlatform;
    if (p && p.faceH && x >= p.x && x <= p.x + p.w && y >= p.y + p.h && y < p.y + p.h + p.faceH) return true;
  }
  return inDrumFoot(castle, castle.towers, x, y, pad);
}
function inDrumFoot(castle, towers, x, y, pad) {
  for (const t of towers) {
    const r = t.r + pad;
    const dx = x - t.x;
    if (dx > r || dx < -r) continue;
    const cy = Math.min(Math.max(y, t.y), t.y + towerDrumH(castle, t));
    if (dx * dx + (y - cy) * (y - cy) <= r * r) return true;
  }
  return false;
}

/**
 * Is (x, y) in any of `rects`, each grown by the pads? Remembered for every 8 px cell that lies wholly in or
 * wholly out (a whole castle has many rects, and the bodies ask this all the time); worked out where an edge
 * runs through it. The memory sits on the list, which is made anew when the castle changes. `key`: one per set of pads.
 */
function inAnyOf(rects, key, x, y, padN, padS, padW, padE) {
  const cx = x >> 3, cy = y >> 3;
  let known = 3, at = 0, mem = null;
  if (cx >= 0 && cy >= 0 && cx < 160 && cy < 90) {
    mem = rects[key];
    if (!mem || mem.n !== rects.length) { mem = new Uint8Array(160 * 90); mem.n = rects.length; Object.defineProperty(rects, key, { value: mem, enumerable: false, configurable: true }); }
    at = cy * 160 + cx; known = mem[at];
    if (known === 0) {
      const x0 = cx * 8, y0 = cy * 8, x1 = x0 + 8, y1 = y0 + 8;
      known = 1;
      for (const r of rects) {
        const a = r.x - padW, b = r.x + r.w + padE, c = r.y - padN, d = r.y + r.h + padS;
        if (x0 >= a && x1 <= b && y0 >= c && y1 <= d) { known = 2; break; }
        if (x1 >= a && x0 <= b && y1 >= c && y0 <= d) known = 3;
      }
      mem[at] = known;
    }
  }
  if (known !== 3) return known === 2;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x - padW && x <= r.x + r.w + padE && y >= r.y - padN && y <= r.y + r.h + padS) return true;
  }
  return false;
}

export function isInCourtyardArea(castle, x, y, pad = 0) {
  const rects = getCourtyardRects(castle);
  if (pad === 0 && castle.whole) return inAnyOf(rects, '_in', x, y, 0, 0, 0, 0);
  for (let i = 0; i < rects.length; i++) {
    if (pointInRect(x, y, rects[i], pad)) return true;
  }
  return false;
}

/** Asymmetric outer-footprint hit test matching 2.5D vertical South masonry walls. */
export function isInOuterFootprintAsym(castle, x, y, padN = 0, padS = 0, padW = 0, padE = 0) {
  const rects = getOuterRects(castle);
  if (castle.whole && padS === 18 && (padW === 7 || padW === 8)) return inAnyOf(rects, padW === 7 ? '_foot' : '_apron', x, y, padN, padS, padW, padE); // (the two the bodies ask)
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x - padW && x <= r.x + r.w + padE && y >= r.y - padN && y <= r.y + r.h + padS) {
      return true;
    }
  }
  return false;
}

/** Capsule/cylinder footprint test matching each watchtower top rim plus its 2.5D south drum base. */
export function isInTowerFootprint(castle, x, y, pad = 0, padS = 0) {
  const towers = castle.towers;
  const drop = Math.max(0, padS - pad);
  for (let i = 0; i < towers.length; i++) {
    const t = towers[i];
    const rBase = t.r + pad;
    if (rBase <= 0) continue;
    const dx = x - t.x;
    const dy = y - t.y;
    if (dx * dx + dy * dy <= rBase * rBase) return true;
    if (drop > 0 && y >= t.y) {
      if (Math.abs(dx) <= rBase && y <= t.y + drop) return true;
      if (y > t.y + drop) {
        const dy2 = y - (t.y + drop);
        if (dx * dx + dy2 * dy2 <= rBase * rBase) return true;
      }
    }
  }
  return false;
}

function buildCastleZones(castle) {
  const zones = [];
  const c = castle.courtyard;
  const k = castle.keep;
  const courtRects = getCourtyardRects(castle);

  // Guard points evenly spread across the Layer-0 Courtyard around Keep & Gates
  const rawCourtPts = [
    { x: k.x + k.w * 0.5, y: c.y + 42 },
    { x: k.x + k.w * 0.5, y: c.y + c.h - 32 },
  ];
  for (const cr of courtRects) {
    rawCourtPts.push(
      { x: cr.x + 48, y: cr.y + cr.h * 0.5 },
      { x: cr.x + cr.w - 48, y: cr.y + cr.h * 0.5 },
      { x: cr.x + cr.w * 0.5, y: cr.y + 38 },
      { x: cr.x + cr.w * 0.5, y: cr.y + cr.h - 34 },
      { x: cr.x + 58, y: cr.y + 48 },
      { x: cr.x + cr.w - 58, y: cr.y + 48 },
      { x: cr.x + 58, y: cr.y + cr.h - 48 },
      { x: cr.x + cr.w - 58, y: cr.y + cr.h - 48 },
    );
  }
  for (const seg of castle.segments) {
    if (!seg.entryPoint) continue;
    const face = faceOf(seg);
    const dx = face === 'W' ? 22 : face === 'E' ? -22 : 0;
    const dy = face === 'N' ? 22 : face === 'S' ? -22 : 0;
    rawCourtPts.push({ x: seg.entryPoint.x + dx, y: seg.entryPoint.y + dy });
  }
  const courtGuardPts = rawCourtPts.filter((pt) => isOnCourtyardFloor(castle, pt.x, pt.y, 12));
  // A castle may split its ground floor into several zones (courtyardRects tagged `zone`);
  // untagged rects form the main 'courtyard' zone.
  const groundIds = ['courtyard', ...new Set(courtRects.map((r) => r.zone).filter(Boolean))];
  const split = groundIds.length > 1;
  for (const zid of groundIds) {
    const rects = split ? courtRects.filter((r) => (r.zone || 'courtyard') === zid) : courtRects;
    const inZone = (x, y, pad) => rects.some((r) => pointInRect(x, y, r, pad));
    const meta = castle.zoneNames?.[zid] || { name: 'Courtyard', shortName: 'COURTYARD' };
    const bx0 = Math.min(...rects.map((r) => r.x)), by0 = Math.min(...rects.map((r) => r.y));
    const bx1 = Math.max(...rects.map((r) => r.x + r.w)), by1 = Math.max(...rects.map((r) => r.y + r.h));
    const rect = split ? { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } : { x: c.x, y: c.y, w: c.w, h: c.h };
    const label = castle.zoneLabelPts?.[zid] || { x: k.x + k.w * 0.5, y: c.y + c.h - 24 };
    zones.push({
      id: zid,
      name: meta.name,
      shortName: meta.shortName,
      layer: 0,
      side: null,
      split,
      rect,
      rects,
      towers: [],
      towerIds: [],
      segmentIds: castle.segments.filter((s) => !split || (s.entryPoint && inZone(s.entryPoint.x, s.entryPoint.y, 24))).map((s) => s.id),
      dockSlotIds: [],
      labelPt: label,
      guardPts: split ? courtGuardPts.filter((pt) => inZone(pt.x, pt.y, 0)) : courtGuardPts,
    });
  }

  // Wall zones (North, South, West, East) supporting single or multi-segment compound ramparts
  for (const group of ['N', 'S', 'W', 'E']) {
    const rects = castle.ramparts.filter((r) => (r.zoneGroup || r.side) === group);
    if (!rects.length) continue;

    const minX = Math.min(...rects.map((r) => r.x));
    const minY = Math.min(...rects.map((r) => r.y));
    const maxX = Math.max(...rects.map((r) => r.x + r.w));
    const maxY = Math.max(...rects.map((r) => r.y + r.h));
    const bbox = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };

    const zid = `wall_${group.toLowerCase()}`;
    const meta = castle.zoneNames?.[zid] || SIDE_META[group] || { name: `${group} Wall`, shortName: `${group} WALL` };
    const towers = castle.towers.filter((t) => {
      const pad = t.r + 2;
      return rects.some((r) => pointInRect(t.x, t.y, r, pad));
    });
    const segs = castle.segments.filter((s) => (s.zoneGroup || s.side) === group);
    const slots = castle.dockSlots.filter((sl) => (sl.zoneGroup || sl.side) === group);

    const defaultLabelPt = group === 'N'
      ? { x: bbox.x + bbox.w * 0.5, y: bbox.y - 16 }
      : group === 'S'
        ? { x: bbox.x + bbox.w * 0.5, y: bbox.y - 12 }
        : group === 'W'
          ? { x: bbox.x - 48, y: bbox.y + bbox.h * 0.5 }
          : { x: bbox.x + bbox.w + 48, y: bbox.y + bbox.h * 0.5 };
    const labelPt = castle.zoneLabelPts?.[zid] || defaultLabelPt;

    const pts = [];
    const seen = new Set();
    const pushGuard = (gx, gy) => {
      const rx = Math.round(gx);
      const ry = Math.round(gy);
      const key = `${rx},${ry}`;
      if (seen.has(key)) return;
      if (!isOnRampartSurface(castle, rx, ry, null, 5)) return;
      seen.add(key);
      pts.push({ x: rx, y: ry });
    };

    for (const r of rects) {
      const horiz = r.w > r.h;
      const span = horiz ? r.w : r.h;
      const thick = horiz ? r.h : r.w;
      const marginEnd = Math.min(48, span * 0.25);
      const usable = Math.max(24, span - marginEnd * 2);
      const steps = Math.max(3, Math.round(usable / 54) + 1);
      const laneOffsets = thick >= 56 ? [-14, 14] : [0];
      for (let i = 0; i < steps; i++) {
        const f = steps === 1 ? 0.5 : i / (steps - 1);
        const laneOff = laneOffsets[i % laneOffsets.length];
        const gx = horiz ? r.x + marginEnd + f * usable : r.x + r.w * 0.5 + laneOff;
        const gy = horiz ? r.y + r.h * 0.5 + laneOff : r.y + marginEnd + f * usable;
        pushGuard(gx, gy);
      }
    }
    for (const seg of segs) {
      if (seg.rampartPoint) pushGuard(seg.rampartPoint.x, seg.rampartPoint.y);
    }
    for (const sl of slots) {
      if (sl.rampartPt) pushGuard(sl.rampartPt.x, sl.rampartPt.y);
    }

    // Prefer non-tower rampart tiles first so idle melee guards leave watchtowers open for archers
    pts.sort((a, b) => {
      const ta = getTowerBonusAt(castle, a.x, a.y).onTower ? 1 : 0;
      const tb = getTowerBonusAt(castle, b.x, b.y).onTower ? 1 : 0;
      return ta - tb;
    });

    zones.push({
      id: zid,
      name: meta.name,
      shortName: meta.shortName,
      layer: 1,
      side: group,
      rect: bbox,
      rects,
      towers,
      towerIds: towers.map((t) => t.id),
      segmentIds: segs.map((s) => s.id),
      dockSlotIds: slots.map((sl) => sl.id),
      labelPt,
      guardPts: pts,
    });
  }

  castle.zones = zones;
  castle.zoneById = new Map(zones.map((z) => [z.id, z]));
}

// ---------------------------------------------------------------- short strips fall with their wall
// A breakable stretch of wall reaches right to the next tower, wall end or other stretch when
// what would stand between is too short to hold anything (a ladder needs ~24 px): it comes
// down with it, rather than leaving a stub of wall-walk beside the breach.
const STUB_MAX = 32;
function absorbStubs(castle) {
  for (const seg of castle.segments) {
    if (seg.kind !== 'wall' || seg.inner) continue;
    const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
    const a0 = horiz ? seg.x : seg.y;
    const a1 = horiz ? seg.x + seg.w : seg.y + seg.h;
    const host = (castle.ramparts || []).filter((r) => (horiz ? r.w > r.h : r.h > r.w)
      && (horiz ? r.x < a1 && r.x + r.w > a0 && r.y <= seg.y + seg.h && r.y + r.h >= seg.y
        : r.y < a1 && r.y + r.h > a0 && r.x <= seg.x + seg.w && r.x + r.w >= seg.x));
    if (!host.length) continue;
    let lo = Math.min(...host.map((r) => (horiz ? r.x : r.y)));
    let hi = Math.max(...host.map((r) => (horiz ? r.x + r.w : r.y + r.h)));
    const line = horiz ? host[0].y + host[0].h / 2 : host[0].x + host[0].w / 2;
    const halfBand = (horiz ? host[0].h : host[0].w) / 2;
    for (const t of castle.towers) {
      // a tower standing over any of the wall's depth (a bastion on its corner, too)
      const d = Math.max(0, Math.abs((horiz ? t.y : t.x) - line) - halfBand);
      if (d >= t.r) continue;
      const half = Math.sqrt(t.r * t.r - d * d);
      const tc = horiz ? t.x : t.y;
      if (tc + half <= a0) lo = Math.max(lo, tc + half);
      if (tc - half >= a1) hi = Math.min(hi, tc - half);
    }
    for (const o of castle.segments) {
      if (o === seg || o.inner || o.approachDir !== seg.approachDir) continue;
      if (Math.abs((horiz ? o.y : o.x) - (horiz ? seg.y : seg.x)) > 40) continue;
      const o0 = horiz ? o.x : o.y;
      const o1 = horiz ? o.x + o.w : o.y + o.h;
      if (o1 <= a0) lo = Math.max(lo, o1);
      if (o0 >= a1) hi = Math.min(hi, o0);
    }
    const n0 = a0 - lo > 0 && a0 - lo < STUB_MAX ? Math.floor(lo) : a0;
    const n1 = hi - a1 > 0 && hi - a1 < STUB_MAX ? Math.ceil(hi) : a1;
    if (horiz) { seg.x = n0; seg.w = n1 - n0; } else { seg.y = n0; seg.h = n1 - n0; }
  }
}
// (a ladder against a round tower, see towerLadderAt)
const LADDER_RISE = 48;   // ground point to rampart point, as on a wall
const TOWER_LIP = 12;     // rampart point inside the tower's face
const TOWER_PAIR_R = 36;  // a tower this wide (radius) takes a pair of ladders
for (const c of CASTLE_LIST) placeTowerSlots(c);
for (const c of CASTLE_LIST) if (c.whole) makeWhole(c, inCausewayWall);
for (const c of CASTLE_LIST) if (!c.whole) absorbStubs(c);

for (const c of CASTLE_LIST) buildCastleZones(c);

// ---------------------------------------------------------------- ladder spots
// Every dock slot takes one siege tower OR two ladders: a ladder is narrow, so the slot
// holds two ladder spots along the wall (LADDER_GAP apart, centred on the slot when
// they fit). A spot must keep its foot on open ground outside the walls, its top on a
// rampart, clear of the corner towers and of the ram's spot at the wall's door; where a
// pair won't fit even squeezed, the slot keeps a single ladder spot at its centre.
const LADDER_GAP = 44;     // between a pair's two ladders
const LADDER_MIN_GAP = 30; // squeezed
const LADDER_SEARCH = 70;  // how far along the wall from the slot's centre a spot may sit
const LADDER_CLEAR = { tower: 18, ram: 44, edge: 10, other: 32 };

// a ladder against a round tower: its top a little inside the parapet, its foot the usual
// length out from the curved face, both at `o` px along the front
function towerLadderAt(t, slot, o) {
  const dv = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, left: { x: -1, y: 0 } }[slot.approachDir];
  const along = { x: Math.abs(dv.y), y: Math.abs(dv.x) };
  const back = Math.sqrt(Math.max(0, t.r * t.r - o * o));
  const rp = { x: t.x + along.x * o - dv.x * (back - TOWER_LIP), y: t.y + along.y * o - dv.y * (back - TOWER_LIP) };
  return { rp, gp: { x: rp.x - dv.x * LADDER_RISE, y: rp.y - dv.y * LADDER_RISE } };
}

/** Is (x, y) on or by a walled causeway (`pad` px past its parapets)? */
function nearCauseway(castle, x, y, pad) {
  const cw = castle.causeway;
  if (!cw) return false;
  for (let i = 0; i + 1 < cw.pts.length; i++) {
    const a = cw.pts[i];
    const b = cw.pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)) < cw.halfWidth + pad) return true;
  }
  return false;
}

function ladderSpotFits(castle, slot, gp, rp) {
  if (slot.tower) return towerSpotFits(castle, slot, gp, rp);
  const ramp = (castle.ramparts || []).find((r) => rp.x >= r.x + LADDER_CLEAR.edge && rp.x <= r.x + r.w - LADDER_CLEAR.edge
    && rp.y >= r.y && rp.y <= r.y + r.h)
    || (castle.ramparts || []).find((r) => rp.x >= r.x && rp.x <= r.x + r.w && rp.y >= r.y + LADDER_CLEAR.edge && rp.y <= r.y + r.h - LADDER_CLEAR.edge);
  if (!ramp) return false;
  // an outer slot's ladders stand outside the walls, an inner slot's in the courtyard
  if (slot.inner ? !isInCourtyardArea(castle, gp.x, gp.y, -LADDER_CLEAR.edge) : isInOuterFootprint(castle, gp.x, gp.y, 0)) return false;
  for (const t of castle.towers || []) {
    if (Math.hypot(gp.x - t.x, gp.y - t.y) < t.r + LADDER_CLEAR.tower) return false;
    if (Math.hypot(rp.x - t.x, rp.y - t.y) < t.r + 4) return false;
  }
  for (const seg of castle.segments || []) {
    if (seg.inner || !seg.dockPoint || (castle.whole && seg.id === slot.segmentId)) continue; // (there it is a ram or ladders: siegeDirector.js)
    if (Math.hypot(gp.x - seg.dockPoint.x, gp.y - seg.dockPoint.y) < LADDER_CLEAR.ram) return false;
  }
  return true;
}

function towerSpotFits(castle, slot, gp, rp) {
  const own = castle.towers.find((t) => t.id === slot.tower);
  if (!own || Math.hypot(rp.x - own.x, rp.y - own.y) > own.r - 8) return false;
  if (isInOuterFootprint(castle, gp.x, gp.y, 0) || nearCauseway(castle, gp.x, gp.y, 8)) return false;
  for (const t of castle.towers) if (Math.hypot(gp.x - t.x, gp.y - t.y) < t.r + LADDER_CLEAR.tower) return false;
  for (const seg of castle.segments || []) {
    if (seg.inner || !seg.dockPoint || (castle.whole && seg.id === slot.segmentId)) continue;
    if (Math.hypot(gp.x - seg.dockPoint.x, gp.y - seg.dockPoint.y) < LADDER_CLEAR.ram) return false;
  }
  return true;
}

/** A tower slot's centre ground and rampart points (the rest of the game reads them off the slot). */
function placeTowerSlots(castle) {
  for (const slot of castle.dockSlots || []) {
    if (!slot.tower) continue;
    const t = castle.towers.find((q) => q.id === slot.tower);
    const { gp, rp } = towerLadderAt(t, slot, 0);
    slot.groundPt = gp;
    slot.rampartPt = rp;
  }
}

function buildLadderSpots(castle) {
  const spots = [];
  for (const slot of castle.dockSlots) {
    if (!slot.types.includes('ladder')) continue;
    // along the wall: perpendicular to the way the engine faces it
    const along = slot.approachDir === 'up' || slot.approachDir === 'down' ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const tw = slot.tower ? castle.towers.find((t) => t.id === slot.tower) : null;
    const at = (o) => (tw ? towerLadderAt(tw, slot, o) : {
      gp: { x: slot.groundPt.x + along.x * o, y: slot.groundPt.y + along.y * o },
      rp: { x: slot.rampartPt.x + along.x * o, y: slot.rampartPt.y + along.y * o },
    });
    const clearOfOthers = (gp) => spots.every((sp) => sp.parentId === slot.id
      || Math.hypot(sp.groundPt.x - gp.x, sp.groundPt.y - gp.y) >= LADDER_CLEAR.other);
    const fits = (p) => ladderSpotFits(castle, slot, p.gp, p.rp) && clearOfOthers(p.gp);
    // every spot along the slot's stretch of wall that fits; the pair is the two nearest
    // the slot's centre that stand at least LADDER_MIN_GAP apart (preferring the full gap)
    // on one clear stretch. A slot with no room for two (on a ram's door, between towers)
    // takes a single ladder
    const ok = [];
    for (let o = -LADDER_SEARCH; o <= LADDER_SEARCH; o += 2) if (fits(at(o))) ok.push(o);
    const okSet = new Set(ok);
    let pair = null;
    let best = Infinity;
    for (const a of ok) {
      for (const b of ok) {
        if (b - a < LADDER_MIN_GAP) continue;
        // side by side on one clear stretch: never one each side of a ram's door or a tower
        let gapOk = true;
        for (let o = a; o <= b; o += 2) if (!okSet.has(o)) { gapOk = false; break; }
        if (!gapOk) continue;
        const cost = Math.abs(a + b) + Math.max(0, LADDER_GAP - (b - a)) * 2 + Math.max(0, b - a - LADDER_GAP) * 0.5;
        if (cost < best) { best = cost; pair = [at(a), at(b)]; }
      }
    }
    const single = ok.length ? at(ok.reduce((m, o) => (Math.abs(o) < Math.abs(m) ? o : m))) : null;
    // (a tower narrower than a pair of ladders takes one, on its front)
    // (and so does a slot marked single)
    if ((tw && tw.r < TOWER_PAIR_R) || slot.single) pair = null;
    const list = pair || [single || at(0)];
    list.forEach((p, i) => spots.push({
      ...slot, id: `${slot.id}~${pair ? 'ab'[i] : 'c'}`, parentId: slot.id, types: ['ladder'],
      groundPt: p.gp, rampartPt: p.rp,
    }));
  }
  castle.ladderSpots = spots;
  // a zone that owns a slot owns its ladder spots too
  for (const z of castle.zones || []) {
    if (!z.dockSlotIds) continue;
    for (const sp of spots) if (z.dockSlotIds.includes(sp.parentId)) z.dockSlotIds.push(sp.id);
  }
}

for (const c of CASTLE_LIST) buildLadderSpots(c);

/** All that is worked out from a castle's plan, for one made later (js/wholeCastle.js). */
/** A match's own copy of a castle that can fall whole: it changes under it. */
export function ownCopy(castle) {
  const { zones, zoneById, ladderSpots, ...rest } = castle, c = structuredClone(rest);
  buildCastleZones(c);
  buildLadderSpots(c);
  c.plan = { towers: c.towers, stairs: c.stairs, outerRects: c.outerRects, ramparts: c.ramparts.map((r) => ({ ...r })), courtyardRects: c.courtyardRects, zoneTowers: c.zones.map((z) => z.towerIds) };
  return c;
}

/** True when the castle splits its ground floor into several zones (Greyhorn Deep). */
/**
 * The ground zone a wall zone guards: the one on the inner side of its ramparts (on a map split
 * into courtyards, a wall between two of them belongs to the one inside it). Decided by a show
 * of hands of points along its walls, each looking past its rampart's inner face.
 */
export function groundZoneBelow(castle, wallZone) {
  if (!wallZone || wallZone.layer === 0) return wallZone;
  if (wallZone._ground !== undefined) return wallZone._ground;
  const votes = new Map();
  const IN = 20; // past the wall's inner face
  for (const r of castle.ramparts || []) {
    if (!wallZone.rects.some((q) => q.x < r.x + r.w && r.x < q.x + q.w && q.y < r.y + r.h && r.y < q.y + q.h)) continue;
    const horiz = r.side === 'N' || r.side === 'S';
    for (let f = 0.1; f < 1; f += 0.2) {
      const x = horiz ? r.x + r.w * f : (r.side === 'E' ? r.x - IN : r.x + r.w + IN);
      const y = horiz ? (r.side === 'N' ? r.y + r.h + IN : r.y - IN) : r.y + r.h * f;
      const z = getZoneAt(castle, x, y, 0);
      if (z) votes.set(z, (votes.get(z) || 0) + 1);
    }
  }
  let best = null;
  for (const [z, n] of votes) if (!best || n > votes.get(best)) best = z;
  wallZone._ground = best;
  return best;
}

export function hasSplitGround(castle) {
  return !!castle && !!castle.zones && castle.zones.filter((z) => z.layer === 0).length > 1;
}

export function getZoneById(castle, zoneId) {
  if (!castle || !zoneId) return null;
  if (castle.zoneById) return castle.zoneById.get(zoneId) || null;
  return (castle.zones || []).find((z) => z.id === zoneId) || null;
}

export function isPointInZone(castle, zone, x, y, pad = 6, breachedSet = null) {
  if (!castle || !zone) return false;
  if (zone.layer === 0) {
    if (zone.split) {
      if (!zone.rects.some((r) => pointInRect(x, y, r, pad))) {
        if (!breachedSet || !breachedSet.size) return false;
        for (const id of breachedSet) {
          const seg = castle.segments.find((s) => s.id === id);
          if (seg && zone.segmentIds.includes(id) && pointInRect(x, y, seg, pad)) return true;
        }
        return false;
      }
      return true;
    }
    if (isInCourtyardArea(castle, x, y, pad)) return true;
    if (breachedSet && breachedSet.size > 0) {
      for (const id of breachedSet) {
        const seg = castle.segments.find((s) => s.id === id);
        if (seg && pointInRect(x, y, seg, pad)) return true;
      }
    }
    return false;
  }
  const rects = zone.rects || [zone.rect];
  for (let i = 0; i < rects.length; i++) {
    if (pointInRect(x, y, rects[i], pad)) return true;
  }
  for (const t of zone.towers || []) {
    if (pointInCircle(x, y, t.x, t.y, t.r + pad)) return true;
  }
  return false;
}

export function getZoneAt(castle, x, y, layer, prevZoneId = null) {
  if (!castle || !castle.zones || !castle.zones.length) return null;
  if (layer === 0) {
    const ground = castle.zones.filter((z) => z.layer === 0);
    if (ground.length > 1) {
      for (const z of ground) if (z.rects.some((r) => pointInRect(x, y, r, 0))) return z;
      let best = null;
      let bestD = Infinity;
      for (const z of ground) {
        for (const r of z.rects) {
          const d = Math.hypot(x - Math.max(r.x, Math.min(r.x + r.w, x)), y - Math.max(r.y, Math.min(r.y + r.h, y)));
          if (d < bestD) { bestD = d; best = z; }
        }
      }
      if (best) return best;
    }
    return getZoneById(castle, 'courtyard') || castle.zones[0];
  }

  const wallZones = castle.zones.filter((z) => z.layer === 1);
  const matches = wallZones.filter((z) => isPointInZone(castle, z, x, y, 4));
  if (matches.length === 1) return matches[0];

  if (matches.length > 1) {
    if (castle.outerRects && !(castle.whole && castle.outerRects.filter((r) => r.yard).length === 1)) { // (one with a single yard is a plain square all the same)
      if (prevZoneId && matches.some((z) => z.id === prevZoneId)) {
        return matches.find((z) => z.id === prevZoneId);
      }
      let bestM = matches[0];
      let bestScore = Infinity;
      for (const z of matches) {
        for (const pt of (z.guardPts || [])) {
          const d = Math.hypot(x - pt.x, y - pt.y);
          if (d < bestScore) { bestScore = d; bestM = z; }
        }
      }
      return bestM;
    }

    const o = castle.outerRect;
    const dx = Math.min(Math.abs(x - o.x), Math.abs(o.x + o.w - x));
    const dy = Math.min(Math.abs(y - o.y), Math.abs(o.y + o.h - y));
    if (Math.abs(dx - dy) < 4 && prevZoneId) {
      const kept = matches.find((z) => z.id === prevZoneId);
      if (kept) return kept;
    }
    const wantHoriz = dx >= dy;
    const picked = matches.find((z) => (wantHoriz ? (z.side === 'N' || z.side === 'S') : (z.side === 'W' || z.side === 'E')));
    if (picked) return picked;
    return matches[0];
  }

  let best = wallZones[0];
  let bestD = Infinity;
  for (const z of wallZones) {
    for (const r of (z.rects || [z.rect])) {
      const cx = Math.max(r.x, Math.min(x, r.x + r.w));
      const cy = Math.max(r.y, Math.min(y, r.y + r.h));
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestD) { bestD = d; best = z; }
    }
  }
  return best;
}

export function getCastle(id) {
  return CASTLES[id] || CASTLES.stonekeep;
}

export function pointInRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function pointInCircle(x, y, cx, cy, rad) {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

export function getTowerBonusAt(castle, x, y) {
  for (const t of castle.towers) {
    if (pointInCircle(x, y, t.x, t.y, t.r - 4)) {
      return { onTower: true, towerId: t.id, towerName: t.name, rangeMult: t.timber ? 1 : t.rangeBonus }; // (timber stands no higher than the wall)
    }
  }
  return { onTower: false, towerId: null, towerName: null, rangeMult: 1.0 };
}

function pointInFan(x, y, f, pad = 2) {
  const dx = x - f.cx;
  const dy = y - f.cy;
  const d = Math.hypot(dx, dy);
  if (d > f.r + pad) return false;
  if (d <= 2) return true;
  // Signed distance inside the fan's two straight radial wall boundaries
  const side0 = -dx * Math.sin(f.a0) + dy * Math.cos(f.a0);
  const side1 = dx * Math.sin(f.a1) - dy * Math.cos(f.a1);
  const edgePad = Math.min(2, pad);
  const span = f.a1 - f.a0;
  if (span >= Math.PI - 0.05) {
    // 180-deg half-fan: single diameter plane along a0
    return side0 >= -edgePad;
  }
  return side0 >= -edgePad && side1 >= -edgePad;
}

function distPointToSeg(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

export function isOnStair(castle, x, y, pad = 6) {
  for (const s of castle.stairs) {
    if (s.fan ? pointInFan(x, y, s.fan, pad) : pointInRect(x, y, s, pad)) return s;
  }
  return null;
}

/**
 * Pure Layer-0 courtyard surface (excludes the solid Keep and overhanging
 * watchtower cylinder bases such as Ironcrag's North Great Bastion).
 */
// (Where a wall has come down is floor to the Commander only: he sees the castle with its `gaps`,
// sim/movement.js floorOf. His men hold the yard side of it, and the masons need it clear.)
function onFloor(castle, x, y) {
  for (const r of getCourtyardRects(castle)) if ((!r.ruin || castle.gaps) && pointInRect(x, y, r, 0)) return true;
  return !!castle.gaps && castle.gaps.some((r) => pointInRect(x, y, r, 0));
}
export function isOnCourtyardFloor(castle, x, y, margin = 8) {
  // the body stands up from the feet, so they may come half as close again to the wall
  // below them (a south wall) as to the others
  const down = margin * 0.5;
  const diag = margin * 0.72;
  const diagDown = Math.min(diag, down);
  if (!onFloor(castle, x, y)) return false;
  if (margin > 0 && !(onFloor(castle, x + margin, y) && onFloor(castle, x - margin, y) && onFloor(castle, x, y + down) && onFloor(castle, x, y - margin)
    && onFloor(castle, x + diag, y + diagDown) && onFloor(castle, x - diag, y + diagDown) && onFloor(castle, x + diag, y - diag) && onFloor(castle, x - diag, y - diag))) return false;
  if (castle.gaps && castle.gaps.some((r) => pointInRect(x, y, r, 0))) return true;
  if (pointInAnyKeep(castle, x, y, margin) || besideKeep(castle, x, y) < margin + 4) return false;
  // (where a bastion lies in ruins its foot in the yard is kept clear, like any gap)
  return !inWallFoot(castle, x, y, 1) && !(castle.fallen?.length && !castle.gaps && inDrumFoot(castle, castle.fallen, x, y, 1));
}

function rawOnRampart(castle, px, py) {
  for (let i = 0; i < castle.ramparts.length; i++) {
    if (pointInRect(px, py, castle.ramparts[i], 0)) return true;
  }
  for (let i = 0; i < castle.towers.length; i++) {
    const t = castle.towers[i];
    if (pointInCircle(px, py, t.x, t.y, t.r - 2)) return true;
  }
  return false;
}

/**
 * Pure Layer-1 walkable surface: watchtower inner decks (inset inside the
 * crenellated rim) and intact rampart bands (excluding breached holes).
 */
export function isOnRampartSurface(castle, x, y, breachedSet = null, margin = 5) {
  if (castle.wallSteps && inWallStep(castle, x, y, margin)) return false;
  const towerMargin = Math.max(margin + 1, 7);
  for (const t of castle.towers) {
    if (pointInCircle(x, y, t.x, t.y, t.r - towerMargin)) return true;
  }

  if (!rawOnRampart(castle, x, y)) return false;
  // the body stands up from the feet, so they may go right to the courtyard-side lip of a
  // wall-walk; only a south wall's bottom edge is a parapet to keep clear of
  const onSouth = castle.ramparts.some((r) => r.side === 'S' && pointInRect(x, y, r, 0));
  const down = onSouth ? margin : Math.min(margin, 1);
  const diag = margin * 0.72;
  const diagDown = Math.min(diag, down);
  if (margin > 0 && !(rawOnRampart(castle, x + margin, y) && rawOnRampart(castle, x - margin, y) && rawOnRampart(castle, x, y + down) && rawOnRampart(castle, x, y - margin)
    && rawOnRampart(castle, x + diag, y + diagDown) && rawOnRampart(castle, x - diag, y + diagDown) && rawOnRampart(castle, x + diag, y - diag) && rawOnRampart(castle, x - diag, y - diag))) return false;

  if (breachedSet && breachedSet.size > 0) {
    // a breach cuts the wall-walk across its whole depth (lip included); only the stubs the
    // art leaves standing at its ends stay walkable, and a body keeps to them as it keeps to
    // any other edge of the wall-walk (it stood over the drawn rubble)
    for (const seg of castle.segments) {
      if (breachedSet.has(seg.id) && inBreachCut(seg, x, y, margin)) return false;
    }
  }
  return true;
}

/**
 * Wall left standing at each end of a breached segment, along its length (from its top or
 * left end, then from the other end), px. The one source for the art's broken stubs, the
 * wall-walk's cut and the ground passage through the gap, so all three show the same opening.
 */
// The broken stubs a breach leaves at its two ends ([start, end] along the wall), which also
// bound the walkable gap. A segment that runs out to an outer corner of the castle
// (`openEnd: 'start' | 'end'`) leaves no stub there: the corner is gone with the wall.
export function breachInsets(seg) {
  if (seg.ins) return seg.ins; // (a whole castle's: no stub where the next stretch is gone too)
  const ins = seg.approachDir === 'up' || seg.approachDir === 'down' ? [8, 8] : [18, 6];
  if (seg.openEnd === 'start') ins[0] = 0;
  if (seg.openEnd === 'end') ins[1] = 0;
  return ins;
}

/** Is (x, y) in the part of a breached segment's wall-walk the breach took away? (`keep`: px a body keeps from the broken edge) */
export function inBreachCut(seg, x, y, keep = 0) {
  if (seg.corner) return seg.corner.foot.some((r) => pointInRect(x, y, r, keep)); // (a whole castle's corner: its tower and the wall that goes down with it)
  const [a, b] = breachInsets(seg);
  if (seg.approachDir === 'up' || seg.approachDir === 'down') {
    return x >= seg.x + a - keep && x <= seg.x + seg.w - b + keep && y >= seg.y - 4 && y <= seg.y + seg.h + 4;
  }
  return y >= seg.y + a - keep && y <= seg.y + seg.h - b + keep && x >= seg.x - 4 && x <= seg.x + seg.w + 4;
}

/** A box round all of a stair and its landings: outside it nobody is on it. */
function stairReach(s) {
  const xs = [s.x, s.x + s.w, s.topPt.x, s.botPt.x], ys = [s.y, s.y + s.h, s.topPt.y, s.botPt.y];
  if (s.fan) { xs.push(s.fan.cx - s.fan.r, s.fan.cx + s.fan.r); ys.push(s.fan.cy - s.fan.r, s.fan.cy + s.fan.r); }
  const o = { x0: Math.min(...xs) - 20, x1: Math.max(...xs) + 20, y0: Math.min(...ys) - 20, y1: Math.max(...ys) + 20 };
  Object.defineProperty(s, 'reach', { value: o, enumerable: false });
  return o;
}

/**
 * Returns the staircase corridor covering (x, y), including tight top/bottom
 * landing connectors to topPt and botPt so layer transitions have zero seams.
 */
export function getStairCorridorAt(castle, x, y) {
  for (const s of castle.stairs) {
    const o = s.reach || stairReach(s);
    if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) continue; // (nowhere near it, as nearly everybody is)
    if (s.fan) {
      const f = s.fan;
      if (pointInFan(x, y, f, 3)) return s;
      // Bridge wall-flush straight edges of the fan so any edge touching a wall
      // transitions smoothly into/out of the adjacent rampart without a deadband
      // (while guarding against overhanging watchtower rims - unless the tower itself
      // bulges over that edge: then its rim is the landing beside the steps).
      const rimTower = castle.towers.find(
        (t) => pointInCircle(x, y, t.x, t.y, t.r - 4) && !pointInCircle(x, y, t.x, t.y, t.r - 7),
      );
      {
        const dx = x - f.cx;
        const dy = y - f.cy;
        const hitsEdge = (ang, sign) => {
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          if (rimTower && distPointToSeg(rimTower.x, rimTower.y, f.cx, f.cy, f.cx + ca * f.r, f.cy + sa * f.r) > rimTower.r) return false;
          const along = dx * ca + dy * sa;
          const side = sign * (-dx * sa + dy * ca);
          if (along < -3 || along > f.r - 1 || side < -9 || side > 2) return false;
          const cl = Math.max(4, Math.min(f.r - 4, along));
          const px = f.cx + ca * cl + sign * sa * 7;
          const py = f.cy + sa * cl - sign * ca * 7;
          return isOnRampartSurface(castle, px, py, null, 5);
        };
        if (f.a1 - f.a0 >= Math.PI - 0.05) {
          const along = dx * Math.cos(f.a0) + dy * Math.sin(f.a0);
          const side = -dx * Math.sin(f.a0) + dy * Math.cos(f.a0);
          if (!rimTower && Math.abs(along) <= f.r - 4 && side >= -9 && side <= 2) return s;
        } else {
          if (hitsEdge(f.a0, 1) || hitsEdge(f.a1, -1)) return s;
        }
      }
      if (distPointToSeg(x, y, f.cx, f.cy, s.topPt.x, s.topPt.y) <= 13) return s;
      if (Math.hypot(x - s.botPt.x, y - s.botPt.y) <= 14) return s;
      continue;
    }
    if (pointInRect(x, y, s, 2)) return s;

    if (s.ascendDir === 'up' || s.ascendDir === 'down') {
      const cx = s.x + s.w * 0.5;
      const highY = s.ascendDir === 'up' ? s.y : s.y + s.h;
      const lowY = s.ascendDir === 'up' ? s.y + s.h : s.y;

      const tMinX = Math.min(cx, s.topPt.x) - 10;
      const tMaxX = Math.max(cx, s.topPt.x) + 10;
      const tMinY = Math.min(highY, s.topPt.y) - 8;
      const tMaxY = Math.max(highY, s.topPt.y) + 8;
      if (x >= tMinX && x <= tMaxX && y >= tMinY && y <= tMaxY) return s;

      const bMinX = Math.min(cx, s.botPt.x) - 10;
      const bMaxX = Math.max(cx, s.botPt.x) + 10;
      const bMinY = Math.min(lowY, s.botPt.y) - 12;
      const bMaxY = Math.max(lowY, s.botPt.y) + 12;
      if (x >= bMinX && x <= bMaxX && y >= bMinY && y <= bMaxY) return s;
      continue;
    }

    const cy = s.y + s.h * 0.5;
    const highX = s.ascendDir === 'left' ? s.x : s.x + s.w;
    const lowX = s.ascendDir === 'left' ? s.x + s.w : s.x;

    // Top landing connector (high end <-> topPt)
    const tMinX = Math.min(highX, s.topPt.x) - 8;
    const tMaxX = Math.max(highX, s.topPt.x) + 8;
    const tMinY = Math.min(cy, s.topPt.y) - 10;
    const tMaxY = Math.max(cy, s.topPt.y) + 10;
    if (x >= tMinX && x <= tMaxX && y >= tMinY && y <= tMaxY) return s;

    // Bottom landing connector (low end <-> botPt)
    const bMinX = Math.min(lowX, s.botPt.x) - 8;
    const bMaxX = Math.max(lowX, s.botPt.x) + 8;
    const bMinY = Math.min(cy, s.botPt.y) - 12;
    const bMaxY = Math.max(cy, s.botPt.y) + 12;
    if (x >= bMinX && x <= bMaxX && y >= bMinY && y <= bMaxY) return s;
  }
  return null;
}

function stairProgress(s, x, y) {
  if (s.fan) {
    const f = s.fan;
    const dx = x - f.cx;
    const dy = y - f.cy;
    const side0 = -dx * Math.sin(f.a0) + dy * Math.cos(f.a0);
    if (f.a1 - f.a0 >= Math.PI - 0.05) {
      return Math.max(0, Math.min(1, 1 - Math.max(0, side0) / Math.max(1, f.r)));
    }
    const side1 = dx * Math.sin(f.a1) - dy * Math.cos(f.a1);
    if (side0 <= 0 || side1 <= 0) return 1;
    return Math.max(0, Math.min(1, 1 - Math.hypot(dx, dy) / Math.max(1, f.r)));
  }
  if (s.ascendDir === 'up' || s.ascendDir === 'down') {
    const t = Math.max(0, Math.min(1, (y - s.y) / Math.max(1, s.h)));
    return s.ascendDir === 'up' ? (1 - t) : t;
  }
  const t = Math.max(0, Math.min(1, (x - s.x) / Math.max(1, s.w)));
  return s.ascendDir === 'left' ? (1 - t) : t;
}

/**
 * Checks whether (x, y) is a valid walkable position for a defender on the given layer.
 * Layer 0 = Courtyard + Staircases (unless allowStairs is false).
 * Layer 1 = Ramparts + Watchtowers + Staircases (excluding collapsed wall breaches).
 */
export function isWalkableForDefender(castle, x, y, layer, breachedSet = null, margin = null, allowStairs = true) {
  const m = margin !== null ? margin : (layer === 1 ? 5 : 8);
  if (allowStairs && getStairCorridorAt(castle, x, y)) return true;
  if (layer === 0) return isOnCourtyardFloor(castle, x, y, m);
  return isOnRampartSurface(castle, x, y, breachedSet, m);
}

/**
 * Smoothly resolves defender/commander movement across Courtyard (layer 0),
 * Staircases (portal corridors), and Ramparts/Towers (layer 1) with wall sliding.
 * Guarantees a unit never drops through a tower floor or gets trapped in a dead margin.
 */
export function resolveDefenderMovement(castle, x, y, layer, nx, ny, breachedSet = null) {
  let outX = x;
  let outY = y;
  let outLayer = layer;

  const canStep = (fromX, fromY, tx, ty, curLayer) => {
    if (curLayer === 0 && inClosedGate(castle, tx, ty, 2) && !inClosedGate(castle, fromX, fromY, 2)) return -1;
    const onStairNow = getStairCorridorAt(castle, fromX, fromY);
    const stairAtTarget = getStairCorridorAt(castle, tx, ty);

    if (curLayer === 1) {
      if (onStairNow && isOnCourtyardFloor(castle, tx, ty, 8)
          && (onStairNow.fan || !stairAtTarget || stairProgress(onStairNow, tx, ty) <= 0.5)) {
        return 0;
      }
      if (isOnRampartSurface(castle, tx, ty, breachedSet, 5)) return 1;
      if (stairAtTarget) return 1;
      if (onStairNow && isOnCourtyardFloor(castle, tx, ty, 8)) return 0;
      return -1;
    }

    if (onStairNow && isOnRampartSurface(castle, tx, ty, breachedSet, 5)
        && (onStairNow.fan || !stairAtTarget || stairProgress(onStairNow, tx, ty) >= 0.5)) {
      return 1;
    }
    if (isOnCourtyardFloor(castle, tx, ty, 8)) return 0;
    if (stairAtTarget) return 0;
    if (onStairNow && isOnRampartSurface(castle, tx, ty, breachedSet, 5)) return 1;
    return -1;
  };

  const res = canStep(x, y, nx, ny, layer);
  if (res !== -1) {
    outX = nx; outY = ny; outLayer = res;
  } else {
    const resX = canStep(x, y, nx, y, layer);
    if (resX !== -1) { outX = nx; outLayer = resX; }
    const resY = canStep(outX, y, outX, ny, outLayer);
    if (resY !== -1) { outY = ny; outLayer = resY; }
  }

  // Emergency escape valve if the starting point became invalid (e.g. a wall breach
  // opened right beneath a unit) and normal sliding could not move.
  if (outX === x && outY === y && !isWalkableForDefender(castle, x, y, layer, breachedSet, layer === 1 ? 5 : 8)) {
    const esc = (tx, ty) => isWalkableForDefender(castle, tx, ty, layer, breachedSet, 4);
    if (esc(nx, ny)) { outX = nx; outY = ny; }
    else if (esc(nx, y)) { outX = nx; }
    else if (esc(x, ny)) { outY = ny; }
  }

  // Visual mid-stair elevation sync only when strictly on stair steps outside both decks.
  const st = getStairCorridorAt(castle, outX, outY);
  if (st) {
    const onRamp = isOnRampartSurface(castle, outX, outY, breachedSet, 5);
    const onCourt = isOnCourtyardFloor(castle, outX, outY, 8);
    if (!onRamp && !onCourt) {
      const p = stairProgress(st, outX, outY);
      if (p >= 0.6) outLayer = 1;
      else if (p <= 0.4 && !getTowerBonusAt(castle, outX, outY).onTower) outLayer = 0;
    }
  }

  return { x: outX, y: outY, layer: outLayer };
}

/**
 * Finds the nearest staircase portal to a target point (useful for routing newly
 * recruited defenders from Keep Door (layer 0) up to a Rampart post (layer 1)).
 */
export function getNearestStair(castle, targetX, targetY) {
  let best = castle.stairs[0];
  let bestD = Infinity;
  for (const s of castle.stairs) {
    const dx = s.topPt.x - targetX;
    const dy = s.topPt.y - targetY;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}
