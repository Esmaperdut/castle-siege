// js/orkArt.js
// Procedural Canvas 2D art for the Ork Horde: 7 animated units, 3 crude siege engines,
// and the shaman's green bolt. Same conventions as unitArt.js / siegeArt.js:
// units are anchored at their feet, facing = 1 (right) / -1 (left); engines are drawn
// so +X points at the wall (dir) and share the human engines' footprint dimensions so
// docking, bridges and ram strikes line up with the castle geometry.

export const ORK_UNIT_TYPES = {
  ork_night_goblin:  { id: 'ork_night_goblin',  name: 'Night Goblin',  faction: 'ork', hitPhase: 0.45, baseScale: 0.84, barY: -28, barW: 13 },
  ork_forest_goblin: { id: 'ork_forest_goblin', name: 'Forest Goblin', faction: 'ork', hitPhase: 0.62, baseScale: 0.84, barY: -30, barW: 13 },
  ork_savage:        { id: 'ork_savage',        name: 'Savage Ork',    faction: 'ork', hitPhase: 0.42, baseScale: 1.12, barY: -38, barW: 18 },
  ork_black:         { id: 'ork_black',         name: 'Black Ork',     faction: 'ork', hitPhase: 0.55, baseScale: 1.20, barY: -42, barW: 22 },
  ork_troll:         { id: 'ork_troll',         name: 'Troll',         faction: 'ork', hitPhase: 0.58, baseScale: 1.50, barY: -50, barW: 28 },
  ork_giant:         { id: 'ork_giant',         name: 'Giant',         faction: 'ork', hitPhase: 0.60, baseScale: 2.20, barY: -84, barW: 42 },
  ork_shaman:        { id: 'ork_shaman',        name: 'Ork Shaman',    faction: 'ork', hitPhase: 0.60, baseScale: 1.06, barY: -42, barW: 16 },
};

export function isOrkType(type) {
  return !!ORK_UNIT_TYPES[type];
}

const INK = '#1c1710';
const TAU = Math.PI * 2;

function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInCubic(t) { return t * t * t; }

// ------------------------------------------------------------------ primitives
function blob(ctx, x, y, rx, ry, fill, lw = 1.4, rot = 0) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

