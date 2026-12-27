// js/orkArt.js
// Metadata and projectiles for the Ork Horde (units are rendered by js/woodcutArt.js,
// js/goblinArt.js, js/orkWarriorArt.js, js/trollGiantArt.js; siege engines by js/siegeEngineArt.js).

export const ORK_UNIT_TYPES = {
  ork_night_goblin:  { id: 'ork_night_goblin',  name: 'Night Goblin',      faction: 'ork', hitPhase: 0.45, baseScale: 0.84, barY: -28, barW: 13 },
  ork_forest_goblin: { id: 'ork_forest_goblin', name: 'Forest Goblin',     faction: 'ork', hitPhase: 0.62, baseScale: 0.84, barY: -30, barW: 13 },
  ork_savage:        { id: 'ork_savage',        name: 'Savage Ork',        faction: 'ork', hitPhase: 0.42, baseScale: 1.02, barY: -38, barW: 18 },
  ork_black:         { id: 'ork_black',         name: 'Black Ork',         faction: 'ork', hitPhase: 0.55, baseScale: 1.12, barY: -46, barW: 22 },
  ork_troll:         { id: 'ork_troll',         name: 'Troll',             faction: 'ork', hitPhase: 0.58, baseScale: 1.50, barY: -68, barW: 28 },
  ork_giant:         { id: 'ork_giant',         name: 'Giant',             faction: 'ork', hitPhase: 0.60, baseScale: 2.20, barY: -124, barW: 42 },
  ork_shaman:        { id: 'ork_shaman',        name: 'Ork Shaman',        faction: 'ork', hitPhase: 0.60, baseScale: 1.00, barY: -42, barW: 16 },
  ork_cave_goblin:   { id: 'ork_cave_goblin',   name: 'Cave Goblin',       faction: 'ork', hitPhase: 0.40, baseScale: 0.80, barY: -26, barW: 13 },
  ork_wolf_rider:    { id: 'ork_wolf_rider',    name: 'Goblin Wolf Rider', faction: 'ork', hitPhase: 0.50, baseScale: 1.00, barY: -38, barW: 20 },
  ork_mason:         { id: 'ork_mason',         name: 'Scrap Mason',       faction: 'ork', hitPhase: 0.45, baseScale: 1.00, barY: -38, barW: 18 }, // (garrison only)
  ork_boyz:          { id: 'ork_boyz',          name: 'Orc Boyz',          faction: 'ork', hitPhase: 0.48, baseScale: 1.06, barY: -38, barW: 18 },
};

export function isOrkType(type) {
  return !!ORK_UNIT_TYPES[type];
}

const TAU = Math.PI * 2;

/** Shaman green bolt: a sputtering orb of raw green power with a smoky tail. */
export function drawOrkProjectile(ctx, kind, x, y, vx, vy, z = 0, opts = {}) {
  const t = opts.time || 0;
  const ang = Math.atan2(vy, vx);
  ctx.save();
  ctx.fillStyle = 'rgba(30, 60, 20, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 5, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.translate(x, y - z);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= 4; i++) {
    ctx.fillStyle = `rgba(110, 230, 70, ${(0.22 - i * 0.04).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-Math.cos(ang) * i * 3.2, -Math.sin(ang) * i * 3.2, 4.2 - i * 0.6, 0, TAU);
    ctx.fill();
  }
  const r = 5 + Math.sin(t * 30) * 0.8;
  const grad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, r + 3);
  grad.addColorStop(0, 'rgba(235, 255, 210, 1)');
  grad.addColorStop(0.4, 'rgba(130, 240, 80, 0.85)');
  grad.addColorStop(1, 'rgba(60, 180, 40, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r + 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}