/** Outlined thick round-capped stroke: arms, legs, hafts. */
function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2.2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function poly(ctx, pts, fill, lw = 1.3) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function shadow(ctx, rx, ry, a = 0.28) {
  ctx.fillStyle = `rgba(20, 16, 10, ${a})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function feet(ctx, stride, spread, rx, ry, color, lift = 1.4) {
  const lx = -spread + stride * spread * 0.95;
  const rxp = spread - stride * spread * 0.95;
  const ly = -1.4 - Math.max(0, stride) * lift;
  const ry2 = -1.4 - Math.max(0, -stride) * lift;
  blob(ctx, lx, ly, rx, ry, color, 1.3);
  blob(ctx, rxp, ry2, rx, ry, color, 1.3);
}

/** Generic attack swing curve: wind-up, strike, recover (matches human art pacing). */
function swingCurve(phase, hit, from = 0.25, back = -1.35, through = 0.95) {
  const wind = hit * 0.62;
  if (phase < wind) return { a: from + (back - from) * easeOutCubic(phase / wind), slash: 0 };
  if (phase < hit + 0.08) {
    const t = (phase - wind) / (hit + 0.08 - wind);
    return { a: back + (through - back) * easeInCubic(Math.min(1, t * 1.15)), slash: 0.8 * t };
  }
  const t = (phase - hit - 0.08) / (1 - hit - 0.08);
  return { a: through + (from - through) * easeOutCubic(t), slash: 0.7 * (1 - t) * (t < 0.4 ? 1 : 0) };
}

function slashArc(ctx, r, a0, a1, alpha, color = '255, 236, 200', w = 3) {
  if (alpha <= 0.05) return;
  ctx.strokeStyle = `rgba(${color}, ${alpha.toFixed(2)})`;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(0, 0, r, a0, a1);
  ctx.stroke();
}

// ------------------------------------------------------------------ heads
/** Broad ork head facing +X: heavy brow, underbite tusks, swept-back ears. */
function orkHead(ctx, x, y, r, skin, o = {}) {
  const { eye = '#ff3b2a', dark = '#2f4519', tuskLen = 3.2, earLen = 6, scar = false, jawOpen = 0 } = o;
  ctx.save();
  ctx.translate(x, y);
  // back-swept ear
  poly(ctx, [-r * 0.5, -r * 0.2, -r * 0.5 - earLen, -r * 0.55, -r * 0.35, r * 0.25], skin, 1.2);
  // skull
  blob(ctx, 0, 0, r * 1.05, r * 0.92, skin, 1.5);
  // big lower jaw pushed forward
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, r * 0.25);
  ctx.quadraticCurveTo(r * 1.35, r * 0.3 + jawOpen, r * 1.15, r * 0.95 + jawOpen);
  ctx.quadraticCurveTo(r * 0.2, r * 1.25 + jawOpen, -r * 0.45, r * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // shade
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.45, r * 0.1, r * 0.45, r * 0.7, 0, 0, TAU);
  ctx.fill();
  // tusks jutting up from the underbite
  ctx.fillStyle = '#efe6cc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  for (const tx of [r * 0.55, r * 0.98]) {
    ctx.beginPath();
    ctx.moveTo(tx - 1.1, r * 0.62 + jawOpen * 0.6);
    ctx.lineTo(tx + 0.2, r * 0.62 - tuskLen + jawOpen * 0.6);
    ctx.lineTo(tx + 1.1, r * 0.62 + jawOpen * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // heavy brow ridge
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(r * 0.05, -r * 0.42);
  ctx.lineTo(r * 1.05, -r * 0.2);
  ctx.lineTo(r * 1.0, -r * 0.02);
  ctx.lineTo(r * 0.1, -r * 0.18);
  ctx.closePath();
  ctx.fill();
  // beady eye
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(r * 0.68, -r * 0.02, r * 0.17, 0, TAU);
  ctx.fill();
  // nose bump
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.arc(r * 1.0, r * 0.22, r * 0.14, 0, TAU);
  ctx.fill();
  if (scar) {
    ctx.strokeStyle = '#8a3a2a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -r * 0.7);
    ctx.lineTo(r * 0.75, r * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

/** Goblin head facing +X: huge ears, hooked nose, wide toothy grin, big eyes. */
function goblinHead(ctx, x, y, r, skin, o = {}) {
  const { eye = '#ffd23f', earFlop = 0 } = o;
  ctx.save();
  ctx.translate(x, y);
  // long ear swept back
  poly(ctx, [-r * 0.4, -r * 0.15, -r * 2.1, -r * 0.9 + earFlop, -r * 0.3, r * 0.35], skin, 1.1);
  blob(ctx, 0, 0, r, r * 0.9, skin, 1.4);
  // hooked nose
  poly(ctx, [r * 0.6, -r * 0.25, r * 1.75, r * 0.25, r * 0.75, r * 0.35], skin, 1.1);
  // grin
  ctx.fillStyle = '#3a1410';
  ctx.beginPath();
  ctx.moveTo(r * 0.05, r * 0.45);
  ctx.quadraticCurveTo(r * 0.7, r * 0.95, r * 1.1, r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f3ecd2';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const tx = r * (0.2 + i * 0.25);
    ctx.moveTo(tx, r * 0.52);
    ctx.lineTo(tx + r * 0.06, r * 0.7);
  }
  ctx.stroke();
  // big eye
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(r * 0.45, -r * 0.18, r * 0.24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#16110a';
  ctx.beginPath();
  ctx.arc(r * 0.52, -r * 0.18, r * 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ units
function drawNightGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  // scurrying double-bob gait, nervous idle twitch
  const bob = isWalk ? -Math.abs(Math.sin(phase * TAU * 2)) * 1.7 : Math.sin(time * 9 + seed) * 0.35;
  const lean = isWalk ? 0.16 : 0.06;
  feet(ctx, stride, 3.6, 3.0, 1.8, '#1d1a22', 1.8);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(lean);

  const hasShield = seed % 3 === 0;
  // jab with the spear
  let jab = 0;
  if (isAtk) {
    if (phase < 0.28) jab = -3.5 * (phase / 0.28);
    else if (phase < 0.48) jab = -3.5 + 11 * easeOutCubic((phase - 0.28) / 0.2);
    else jab = 7.5 * (1 - (phase - 0.48) / 0.52);
  }

  // spear behind the body
  const spY = -9;
  ctx.save();
  ctx.translate(jab, 0);
  limb(ctx, -9, spY + 2, 12, spY - 1, 1.3, '#5b3d22');
  poly(ctx, [12, spY - 3.2, 17.5, spY - 1.4, 12, spY + 1.2], '#9aa3a8', 1);
  // little red rag on the spear
  ctx.fillStyle = '#9b2a22';
  ctx.beginPath();
  ctx.moveTo(10, spY - 1);
  ctx.lineTo(8 + Math.sin(time * 10 + seed) * 1.2, spY + 3.5);
  ctx.lineTo(10.8, spY + 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // ragged black robe
  const hood = seed % 2 === 0 ? '#25222c' : '#2d2433';
  ctx.fillStyle = hood;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4.2, -15);
  ctx.lineTo(4.4, -15);
  ctx.lineTo(7, -2.5);
  ctx.lineTo(4.6, -4);
  ctx.lineTo(2.4, -1.8);
  ctx.lineTo(0, -4);
  ctx.lineTo(-2.4, -1.8);
  ctx.lineTo(-4.6, -4);
  ctx.lineTo(-7, -2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // rag tatters fluttering off the hem
  const tat = Math.sin(time * 9 + seed) * 0.9 + (isWalk ? stride * 1.1 : 0);
  ctx.strokeStyle = hood;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5.6, -3.4); ctx.lineTo(-7.6 - tat, -0.2);
  ctx.moveTo(-3.6, -2.6); ctx.lineTo(-4.6 - tat * 0.8, 0.4);
  ctx.stroke();
  // lucky mushroom charm on the rope belt
  ctx.strokeStyle = '#7a6440';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-4.4, -8.6); ctx.lineTo(4.6, -8.2);
  ctx.moveTo(-2.4, -8.5); ctx.lineTo(-2.8 + tat * 0.3, -5.6);
  ctx.stroke();
  ctx.fillStyle = '#c4382a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(-2.8 + tat * 0.3, -4.6, 1.8, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f3ecd2';
  ctx.fillRect(-3.6 + tat * 0.3, -5.6, 0.7, 0.7);
  ctx.fillRect(-2.2 + tat * 0.3, -5.3, 0.6, 0.6);
  // grabbing arm
  limb(ctx, 1.5, -11, 6 + jab * 0.6, -9.5, 2, '#8fac45');

  // tall pointed hood with a floppy tip
  const flop = Math.sin(time * 5 + seed) * 1.6 + (isWalk ? stride * 1.2 : 0);
  ctx.fillStyle = hood;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-5.6, -14);
  ctx.quadraticCurveTo(-6.5, -24, -2, -27);
  ctx.quadraticCurveTo(-8 + flop, -30, -12 + flop, -27.5);
  ctx.quadraticCurveTo(-4, -32, 2.5, -24.5);
  ctx.quadraticCurveTo(6.8, -21, 6.2, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // face in the hood shadow
  ctx.fillStyle = '#0d0b10';
  ctx.beginPath();
  ctx.ellipse(2.4, -18.3, 3.6, 3.8, 0, 0, TAU);
  ctx.fill();
  // nose poking out, glowing eyes, grin
  poly(ctx, [3.2, -18.4, 8.6, -16.2, 3.6, -16.4], '#93b34a', 0.9);
  const blink = (Math.sin(time * 1.7 + seed * 3.1) > 0.97) ? 0.3 : 1;
  ctx.fillStyle = '#ffdc3a';
  ctx.beginPath();
  ctx.ellipse(1.6, -19.6, 0.9, 0.9 * blink, 0, 0, TAU);
  ctx.ellipse(4.2, -19.9, 0.9, 0.9 * blink, 0, 0, TAU);
  ctx.fill();
  // jagged needle-tooth grin
  ctx.fillStyle = '#e9e2c5';
  ctx.beginPath();
  ctx.moveTo(0.8, -16.2);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(1.4 + i * 1.1, -15.0 + (isAtk ? 0.4 : 0));
    ctx.lineTo(1.9 + i * 1.1, -16.0);
  }
  ctx.closePath();
  ctx.fill();

  // crescent-moon shield (one in three)
  if (hasShield) {
    blob(ctx, 4.8, -8.5, 4.6, 5.4, '#263a63', 1.3);
    ctx.fillStyle = '#f1d65a';
    ctx.beginPath();
    ctx.arc(4.8, -8.5, 3, -1.2, 1.9);
    ctx.arc(5.9, -8.9, 2.4, 1.9, -1.2, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawForestGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  // springy hop-skip
  const hop = isWalk ? -Math.abs(Math.sin(phase * TAU)) * 3.4 : Math.sin(time * 4 + seed) * 0.5;
  feet(ctx, stride, 3.2, 2.6, 1.7, '#6f8a32', 2.4);
  ctx.save();
  ctx.translate(0, hop);
  ctx.rotate(isWalk ? 0.1 : 0);
  const skin = '#86a83f';

  // quiver of crooked arrows
  ctx.save();
  ctx.translate(-4.5, -12);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#6b4424';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.fillRect(-2, -5, 4, 8);
  ctx.strokeRect(-2, -5, 4, 8);
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-2, -2.6); ctx.lineTo(2, -2.6);
  ctx.stroke();
  // three crooked arrows with red / white fletching
  for (const [fx, ft, col] of [[-1.2, -0.12, '#d4462e'], [0.3, 0.05, '#efe6cc'], [1.4, 0.18, '#d4462e']]) {
    ctx.save();
    ctx.translate(fx, -5);
    ctx.rotate(ft);
    ctx.strokeStyle = '#6c4928';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -3.4);
    ctx.stroke();
    poly(ctx, [0, -2.2, -1.1, -4.6, 0, -4, 1.1, -4.6], col, 0.5);
    ctx.restore();
  }
  ctx.restore();

  // wiry body
  blob(ctx, 0, -9.5, 4.2, 5.4, skin, 1.4);
  // red war-paint stripes + tooth necklace
  ctx.strokeStyle = '#b8321f';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-2.8, -12); ctx.lineTo(2.6, -10.5);
  ctx.moveTo(-2.8, -9); ctx.lineTo(2.6, -7.5);
  ctx.stroke();
  ctx.fillStyle = '#efe6cc';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-2 + i * 1.5, -13.6 + Math.abs(i - 1.5) * -0.4, 0.7, 0, TAU);
    ctx.fill();
  }
  // leaf loincloth
  poly(ctx, [-4.2, -6, 4.2, -6, 3.2, -2.5, 0.6, -3.6, -1.4, -2.2, -3.6, -3.4], '#4f7a2a', 1.1);

  // short crooked bow with draw
  const draw = isAtk ? (phase < 0.62 ? phase / 0.62 : Math.max(0, 1 - (phase - 0.62) * 4)) : 0;
  ctx.save();
  ctx.translate(5.5, -10);
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-1, -7);
  ctx.quadraticCurveTo(4.6, -2, 3.2, 0);
  ctx.quadraticCurveTo(4.6, 2, -1, 7);
  ctx.stroke();
  ctx.strokeStyle = '#e8dfc6';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1, -7);
  ctx.lineTo(-1 - draw * 5, 0);
  ctx.lineTo(-1, 7);
  ctx.stroke();
  if (draw > 0.05) {
    ctx.strokeStyle = '#6c4928';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-1 - draw * 5, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = '#5ea83a';
    ctx.beginPath();
    ctx.arc(8, 0, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  limb(ctx, 1, -11.5, 4.6 - draw * 4, -10, 1.6, skin);

  // feathered headdress (red, yellow, teal) bouncing with the hop
  const sway = Math.sin(time * 6 + seed) * 0.15 + (isWalk ? stride * 0.12 : 0);
  const cols = ['#c8352a', '#e8b833', '#2f9a8a'];
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-1.5 + i * 1.2, -21);
    ctx.rotate(-0.55 + i * 0.32 + sway);
    poly(ctx, [0, 0, -1.5, -5, 0, -9, 1.5, -5], cols[i], 0.9);
    ctx.restore();
  }
  goblinHead(ctx, 0.6, -17.4, 4.1, skin, { earFlop: isWalk ? stride * 1.2 : 0, eye: '#f7e04a' });
  // red war-paint slash across the eye
  ctx.strokeStyle = '#b8321f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(1, -20.2); ctx.lineTo(3.8, -17);
  ctx.stroke();
  ctx.restore();
}

function drawSavageOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.2 : Math.sin(time * 3 + seed) * 0.6;
  const breath = isWalk ? 0 : Math.sin(time * 3 + seed) * 0.35;
  // loping, forward-thrown stance; heaving chest when idle
  feet(ctx, stride, 4.6, 3.6, 2.2, '#4a5e2a', 2);
  const skin = '#6c9440';
  const skinD = '#56782f';
  const woad = '#3f78c4';
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.2 : 0.1);

  // two chops per attack cycle: front axe first (deals the hit), back axe follows
  let aFront = 0.6 + stride * 0.5;
  let aBack = -0.2 - stride * 0.5;
  let slash = 0;
  if (isAtk) {
    const c1 = swingCurve(Math.min(1, phase / 0.6), 0.7, 0.6, -1.7, 1.25);
    aFront = c1.a;
    slash = c1.slash;
    const p2 = Math.max(0, (phase - 0.38) / 0.62);
    aBack = swingCurve(p2, 0.55, -0.2, -2.0, 1.1).a;
  }

  const stoneAxe = (hx, len, head) => {
    limb(ctx, hx, 2, hx + len, 2, 1.5, '#6a4626');
    // knapped flint head lashed with sinew
    poly(ctx, [hx + len - 2.5, -2.8, hx + len + 3.5, -4.6, hx + len + 4.6, 1.8, hx + len + 3.2, 7.4, hx + len - 2.5, 5.2], head, 1.1);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(hx + len + 3.6, -3.6); ctx.lineTo(hx + len + 4.2, 6.2);
    ctx.stroke();
    ctx.strokeStyle = '#c9b48a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx + len - 3, -0.6); ctx.lineTo(hx + len - 1, 4.4);
    ctx.moveTo(hx + len - 1.4, -1.2); ctx.lineTo(hx + len + 0.6, 4);
    ctx.stroke();
  };

  // back arm + stone axe
  ctx.save();
  ctx.translate(-3, -15.5);
  ctx.rotate(aBack);
  limb(ctx, 0, 0, 7, 3, 3.4, skinD);
  ctx.translate(0, 1);
  stoneAxe(5.5, 8, '#74726a');
  ctx.restore();

  // V-shaped bare torso: broad shoulders, narrow waist
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-7.6, -19.6 - breath);
  ctx.quadraticCurveTo(0, -24 - breath, 8.6, -19.4 - breath);
  ctx.quadraticCurveTo(7.8, -12, 4.6, -5.2);
  ctx.lineTo(-4.6, -5.2);
  ctx.quadraticCurveTo(-7.8, -12, -7.6, -19.6 - breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.moveTo(-7.4, -19); ctx.quadraticCurveTo(-6.4, -12, -4.4, -5.6); ctx.lineTo(-2.6, -5.6); ctx.quadraticCurveTo(-4.4, -12, -4.6, -19.8);
  ctx.closePath();
  ctx.fill();
  // muscle definition: pecs + abs
  ctx.strokeStyle = 'rgba(28, 44, 14, 0.6)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3.6, -15.8); ctx.quadraticCurveTo(-0.6, -13.9, 1.6, -15.6);
  ctx.moveTo(1.6, -15.6); ctx.quadraticCurveTo(4, -13.8, 6.8, -15.8);
  ctx.moveTo(1.6, -12.8); ctx.lineTo(1.4, -6.6);
  ctx.moveTo(-1.4, -11.2); ctx.lineTo(4.4, -11.2);
  ctx.moveTo(-1.2, -8.6); ctx.lineTo(4.2, -8.6);
  ctx.stroke();
  // blue woad: three claw-rake stripes across the chest
  ctx.strokeStyle = woad;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(-5.4 + i * 2.6, -19 - breath);
    ctx.lineTo(-2.4 + i * 3, -12.6);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
  // bone-and-tooth necklace
  ctx.strokeStyle = '#3b2a18';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-4.6, -19.2);
  ctx.quadraticCurveTo(1, -15.2, 6.4, -19);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const tx = -3.2 + i * 2.3;
    const ty = -18.2 + Math.sin((i / 4) * Math.PI) * 1.8;
    poly(ctx, [tx - 0.7, ty, tx, ty + 2.2, tx + 0.7, ty], '#efe6cc', 0.6);
  }
  // fur loincloth over a hide belt with a skull buckle
  poly(ctx, [-5.6, -6.6, 5.6, -6.6, 6.2, -1.4, 3.6, -3.1, 1.6, -0.6, -0.6, -2.8, -3, -0.9, -5.9, -2.6], '#7d5a35', 1.2);
  ctx.fillStyle = '#4b3220';
  ctx.fillRect(-5.4, -7.6, 11, 1.8);
  blob(ctx, 1.4, -6.7, 1.5, 1.3, '#e6dcc0', 0.7);

  // head: woad face stripes, red mohawk crest, bone nose-ring
  orkHead(ctx, 2.6, -24.4 - breath, 4.9, skin, { eye: '#ff4b2a', jawOpen: isAtk ? 1.4 : 0.3, tuskLen: 3.2, earLen: 6.5 });
  ctx.save();
  ctx.translate(2.6, -24.4 - breath);
  ctx.strokeStyle = woad;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(1.2, -1.6); ctx.lineTo(5.6, -0.8);
  ctx.moveTo(1.2, 0.6); ctx.lineTo(5, 1.2);
  ctx.stroke();
  // bone through the nose
  ctx.save();
  ctx.translate(5.1, 1.1);
  ctx.rotate(0.35);
  ctx.fillStyle = '#efe6cc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.roundRect(-2.4, -0.5, 4.8, 1, 0.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // mohawk: a crest of red spikes that whips with the lope
  const whip = Math.sin(time * 7 + seed) * 0.8 + (isWalk ? stride * 0.9 : 0);
  const crest = [[-3.6, -2.4], [-2, -4], [0, -4.6], [2, -4.2], [3.6, -3]];
  for (let i = 0; i < crest.length; i++) {
    const [cx, cy] = crest[i];
    const h = 3.6 + (i === 1 || i === 2 ? 1 : 0);
    poly(ctx, [cx - 1.3, cy + 0.6, cx - 0.9 + whip * (1 - i * 0.15) - 1.4, cy - h, cx + 1.3, cy + 0.4], i % 2 ? '#c2361f' : '#a8281a', 0.9);
  }
  ctx.restore();

  // front arm (leather wrap) + axe (the killing blow)
  ctx.save();
  ctx.translate(3, -16.5);
  ctx.rotate(aFront);
  slashArc(ctx, 17, -0.9, 0.5, slash);
  limb(ctx, 0, 0, 7, 2, 3.6, skin);
  ctx.strokeStyle = '#5a3c22';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(4.2, -0.4); ctx.lineTo(4.8, 3.4);
  ctx.moveTo(5.6, -0.2); ctx.lineTo(6.2, 3.6);
  ctx.stroke();
  stoneAxe(6, 8.5, '#86837a');
  ctx.restore();
  ctx.restore();
}

function drawBlackOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  // heavy, deliberate stomp; barely bobs
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.1 : Math.sin(time * 2 + seed) * 0.4;
  feet(ctx, stride, 5, 4.2, 2.5, '#202124', 1.2);
  const iron = '#2b2d31';
  const ironLt = '#4a4e55';
  ctx.save();
  ctx.translate(0, bob);

  // great cleaver raised high, slammed down
  let a = -0.55 + stride * 0.08;
  let slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.55, -0.55, -2.35, 0.85);
    a = c.a;
    slash = c.slash;
  }

  // armoured legs skirt
  poly(ctx, [-6.5, -9, 6.5, -9, 7, -2.5, -7, -2.5], iron, 1.3);
  // chainmail rings
  ctx.fillStyle = '#5d636b';
  for (let ry = -8; ry <= -3.5; ry += 1.5) {
    for (let rx = -6 + ((ry * 2) % 2 ? 0.75 : 0); rx <= 6.2; rx += 1.5) {
      ctx.fillRect(rx, ry, 0.8, 0.8);
    }
  }
  // trophy: a small skull hanging off the belt
  const tsw = Math.sin(time * 4 + seed) * 0.6;
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-4, -9); ctx.lineTo(-4.4 + tsw, -6.4);
  ctx.stroke();
  blob(ctx, -4.4 + tsw, -5.2, 1.7, 1.5, '#e6dcc0', 0.8);
  ctx.fillStyle = '#16110a';
  ctx.fillRect(-4.2 + tsw, -5.6, 0.6, 0.6);
  ctx.fillRect(-5.2 + tsw, -5.6, 0.6, 0.6);
  // crimson war rag
  ctx.fillStyle = '#8e1f1a';
  ctx.beginPath();
  ctx.moveTo(2, -9);
  ctx.lineTo(5.5, -9);
  ctx.lineTo(4.8 + Math.sin(time * 4 + seed) * 0.8, 0);
  ctx.lineTo(2.8, -1.2);
  ctx.closePath();
  ctx.fill();

  // plate cuirass
  ctx.fillStyle = iron;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-7.5, -24, 15, 15.5, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ironLt;
  ctx.fillRect(-6.5, -23, 3, 13);
  // rivets
  ctx.fillStyle = '#9aa0a6';
  for (const [rx, ry] of [[-4.5, -20], [4.5, -20], [-4.5, -12.5], [4.5, -12.5], [0, -16]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 0.8, 0, TAU);
    ctx.fill();
  }
  // tusked-skull glyph in red
  ctx.strokeStyle = '#b3271e';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -17.5, 2, 0, TAU);
  ctx.moveTo(-1.6, -15); ctx.lineTo(-2.3, -12.8);
  ctx.moveTo(1.6, -15); ctx.lineTo(2.3, -12.8);
  ctx.stroke();

  // helmeted head (only tusks and red eye in the visor slit)
  ctx.save();
  ctx.translate(1.5, -28.5);
  blob(ctx, 0, 0, 6, 5.6, '#1f2125', 1.5);
  ctx.fillStyle = '#4f6e2f';
  ctx.beginPath();
  ctx.moveTo(1, 2.5);
  ctx.lineTo(7, 2.5);
  ctx.lineTo(6, 5.8);
  ctx.lineTo(1, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#efe6cc';
  poly(ctx, [3, 3, 3.6, -0.2, 4.4, 3], '#efe6cc', 0.8);
  poly(ctx, [5.4, 3, 6.0, 0.2, 6.6, 3], '#efe6cc', 0.8);
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(1.2, -1.8, 5.2, 1.8);
  // smouldering red eye with a faint glow
  ctx.fillStyle = 'rgba(255, 60, 30, 0.28)';
  ctx.beginPath();
  ctx.arc(4.4, -0.9, 2.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff3020';
  ctx.beginPath();
  ctx.arc(4.4, -0.9, 0.8 + 0.2 * Math.sin(time * 6), 0, TAU);
  ctx.fill();
  // horns
  poly(ctx, [-3.5, -3.5, -9.5, -9, -2, -5.8], '#d8cfb4', 1);
  poly(ctx, [2.5, -4.8, 2, -11, 5, -4.2], '#d8cfb4', 1);
  ctx.restore();

  // spiked pauldron (front)
  blob(ctx, 4.5, -22, 4.6, 3.6, '#3a3d43', 1.4);
  poly(ctx, [3, -25, 4, -29.5, 5.5, -25.3], '#9aa0a6', 0.9);
  poly(ctx, [6.5, -24.5, 8.6, -28, 8.6, -23.5], '#9aa0a6', 0.9);

  // two-handed cleaver
  ctx.save();
  ctx.translate(3, -19);
  ctx.rotate(a);
  slashArc(ctx, 21, -1.0, 0.6, slash, '255, 210, 190', 4);
  limb(ctx, 0, 0, 6, 2.5, 3.4, iron);
  limb(ctx, 4, 2, 13, 2, 1.8, '#4a321e');
  ctx.fillStyle = '#3d4248';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(11, -2.5);
  ctx.lineTo(23, -5.5);
  ctx.lineTo(24.5, 2);
  ctx.lineTo(22, 7.5);
  ctx.lineTo(19, 5.5);
  ctx.lineTo(17, 7.2);
  ctx.lineTo(11, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#b6bcc2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(23, -5); ctx.lineTo(24.2, 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawTroll(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  // lumbering side-to-side sway
  const sway = isWalk ? Math.sin(phase * TAU) * 0.07 : Math.sin(time * 1.3 + seed) * 0.03;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 : 0;
  const skin = '#7f9488';
  const back = '#627569';
  const moss = '#5f7a34';
  feet(ctx, stride, 5.2, 4.4, 2.5, '#55665d', 1.6);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(sway);

  // club: dragged in the walk, overhead smash in the attack
  let a = 1.05 + stride * 0.12;
  let slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.58, 1.05, -2.5, 1.2);
    a = c.a;
    slash = c.slash;
  }

  // off arm: absurdly long, knuckles dragging in the dirt
  const swingB = isWalk ? -stride * 0.18 : Math.sin(time * 1.3 + seed) * 0.05;
  ctx.save();
  ctx.translate(-4, -20);
  ctx.rotate(swingB);
  limb(ctx, 0, 0, -1.5, 9, 3.8, back);
  limb(ctx, -1.5, 9, 0.5, 17, 3.2, back);
  blob(ctx, 1, 18.2, 2.8, 2, back, 1.2);
  ctx.restore();

  // stumpy bowed legs
  limb(ctx, -3, -8, -4 + stride * 2, -2, 4.4, back);
  limb(ctx, 3, -8, 4 - stride * 2, -2, 4.4, skin);

  // hunched body: a boulder of a back crusted with stones and moss
  ctx.fillStyle = back;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.quadraticCurveTo(-12, -23, -2, -26.5);
  ctx.quadraticCurveTo(7.5, -27.5, 9.5, -18);
  ctx.quadraticCurveTo(10.5, -8, 4, -6);
  ctx.quadraticCurveTo(-4, -5, -8, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // stones grown into the hide
  for (const [sx, sy, sr, rot] of [[-7.4, -19, 2.2, 0.4], [-4.4, -24, 1.8, -0.3], [-9, -13.5, 1.6, 0.9], [-0.8, -25.6, 1.3, 0.1]]) {
    blob(ctx, sx, sy, sr, sr * 0.75, '#8d8a80', 1, rot);
  }
  // moss mantle + two tiny mushrooms
  ctx.fillStyle = moss;
  ctx.beginPath();
  ctx.moveTo(-10.5, -17);
  ctx.quadraticCurveTo(-8, -27, 2, -26.6);
  ctx.quadraticCurveTo(-1, -23.5, -3, -24.2);
  ctx.quadraticCurveTo(-5.5, -21, -7, -22.4);
  ctx.quadraticCurveTo(-8.6, -18.6, -10.5, -17);
  ctx.closePath();
  ctx.fill();
  for (const [mx, my] of [[-6.2, -25], [-2.6, -27.3]]) {
    ctx.strokeStyle = '#e6dcc0';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(mx, my + 1.6); ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.fillStyle = '#c4572e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(mx, my, 1.4, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // pot belly with navel and wrinkles
  blob(ctx, 2.8, -12, 6.3, 5.9, '#93a69a', 1.3);
  ctx.strokeStyle = 'rgba(40, 55, 45, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(3.6, -11, 0.8, 0, TAU);
  ctx.moveTo(-1.6, -15); ctx.quadraticCurveTo(2.6, -13.6, 7.4, -15.4);
  ctx.stroke();
  // tattered hide loincloth on a rope
  poly(ctx, [-6, -9, 6.4, -8, 5.4, -3.4, 2.6, -5, 0.8, -2.6, -2.6, -4.6, -6.5, -4.4], '#6e5236', 1.1);
  ctx.strokeStyle = '#a58d5c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-6.2, -8.6); ctx.lineTo(6.6, -7.8);
  ctx.stroke();

  // big low head jutting forward: slab jaw, tusks, tiny eyes, stringy hair
  ctx.save();
  ctx.translate(8, -22.5);
  blob(ctx, 0, -0.6, 5, 4.2, skin, 1.4);
  // jutting lower jaw
  ctx.fillStyle = '#86998d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-1.5, 1.4);
  ctx.quadraticCurveTo(6.6, 0.6, 7, 3.4);
  ctx.quadraticCurveTo(4, 6.4, -1.8, 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // tusks up from the underbite
  poly(ctx, [3.4, 2.2, 4.2, -1.6, 5, 2], '#e8e1c8', 0.8);
  poly(ctx, [5.6, 2.4, 6.6, -0.6, 6.9, 2.6], '#e8e1c8', 0.8);
  // lumpy nose
  blob(ctx, 4.6, -1.2, 1.7, 1.3, '#8a9e92', 0.9);
  // heavy brow + small yellow eye
  ctx.fillStyle = '#4e5f54';
  ctx.beginPath();
  ctx.moveTo(-0.5, -3.4); ctx.lineTo(4.6, -3); ctx.lineTo(4.2, -1.9); ctx.lineTo(0, -2.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e0d24a';
  ctx.beginPath();
  ctx.arc(2.4, -1.4, 0.8, 0, TAU);
  ctx.fill();
  // ragged ear
  poly(ctx, [-2.6, -1.6, -6, -4, -3, 0.4], skin, 1);
  ctx.strokeStyle = '#2e3a2e';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-1.5, -4.4); ctx.lineTo(-4.5, 0.2);
  ctx.moveTo(0, -4.7); ctx.lineTo(-2.6, 0.8);
  ctx.moveTo(-3, -3.6); ctx.lineTo(-5.6, 0.6);
  ctx.stroke();
  // drool string
  const drip = (time * 0.6 + seed * 0.13) % 1;
  ctx.strokeStyle = 'rgba(200, 230, 210, 0.75)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(2.4, 4.8);
  ctx.lineTo(2.5, 4.8 + drip * 4.5);
  ctx.stroke();
  ctx.restore();

  // long arm + nail-studded log club
  ctx.save();
  ctx.translate(4, -19);
  ctx.rotate(a);
  slashArc(ctx, 23, -0.9, 0.7, slash, '220, 235, 220', 4);
  limb(ctx, 0, 0, 9.5, 0, 4, skin);
  ctx.fillStyle = '#5b3e22';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(8, -1.8);
  ctx.lineTo(23.5, -4.4);
  ctx.quadraticCurveTo(27, 0, 23.5, 4.4);
  ctx.lineTo(8, 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 18, 8, 0.5)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(11, -0.6); ctx.lineTo(19, -1.6);
  ctx.moveTo(13, 1.2); ctx.lineTo(21, 1.8);
  ctx.stroke();
  ctx.fillStyle = '#9aa2aa';
  for (const [nx, ny] of [[16, -3.4], [20, 3.8], [22.8, -4], [18.5, 0], [24.6, 1.4]]) {
    ctx.fillRect(nx - 0.6, ny - 1.5, 1.2, 3);
  }
  ctx.restore();
  ctx.restore();
}

function drawGiant(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.4 : Math.sin(time * 0.9 + seed) * 0.4;
  const lean = isWalk ? stride * 0.04 : 0;
  const skin = '#c99a74';
  const skinD = '#b3855f';
  const beard = '#a2552a';
  feet(ctx, stride, 5.5, 4.4, 2.4, '#6d5136', 1.6);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(lean);

  // tree-trunk club rests on the BACK shoulder (head stays visible), swings
  // from behind, over the top, and comes crashing down in front
  let a = -2.45 + stride * 0.05;
  let slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.6, -2.45, -3.25, 0.55);
    a = c.a;
    slash = c.slash;
  }

  // rag-wrapped legs
  limb(ctx, -3, -10, -3.5 + stride * 2.4, -2, 3.8, '#9c8664');
  limb(ctx, 3, -10, 3.5 - stride * 2.4, -2, 3.8, '#a8916c');
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.5)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(1.6, -6.4); ctx.lineTo(4.6, -5.8);
  ctx.moveTo(1.8, -4.4); ctx.lineTo(4.6, -3.8);
  ctx.stroke();
  // patched sailcloth kilt with crude stitching
  poly(ctx, [-7.4, -12.4, 7.4, -12.4, 8.6, -5.6, 4, -6.6, 0, -5.2, -4.2, -6.6, -8.6, -5.6], '#b9ad8e', 1.3);
  ctx.fillStyle = '#8e5b3c';
  ctx.fillRect(1.4, -10.8, 3.4, 3.2);
  ctx.fillStyle = '#6f7d8a';
  ctx.fillRect(-5.6, -11.2, 2.6, 2.4);
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 0.6;
  ctx.setLineDash([0.9, 0.8]);
  ctx.strokeRect(1.4, -10.8, 3.4, 3.2);
  ctx.strokeRect(-5.6, -11.2, 2.6, 2.4);
  ctx.setLineDash([]);

  // big belly + chest
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6.8, -26.4);
  ctx.quadraticCurveTo(0, -29.4, 6.8, -26.4);
  ctx.quadraticCurveTo(11, -18, 7, -11);
  ctx.lineTo(-6.6, -11);
  ctx.quadraticCurveTo(-9.4, -18, -6.8, -26.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(-6.6, -25, 3.4, 13);
  // belly fold, navel, chest hair
  ctx.strokeStyle = 'rgba(90, 50, 25, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3, -18.4); ctx.quadraticCurveTo(2.6, -16.6, 8.4, -18.6);
  ctx.moveTo(3.4, -14.2); ctx.arc(3.4, -14.2, 0.7, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#7a3e1e';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (const [hx, hy] of [[0.6, -24], [2.6, -23.4], [4.6, -24.2], [1.6, -21.8], [3.8, -21.6]]) {
    ctx.moveTo(hx, hy); ctx.lineTo(hx + 0.6, hy + 1.1);
  }
  ctx.stroke();
  // rope belt + iron-banded keg at the hip
  ctx.strokeStyle = '#7b6440';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7.2, -12.6);
  ctx.lineTo(7.6, -12.6);
  ctx.stroke();
  ctx.save();
  ctx.translate(-8.2, -11.2);
  ctx.fillStyle = '#7a5532';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 2.8, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#4c4a48';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-2.6, -1.6); ctx.lineTo(2.6, -1.6);
  ctx.moveTo(-2.6, 1.6); ctx.lineTo(2.6, 1.6);
  ctx.stroke();
  ctx.restore();

  // massive back arm + iron-banded tree trunk (behind the head)
  ctx.save();
  ctx.translate(-3.6, -25.6);
  ctx.rotate(a);
  slashArc(ctx, 31, -1.1, 0.5, slash, '240, 225, 200', 5);
  limb(ctx, 0, 0, 7.5, 0, 4.2, skinD);
  ctx.strokeStyle = '#a58d5c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(4, -2.2); ctx.lineTo(4.6, 2.2);
  ctx.stroke();
  ctx.fillStyle = '#6a4a2b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(5.5, -2.2);
  ctx.lineTo(29.5, -5);
  ctx.quadraticCurveTo(34, 0, 29.5, 5);
  ctx.lineTo(5.5, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // bark grain + a knot
  ctx.strokeStyle = 'rgba(30, 18, 8, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(9, -0.8); ctx.lineTo(20, -2.2);
  ctx.moveTo(11, 1.2); ctx.lineTo(24, 2.4);
  ctx.stroke();
  blob(ctx, 14, -0.4, 1.4, 1, '#54381f', 0.7);
  // root stubs at the business end
  ctx.strokeStyle = '#5a3c22';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(30.5, -3.4); ctx.lineTo(35, -6.6);
  ctx.moveTo(31.5, 2.4); ctx.lineTo(35.8, 5);
  ctx.moveTo(32, -0.5); ctx.lineTo(36.4, -1);
  ctx.stroke();
  ctx.fillStyle = '#5e6569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  ctx.fillRect(22.5, -4.6, 2.4, 9.2);
  ctx.strokeRect(22.5, -4.6, 2.4, 9.2);
  ctx.fillRect(17.5, -4, 1.8, 8);
  ctx.restore();

  // head: dented cauldron helmet (ladle still in it), bulbous nose, braided beard
  ctx.save();
  ctx.translate(1.4, -31.4);
  blob(ctx, 0, 0, 4.8, 4.6, skin, 1.4);
  // ear
  blob(ctx, -3.4, 0.4, 1.3, 1.8, skinD, 0.9);
  // big braided beard down onto the chest
  ctx.fillStyle = beard;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3.6, 0.6);
  ctx.quadraticCurveTo(-2, 7.6, 1.4, 8.2);
  ctx.quadraticCurveTo(5.4, 7.4, 5.8, 1.4);
  ctx.quadraticCurveTo(2, 3.2, -3.6, 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  limb(ctx, 1.4, 7.6, 1.6, 11.4, 1.6, beard);
  blob(ctx, 1.6, 11.6, 0.9, 0.7, '#c8b070', 0.6);
  // gap-toothed grin in the beard
  ctx.fillStyle = '#3a1410';
  ctx.beginPath();
  ctx.ellipse(3.2, 3.2, 1.8, 0.8, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#efe6cc';
  ctx.fillRect(2.2, 2.6, 0.8, 0.8);
  ctx.fillRect(3.8, 2.6, 0.8, 0.8);
  // bulbous red nose
  blob(ctx, 4.8, 0.2, 1.9, 1.6, '#d27a62', 1);
  // bushy brow + eye
  ctx.fillStyle = beard;
  ctx.beginPath();
  ctx.ellipse(2.4, -1.9, 2.1, 0.8, -0.15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1f1a14';
  ctx.beginPath();
  ctx.arc(2.7, -0.9, 0.6, 0, TAU);
  ctx.fill();
  // cauldron helmet, tilted, with a dent and a ladle
  ctx.save();
  ctx.rotate(-0.12);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-2, -6); ctx.lineTo(-6.5, -11.5);
  ctx.stroke();
  blob(ctx, -6.8, -12, 1.4, 1, '#6b4a2a', 0.8);
  ctx.fillStyle = '#3c3a38';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-5.6, -1.8);
  ctx.lineTo(5.8, -2.6);
  ctx.quadraticCurveTo(5.8, -8.8, 0, -9);
  ctx.quadraticCurveTo(-6, -8.8, -5.6, -1.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c2a28';
  ctx.fillRect(-6.4, -2.8, 13, 1.8);
  ctx.strokeRect(-6.4, -2.8, 13, 1.8);
  ctx.strokeStyle = '#5c5955';
  ctx.beginPath();
  ctx.arc(0, -9.2, 2.4, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.arc(2.6, -6.2, 1.4, 2.4, 4.4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(-3.8, -7.4, 2, 3.4);
  ctx.restore();
  ctx.restore();

  // front arm: hangs heavy, clutching a gnawed ham bone
  const hand = isWalk ? stride * 1.6 : Math.sin(time * 0.9 + seed) * 0.3;
  limb(ctx, 5, -24, 8.4, -16 + hand, 3.8, skin);
  ctx.save();
  ctx.translate(9, -15 + hand);
  ctx.rotate(0.5);
  blob(ctx, 2.6, 0, 3.4, 2.2, '#9b4a36', 1);
  limb(ctx, -2.6, 0, 0, 0, 1.2, '#efe6cc');
  blob(ctx, -3, 0, 1, 1, '#efe6cc', 0.7);
  ctx.restore();
  blob(ctx, 8.6, -15.4 + hand, 1.9, 1.7, skin, 1);
  ctx.restore();
}

function drawShaman(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.0 : Math.sin(time * 2.4 + seed) * 0.7;
  const skin = '#6a8f3e';
  feet(ctx, stride * 0.7, 3.6, 3, 1.8, '#4a3a28', 1.2);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.14); // stooped, hunched over the staff

  // casting: staff raised, orb swells, flung at hitPhase
  const charge = isAtk ? (phase < 0.6 ? phase / 0.6 : Math.max(0, 1 - (phase - 0.6) * 3)) : 0;
  const staffA = isAtk ? -0.25 - charge * 0.45 : -0.12 + stride * 0.08;
  const glowA = 0.55 + 0.45 * charge;

  // gnarled staff (behind hand): horned skull, green crystal, dangling bones
  ctx.save();
  ctx.translate(5, -6);
  ctx.rotate(staffA);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.quadraticCurveTo(1.6, -10, -0.6, -16);
  ctx.quadraticCurveTo(1.2, -21, 0, -26);
  ctx.stroke();
  ctx.strokeStyle = '#5d4126';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.lineCap = 'butt';
  // dangling bone charms + a feather, swinging
  const dsw = Math.sin(time * 3.4 + seed) * 1.4;
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0.4, -23); ctx.lineTo(3 + dsw, -17.5);
  ctx.moveTo(-0.4, -23); ctx.lineTo(-2.4 + dsw, -18.6);
  ctx.stroke();
  poly(ctx, [2.2 + dsw, -17.8, 3.8 + dsw, -17.4, 3.4 + dsw, -15.6, 2.4 + dsw, -16], '#e6dcc0', 0.6);
  poly(ctx, [-2.4 + dsw, -18.6, -3.6 + dsw, -14.2, -1.8 + dsw, -15.4], '#c8352a', 0.6);
  // horned skull
  blob(ctx, 0, -27, 2.6, 2.3, '#e6dcc0', 1);
  ctx.strokeStyle = '#d8cfb4';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-1.8, -28.4); ctx.quadraticCurveTo(-5, -29, -4.6, -32);
  ctx.moveTo(1.8, -28.4); ctx.quadraticCurveTo(5, -29, 4.6, -32);
  ctx.stroke();
  ctx.fillStyle = `rgba(140, 255, 90, ${glowA.toFixed(2)})`;
  ctx.fillRect(-1.3, -27.7, 0.9, 0.9);
  ctx.fillRect(0.4, -27.7, 0.9, 0.9);
  const glowR = 3.2 + charge * 4 + Math.sin(time * 7 + seed) * 0.5;
  const grad = ctx.createRadialGradient(0, -31.5, 0.5, 0, -31.5, glowR + 4);
  grad.addColorStop(0, 'rgba(210, 255, 170, 0.95)');
  grad.addColorStop(0.45, 'rgba(120, 230, 80, 0.65)');
  grad.addColorStop(1, 'rgba(80, 200, 60, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -31.5, glowR + 4, 0, TAU);
  ctx.fill();
  poly(ctx, [0, -35.5, 1.8, -31.5, 0, -29, -1.8, -31.5], '#7bea4f', 0.8);
  ctx.restore();

  // long ragged hide robe with a tattered hem
  ctx.fillStyle = '#6e5034';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-5.6, -21);
  ctx.lineTo(5.2, -21);
  ctx.lineTo(7.8, -1.6);
  ctx.lineTo(5.6, -3.2);
  ctx.lineTo(4.2, -0.6);
  ctx.lineTo(2.2, -2.8);
  ctx.lineTo(0.2, -0.4);
  ctx.lineTo(-1.8, -2.8);
  ctx.lineTo(-3.8, -0.6);
  ctx.lineTo(-5.6, -3);
  ctx.lineTo(-8.2, -1.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-6.2, -19, 3, 15.6);
  // painted glowing eye-rune on the robe
  ctx.strokeStyle = `rgba(140, 240, 90, ${(0.55 + 0.4 * glowA * 0.6).toFixed(2)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1.8, -11); ctx.quadraticCurveTo(1, -13.6, 3.8, -11);
  ctx.quadraticCurveTo(1, -8.4, -1.8, -11);
  ctx.moveTo(1, -8); ctx.lineTo(1, -5.4);
  ctx.moveTo(-0.6, -6.4); ctx.lineTo(2.6, -6.4);
  ctx.stroke();
  ctx.fillStyle = `rgba(160, 255, 110, ${glowA.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(1, -11, 0.8, 0, TAU);
  ctx.fill();
  // shaggy fur mantle
  ctx.fillStyle = '#a48a66';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-6.8, -20.4);
  for (let i = 0; i <= 6; i++) {
    const fx = -6.8 + i * 2.3;
    ctx.lineTo(fx + 1.1, -16.8 + (i % 2) * 0.9);
    ctx.lineTo(fx + 2.3, -19.2);
  }
  ctx.quadraticCurveTo(0, -24.4, -6.8, -20.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // tooth necklace
  for (let i = 0; i < 4; i++) {
    const tx = -1.8 + i * 1.8;
    poly(ctx, [tx - 0.6, -18.6, tx, -16.6, tx + 0.6, -18.6], '#efe6cc', 0.5);
  }

  // head: white skull face-paint, eyes glowing green
  orkHead(ctx, 2.6, -24.6, 4.2, skin, { eye: '#8cff5a', tuskLen: 2.4, jawOpen: charge * 1.6, earLen: 5 });
  ctx.save();
  ctx.translate(2.6, -24.6);
  ctx.fillStyle = 'rgba(240, 236, 220, 0.85)';
  ctx.beginPath();
  ctx.ellipse(2.9, -0.2, 1.4, 1.1, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8cff5a';
  ctx.beginPath();
  ctx.arc(2.9, -0.1, 0.65, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 236, 220, 0.8)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { ctx.moveTo(1.6 + i * 1.1, 2.4); ctx.lineTo(1.6 + i * 1.1, 3.6); }
  ctx.stroke();
  ctx.restore();
  // beast-skull cap with curling horns and three feathers
  ctx.save();
  ctx.translate(2.1, -28);
  const fsw = Math.sin(time * 4 + seed) * 0.12;
  const fcols = ['#c8352a', '#2f2a26', '#e8b833'];
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-3.4 + i * 0.9, -1.8);
    ctx.rotate(-1.0 + i * 0.25 + fsw);
    poly(ctx, [0, 0, -1.2, -4, 0, -7.5, 1.2, -4], fcols[i], 0.7);
    ctx.restore();
  }
  poly(ctx, [-4.6, 1.5, -3.6, -2.9, 3.9, -3.1, 5.7, 0.6, 1, 1.9], '#e6dcc0', 1.1);
  ctx.fillStyle = '#16110a';
  ctx.beginPath();
  ctx.arc(2.7, -0.9, 0.9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d8cfb4';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-3.2, -2.4);
  ctx.quadraticCurveTo(-7.4, -6, -9.2, -3.2);
  ctx.quadraticCurveTo(-9.6, -1.4, -8, -1.8);
  ctx.stroke();
  ctx.restore();

  // casting hand on the staff, clawed fingers
  limb(ctx, 1.5, -15, 4.8 + staffA * 2, -10.5, 2, skin);

  // orbiting motes of green power (more and brighter while casting)
  const motes = isAtk ? 5 : 3;
  for (let i = 0; i < motes; i++) {
    const ang = time * 2.4 + i * (TAU / motes) + seed;
    const r = 8 + charge * 3;
    ctx.fillStyle = `rgba(150, 255, 110, ${(0.45 + 0.35 * charge).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * r, -14 + Math.sin(ang) * r * 0.45, 0.9 + charge * 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

const UNIT_DRAW = {
  ork_night_goblin: drawNightGoblin,
  ork_forest_goblin: drawForestGoblin,
  ork_savage: drawSavageOrk,
  ork_black: drawBlackOrk,
  ork_troll: drawTroll,
  ork_giant: drawGiant,
  ork_shaman: drawShaman,
};

const SHADOW = {
  ork_night_goblin: [6.5, 3.2], ork_forest_goblin: [6.5, 3.2], ork_savage: [9, 4.4],
  ork_black: [10, 4.8], ork_troll: [11, 5.2], ork_giant: [10, 4.8], ork_shaman: [8.5, 4.2],
};

/**
 * drawOrkUnit(ctx, type, x, y, { state, phase, facing, time, buffed, flash, scale, seed })
 * `buffed` here means FRENZIED (shaman chant / warboss bellow / savage berserk): a
 * pulsing blood-red war glow instead of the defenders' golden ring.
 */
export function drawOrkUnit(ctx, type, x, y, opts = {}) {
  const meta = ORK_UNIT_TYPES[type];
  const draw = UNIT_DRAW[type];
  if (!meta || !draw) return;
  const {
    state = 'idle', phase = 0, facing = 1, time = 0,
    buffed = false, flash = 0, scale = 1, seed = 0,
  } = opts;
  const s = meta.baseScale * scale;
  ctx.save();
  ctx.translate(x, y);

  if (buffed && state !== 'death') {
    const glow = 0.4 + 0.3 * Math.sin(time * 11 + seed);
    ctx.strokeStyle = `rgba(232, 62, 38, ${glow.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 10 * s, 5.2 * s, 0, 0, TAU);
    ctx.stroke();
  }

  ctx.scale(facing * s, s);
  const [sx, sy] = SHADOW[type] || [8, 4];
  if (state === 'death') {
    const p = Math.max(0, Math.min(1, phase));
    const heavy = type === 'ork_giant' || type === 'ork_troll';
    const fall = heavy ? easeInCubic(Math.min(1, p * 1.25)) : easeOutCubic(p);
    shadow(ctx, sx + fall * 6, sy + fall * 1.6, 0.24);
    // heavies topple FORWARD (the giant's fall crushes what is in front of it)
    const dirSign = heavy ? 1 : -1;
    ctx.translate(fall * 5 * dirSign, -fall * 2);
    ctx.rotate(dirSign * fall * (Math.PI * 0.48));
    ctx.globalAlpha = p > 0.85 ? Math.max(0.25, 1 - (p - 0.85) * 4) : 1;
  } else {
    shadow(ctx, sx, sy, 0.28);
  }

  draw(ctx, {
    state,
    phase,
    time,
    seed,
    isWalk: state === 'walk',
    isAtk: state === 'attack',
  });

  if (flash > 0.05) {
    const a = Math.min(1, flash);
    const grad = ctx.createRadialGradient(0, -14, 1, 0, -14, 20);
    grad.addColorStop(0, `rgba(255, 248, 226, ${(0.5 * a).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 248, 226, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -14, 20, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

export function drawOrkPortrait(ctx, type, cx, cy, size = 34) {
  const meta = ORK_UNIT_TYPES[type];
  if (!meta) return;
  // Normalize the giants/trolls so every portrait reads at the same head size.
  const fit = 1.12 / meta.baseScale;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, TAU);
  ctx.clip();
  drawOrkUnit(ctx, type, cx - size * 0.04, cy + size * 0.36 + (meta.baseScale > 1.4 ? size * 0.06 : 0), {
    state: 'idle', phase: 0, facing: 1, time: 0.6, scale: (size / 32) * fit, seed: 3,
  });
  ctx.restore();
}

// ================================================================== siege engines
const WOOD_D = '#563a1f';
const WOOD_M = '#7a5530';
const WOOD_L = '#9a7445';
const HIDE = '#8a6a48';
const HIDE_D = '#6e5236';
const RUST = '#6b5a4a';
const BONE = '#e3d9bd';
const RED = '#a5261d';

function dirToAngle(dir) {
  switch (dir) {
    case 'right': return 0;
    case 'down': return Math.PI * 0.5;
    case 'left': return Math.PI;
    case 'up': return -Math.PI * 0.5;
    default: return 0;
  }
}

function crudeWheel(ctx, x, y, rot, big) {
  ctx.save();
  ctx.translate(x, y);
  const w = big ? 7 : 5.5;
  const h = big ? 3 : 2.5;
  ctx.fillStyle = big ? '#4a3420' : '#6f6a62';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-w, -h, w * 2, h * 2);
  ctx.strokeRect(-w, -h, w * 2, h * 2);
  const notch = ((rot % 1) + 1) % 1;
  ctx.fillStyle = big ? '#8a7a66' : '#4a4640';
  ctx.fillRect(-w + 1 + notch * (w * 2 - 4), -h, 2, h * 2);
  ctx.restore();
}

function wreck(ctx, pieces, extra) {
  ctx.fillStyle = 'rgba(22, 16, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 30, 20, 0, 0, TAU);
  ctx.fill();
  for (const [px, py, pw, ph, ang, col] of pieces) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = col || WOOD_M;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
    ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
    ctx.restore();
  }
  if (extra) extra();
}

function drawOrkLadder(ctx, x, y, opts) {
  const { dir = 'up', state = 'docked', hpPct = 1, scale = 1, time = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(dirToAngle(dir));
  const len = 54;
  const hw = 10.5;

  if (state === 'destroyed' || hpPct <= 0) {
    wreck(ctx, [
      [-18, -5, 15, 3.5, 0.4], [-3, 5, 17, 3, -0.5, BONE], [12, -6, 13, 3.5, 0.2],
      [-9, 0, 13, 3, 1.2], [7, 6, 12, 3, -1.1, BONE], [-15, 7, 11, 3, 0.7],
    ]);
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(22, 16, 10, 0.24)';
  ctx.fillRect(-len * 0.5 + 3, -hw + 4, len, hw * 2);

  // uneven rungs: alternating planks and lashed bones, deliberately crooked
  const rungX = [-0.43, -0.29, -0.12, 0.03, 0.17, 0.3, 0.43];
  const tilt = [0.12, -0.08, 0.15, -0.1, 0.05, -0.14, 0.09];
  rungX.forEach((fx, i) => {
    if (hpPct < 0.55 && (i === 2 || i === 4)) return;
    ctx.save();
    ctx.translate(fx * len, 0);
    ctx.rotate(tilt[i]);
    const bone = i % 3 === 1;
    ctx.fillStyle = bone ? BONE : WOOD_L;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.fillRect(-1.8, -hw - 0.5, 3.6, hw * 2 + 1);
    ctx.strokeRect(-1.8, -hw - 0.5, 3.6, hw * 2 + 1);
    if (bone) {
      ctx.fillStyle = BONE;
      ctx.beginPath();
      ctx.arc(0, -hw - 0.5, 2.4, 0, TAU);
      ctx.arc(0, hw + 0.5, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  });

  // two crooked rails (each is two poles lashed together)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, side * (hw - 0.2));
    ctx.rotate(side * 0.025);
    ctx.fillStyle = WOOD_D;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.fillRect(-len * 0.5, -2, len * 0.55, 4);
    ctx.strokeRect(-len * 0.5, -2, len * 0.55, 4);
    ctx.fillRect(-len * 0.02, -2.2, len * 0.52, 4.4);
    ctx.strokeRect(-len * 0.02, -2.2, len * 0.52, 4.4);
    // red rope binding where the poles overlap
    ctx.strokeStyle = '#b8402e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let rx = -2; rx <= 3; rx += 2.5) {
      ctx.moveTo(rx - 1.5, -2.4);
      ctx.lineTo(rx + 1.5, 2.4);
    }
    ctx.stroke();
    ctx.restore();
  }

  // jagged rusty spike-hooks on the wall end
  for (const hy of [-hw, hw]) {
    poly(ctx, [len * 0.5 - 2, hy - 2, len * 0.5 + 8, hy + (hy < 0 ? 3 : -3), len * 0.5 - 2, hy + 2], RUST, 1.1);
  }
  // tiny goblin skull fetish dangling at the foot
  const dang = Math.sin(time * 4) * 1.5;
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5 + 2, -hw);
  ctx.lineTo(-len * 0.5 - 2, -hw - 5 + dang);
  ctx.stroke();
  blob(ctx, -len * 0.5 - 2, -hw - 6.5 + dang, 2.2, 1.9, BONE, 0.9);

  if (hpPct < 0.65) {
    ctx.strokeStyle = '#1f160e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -hw - 2); ctx.lineTo(2, -hw + 3);
    ctx.moveTo(6, hw - 3); ctx.lineTo(12, hw + 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOrkTower(ctx, x, y, opts) {
  const { dir = 'left', state = 'approach', phase = 0, hpPct = 1, time = 0, scale = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (state === 'destroyed' || hpPct <= 0) {
    wreck(ctx, [
      [-14, -8, 28, 7, 0.3, WOOD_D], [9, -3, 26, 6, -0.6, HIDE], [-6, 9, 30, 7, -0.2, WOOD_D],
      [5, 10, 20, 6, 0.8], [-16, 3, 18, 5, 1.1, HIDE_D], [14, -10, 16, 5, -1.0],
    ], () => {
      ctx.fillStyle = RED;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(6, -1); ctx.lineTo(22, -8); ctx.lineTo(18, 1); ctx.lineTo(24, 5); ctx.closePath();
      ctx.fill(); ctx.stroke();
      blob(ctx, -4, -2, 3.2, 2.8, BONE, 1);
    });
    ctx.restore();
    return;
  }

  const ang = dirToAngle(dir);
  const wheelRot = state === 'approach' ? time * 1.6 : 0;
  const open = state === 'docked' ? Math.max(0, Math.min(1, phase || 1)) : 0;
  ctx.rotate(ang);
  const w = 44;
  const h = 40;

  ctx.fillStyle = 'rgba(20, 14, 8, 0.32)';
  ctx.fillRect(-w * 0.5 + 5, -h * 0.5 + 6, w + 4, h + 4);

  // mismatched wheels: wood at the back, stone at the front
  crudeWheel(ctx, -w * 0.32, -h * 0.5 - 3, wheelRot, true);
  crudeWheel(ctx, w * 0.3, -h * 0.5 - 3, wheelRot * 1.3, false);
  crudeWheel(ctx, -w * 0.32, h * 0.5 + 3, wheelRot, true);
  crudeWheel(ctx, w * 0.3, h * 0.5 + 3, wheelRot * 1.3, false);

  // lopsided base frame
  poly(ctx, [-w * 0.5, -h * 0.5 + 1, w * 0.5 - 1, -h * 0.5, w * 0.5, h * 0.5 - 1, -w * 0.5 + 1, h * 0.5], WOOD_D, 1.8);
  // stitched hide armour flaps on the flanks
  for (const sy of [-h * 0.5, h * 0.5 - 6]) {
    ctx.fillStyle = HIDE_D;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.fillRect(-w * 0.42, sy, w * 0.84, 6);
    ctx.strokeRect(-w * 0.42, sy, w * 0.84, 6);
    ctx.strokeStyle = '#d9c9a2';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1.5, 2]);
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, sy + 3);
    ctx.lineTo(w * 0.4, sy + 3);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ragged top deck (jagged plank ends)
  const tw = 36;
  const th = 32;
  poly(ctx, [
    -tw * 0.5, -th * 0.5, -tw * 0.2, -th * 0.5 - 2, tw * 0.15, -th * 0.5 + 1, tw * 0.5, -th * 0.5,
    tw * 0.5, th * 0.5, tw * 0.1, th * 0.5 + 2, -tw * 0.25, th * 0.5 - 1, -tw * 0.5, th * 0.5,
  ], WOOD_M, 1.8);
  ctx.strokeStyle = 'rgba(40, 26, 12, 0.5)';
  ctx.lineWidth = 1;
  for (let py = -th * 0.5 + 5; py < th * 0.5; py += 5.5) {
    ctx.beginPath();
    ctx.moveTo(-tw * 0.5, py + Math.sin(py) * 0.8);
    ctx.lineTo(tw * 0.5, py - Math.sin(py) * 0.8);
    ctx.stroke();
  }
  // sharpened stakes bristling from the back and sides
  for (let cx = -tw * 0.5 + 3; cx < tw * 0.5 - 6; cx += 8) {
    poly(ctx, [cx, -th * 0.5, cx + 2, -th * 0.5 - 6, cx + 4, -th * 0.5], WOOD_L, 1);
    poly(ctx, [cx, th * 0.5, cx + 2, th * 0.5 + 6, cx + 4, th * 0.5], WOOD_L, 1);
  }
  for (let cy = -th * 0.5 + 4; cy < th * 0.5 - 4; cy += 8) {
    poly(ctx, [-tw * 0.5, cy, -tw * 0.5 - 6, cy + 2, -tw * 0.5, cy + 4], WOOD_L, 1);
  }

  // war-gong on the deck
  blob(ctx, -8, 7, 4.2, 4.2, '#b08a3a', 1.2);
  ctx.strokeStyle = '#6e5320';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-8, 7, 2.2, 0, TAU);
  ctx.stroke();

  // THE JAW: the drawbridge is painted as a monstrous jaw with teeth on its lip
  const bl = 5 + open * 22;
  const bw = 22;
  ctx.fillStyle = open > 0.2 ? WOOD_L : WOOD_D;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(tw * 0.5 - 1, -bw * 0.5, bl, bw);
  ctx.strokeRect(tw * 0.5 - 1, -bw * 0.5, bl, bw);
  ctx.fillStyle = 'rgba(165, 38, 29, 0.75)';
  ctx.fillRect(tw * 0.5 + 1, -bw * 0.5 + 2, Math.max(0, bl - 6), 3);
  ctx.fillRect(tw * 0.5 + 1, bw * 0.5 - 5, Math.max(0, bl - 6), 3);
  ctx.fillStyle = BONE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  for (let ty = -bw * 0.5 + 2; ty < bw * 0.5 - 1; ty += 4) {
    ctx.beginPath();
    ctx.moveTo(tw * 0.5 - 1 + bl, ty);
    ctx.lineTo(tw * 0.5 - 1 + bl + 3.5, ty + 1.6);
    ctx.lineTo(tw * 0.5 - 1 + bl, ty + 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (open > 0.15) {
    ctx.strokeStyle = '#3a3630';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(tw * 0.5 - 2, -bw * 0.5 - 2);
    ctx.lineTo(tw * 0.5 + bl - 3, -bw * 0.5 + 2);
    ctx.moveTo(tw * 0.5 - 2, bw * 0.5 + 2);
    ctx.lineTo(tw * 0.5 + bl - 3, bw * 0.5 - 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // big tattered war banner with the white tusked-jaw glyph
  const wave = Math.sin(time * 6) * 2.6;
  ctx.fillStyle = RED;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.lineTo(-22, -11 + wave);
  ctx.lineTo(-18, -5 + wave * 0.5);
  ctx.lineTo(-23, 0 + wave);
  ctx.lineTo(-16, 1.5 + wave * 0.4);
  ctx.lineTo(-20, 5 + wave);
  ctx.lineTo(-4, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-12, -3 + wave * 0.5, 2.6, 0.3, Math.PI - 0.3);
  ctx.moveTo(-14, -1.5 + wave * 0.5); ctx.lineTo(-14.5, -5 + wave * 0.5);
  ctx.moveTo(-10, -1.5 + wave * 0.5); ctx.lineTo(-9.5, -5 + wave * 0.5);
  ctx.stroke();
  blob(ctx, -4, -2.5, 2.6, 2.6, BONE, 1.1);

  if (hpPct < 0.65) {
    ctx.strokeStyle = '#140e08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -11); ctx.lineTo(5, 3); ctx.lineTo(-3, 13);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOrkRam(ctx, x, y, opts) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, scale = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (state === 'destroyed' || hpPct <= 0) {
    wreck(ctx, [
      [-12, -6, 26, 6, 0.3, HIDE], [10, 4, 24, 6, -0.4], [-6, 9, 22, 5, -0.25, HIDE_D], [8, -8, 18, 5, 0.75, BONE],
    ], () => {
      blob(ctx, 16, 4, 5.5, 4.6, RUST, 1.2);
      poly(ctx, [19, 1, 25, -3, 21, 3], BONE, 0.9);
    });
    ctx.restore();
    return;
  }

  ctx.rotate(dirToAngle(dir));
  const w = 46;
  const h = 34;
  const wheelRot = state === 'approach' ? time * 2.2 : 0;
  let off = 0;
  if (state === 'attack') {
    if (phase < 0.45) off = -(phase / 0.45) * 10;
    else if (phase < 0.64) {
      const t = (phase - 0.45) / 0.19;
      off = -10 + t * t * 23;
    } else off = 13 * (1 - (phase - 0.64) / 0.36);
  }

  ctx.fillStyle = 'rgba(20, 14, 8, 0.3)';
  ctx.fillRect(-w * 0.5 + 4, -h * 0.5 + 5, w, h);
  crudeWheel(ctx, -w * 0.34, -h * 0.5 - 3, wheelRot, true);
  crudeWheel(ctx, w * 0.32, -h * 0.5 - 3, wheelRot * 1.2, false);
  crudeWheel(ctx, -w * 0.34, h * 0.5 + 3, wheelRot, true);
  crudeWheel(ctx, w * 0.32, h * 0.5 + 3, wheelRot * 1.2, false);

  // log tipped with an iron boar's head: tusks and painted red eyes
  ctx.save();
  ctx.translate(off, 0);
  ctx.fillStyle = '#5a3a1e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-w * 0.5 - 6, -4.8, w + 10, 9.6);
  ctx.strokeRect(-w * 0.5 - 6, -4.8, w + 10, 9.6);
  poly(ctx, [w * 0.5 + 2, -7.5, w * 0.5 + 10, -6, w * 0.5 + 15, -2, w * 0.5 + 16, 0, w * 0.5 + 15, 2, w * 0.5 + 10, 6, w * 0.5 + 2, 7.5], RUST, 1.5);
  ctx.fillStyle = '#4a3e34';
  ctx.beginPath();
  ctx.ellipse(w * 0.5 + 15, 0, 1.6, 2.4, 0, 0, TAU);
  ctx.fill();
  poly(ctx, [w * 0.5 + 11, -5.5, w * 0.5 + 16, -10, w * 0.5 + 13, -4.5], BONE, 1);
  poly(ctx, [w * 0.5 + 11, 5.5, w * 0.5 + 16, 10, w * 0.5 + 13, 4.5], BONE, 1);
  ctx.fillStyle = '#ff3a20';
  ctx.beginPath();
  ctx.arc(w * 0.5 + 8, -3.6, 1.1, 0, TAU);
  ctx.arc(w * 0.5 + 8, 3.6, 1.1, 0, TAU);
  ctx.fill();
  ctx.restore();

  // roof: patchwork of stitched hides stretched over bone ribs
  const patches = [
    [-w * 0.5, -h * 0.5, w * 0.36, h * 0.5, HIDE],
    [-w * 0.14, -h * 0.5, w * 0.3, h * 0.5, '#9b7a52'],
    [w * 0.16, -h * 0.5, w * 0.34, h * 0.5, HIDE_D],
    [-w * 0.5, 0, w * 0.28, h * 0.5, HIDE_D],
    [-w * 0.22, 0, w * 0.38, h * 0.5, '#7a5c3c'],
    [w * 0.16, 0, w * 0.34, h * 0.5, HIDE],
  ];
  for (const [px, py, pw, ph, c] of patches) {
    ctx.fillStyle = c;
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.strokeStyle = '#e0cfa6';
  ctx.lineWidth = 0.8;
  ctx.setLineDash([1.4, 1.8]);
  ctx.beginPath();
  for (const sx of [-w * 0.14, w * 0.16]) {
    ctx.moveTo(sx, -h * 0.5);
    ctx.lineTo(sx, h * 0.5);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // bone ribs
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 2;
  for (const rx of [-w * 0.34, -w * 0.02, w * 0.3]) {
    ctx.beginPath();
    ctx.moveTo(rx, -h * 0.5);
    ctx.quadraticCurveTo(rx + 3, 0, rx, h * 0.5);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
  // spiked ridge pole
  ctx.fillStyle = WOOD_D;
  ctx.fillRect(-w * 0.5, -2.5, w, 5);
  ctx.strokeRect(-w * 0.5, -2.5, w, 5);
  for (let sx = -w * 0.42; sx < w * 0.45; sx += 8) {
    poly(ctx, [sx, -2.5, sx + 2, -7, sx + 4, -2.5], '#8f8a80', 0.9);
  }
  // swinging trophy skull on a chain at the back
  const sw = Math.sin(time * 3.2) * 2;
  ctx.strokeStyle = '#5c5955';
  ctx.lineWidth = 1;
  ctx.setLineDash([1.5, 1.2]);
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.lineTo(-w * 0.5 - 6, sw);
  ctx.stroke();
  ctx.setLineDash([]);
  blob(ctx, -w * 0.5 - 8, sw, 2.6, 2.3, BONE, 1);

  if (hpPct < 0.65) {
    ctx.strokeStyle = '#140e08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12); ctx.lineTo(4, -2); ctx.lineTo(12, 9);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawOrkSiege(ctx, type, x, y, opts = {}) {
  if (type === 'ladder') drawOrkLadder(ctx, x, y, opts);
  else if (type === 'tower') drawOrkTower(ctx, x, y, opts);
  else if (type === 'ram') drawOrkRam(ctx, x, y, opts);

  if (opts.flash && opts.flash > 0.05) {
    const a = Math.min(1, opts.flash);
    const r = 26 * (opts.scale || 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(x, y - 6, 1, x, y - 6, r);
    grad.addColorStop(0, `rgba(255, 240, 210, ${(0.4 * a).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 240, 210, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 6, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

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
