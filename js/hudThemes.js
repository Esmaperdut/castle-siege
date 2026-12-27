// js/hudThemes.js
// What the battle HUD is made of, by race: the enemy warlord's panel by his
// army, the others by the race the player defends with. The HUD's parts stay in the same places
// in every match (js/hud.js); a race only changes the plate behind each of them (drawn here, as SVG,
// at the panel's own size) and the colours and bars (css/style.css, [data-race=...] on each panel).
//
// A new race: add a painter to PLATES (w, h: the panel's size in px of a 1280 px wide frame; id: which
// panel) and a [data-race] block in the CSS. A race without one gets the plain war-table plate.

const INK = '#0c0d0b';

/** Small repeatable random numbers: a panel's dents are the same in every match. */
function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const P = (pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

// ---------------------------------------------------------------- the plain plate
function tablePlate(w, h) {
  const c = 9, o = 0.75;
  const pts = [[c, o], [w - o, o], [w - o, h - c], [w - c, h - o], [o, h - o], [o, c]];
  return `<polygon points="${P(pts)}" fill="#14181d" fill-opacity=".94" stroke="#59616b" stroke-width="1.5"/>`
    + `<path d="M${c + 1} 3H${w - 3}" stroke="#fff" stroke-opacity=".09"/>`
    + `<path d="M1.5 ${c + 1}V${h - 2}" stroke="var(--hud-accent)" stroke-width="3"/>`;
}

// ---------------------------------------------------------------- Ork Horde: hammered scrap
/** A beaten edge from a to b: short straight runs, never quite in line. */
function beaten(r, x0, y0, x1, y1, amp, step) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / step)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, out = [];
  for (let i = 0; i < n; i++) {
    const t = (i + (i ? (r() - 0.5) * 0.5 : 0)) / n, d = i ? (r() - 0.5) * 2 * amp : 0;
    out.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
  }
  return out;
}
const rivet = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#8b8f7c" stroke="${INK}" stroke-width="1.5"/><circle cx="${x - 0.8}" cy="${y - 0.9}" r=".9" fill="#dfe2cf"/>`;
/** A tusk rooted at (x, y), curving out; sx, sy: which way (1 or -1). */
const tusk = (x, y, sx, sy, k = 1) => `<g transform="translate(${x} ${y}) scale(${sx * k} ${sy * k})">`
  + `<path d="M-6 3C1 5 11 1 13-14C6-9-1-9-8-8Z" fill="#e9dfbd" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
  + '<path d="M-3 .6C4 .8 8.6-3.5 10.6-8" fill="none" stroke="#a8966a" stroke-width="1.4"/>'
  + `<path d="M-10-10L-3-10.500L-2 5L-10 5Z" fill="#6d4526" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/></g>`;

const ORK_SEED = { foe: 11, keep: 29, muster: 47, lord: 83 };
function orkPlate(w, h, id) {
  const r = dice(ORK_SEED[id] || 5), top = id === 'foe' || id === 'keep';
  const edge = [...beaten(r, 2, 3, w - 3, 2, 1.7, 34), ...beaten(r, w - 2, 2, w - 3, h - 3, 1.3, 24),
    ...beaten(r, w - 3, h - 3, 3, h - 2, 1.7, 34), ...beaten(r, 3, h - 2, 2, 3, 1.3, 24)];
  const uid = `ork-${id}`;
  let s = `<defs><clipPath id="${uid}"><polygon points="${P(edge)}"/></clipPath></defs>`;
  s += `<polygon points="${P(edge)}" fill="#2a2c23"/><g clip-path="url(#${uid})">`;
  // plates of different scrap, hammered over one another
  const seam = Math.round(w * (id === 'muster' ? 0.42 : 0.58));
  s += `<polygon points="${seam},0 ${w},0 ${w},${h} ${seam + 9},${h}" fill="#23241d"/>`;
  s += `<path d="M${seam} 0L${seam + 9} ${h}" stroke="${INK}" stroke-width="2"/><path d="M${seam + 2} 0L${seam + 11} ${h}" stroke="#4a4d3d" stroke-width="1"/>`;
  // scratches and rust
  for (let i = 0; i < w / 34; i++) {
    const x = r() * w, y = r() * h, l = 8 + r() * 16;
    s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${l.toFixed(0)}-${(l * 0.35).toFixed(0)}" stroke="${r() < 0.4 ? '#6e3f20' : '#474a3a'}" stroke-width="${(0.8 + r()).toFixed(1)}" stroke-opacity=".75"/>`;
  }
  // dags: the row of painted teeth, on the side that faces the field
  const y0 = top ? h : 0, d = top ? -1 : 1;
  let teeth = `M0 ${y0}`;
  for (let x = 0; x < w; x += 14) teeth += `L${x + 7} ${y0 + d * (top ? 9 : 10)}L${x + 14} ${y0}`;
  s += `<path d="${teeth}Z" fill="#86a83a" stroke="${INK}" stroke-width="1.2"/>`;
  s += '</g>';
  s += `<polygon points="${P(edge)}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  s += `<polygon points="${P(edge)}" fill="none" stroke="#7c8465" stroke-width="1.1" stroke-linejoin="round" transform="translate(${w * 0.004} ${h * 0.02}) scale(.992 .96)" stroke-opacity=".7"/>`;
  // tusks on the corner that faces the field
  const right = id === 'foe' || id === 'muster';
  s += tusk(right ? w - 3 : 3, top ? h - 9 : 9, right ? 1 : -1, top ? -1 : 1, 0.92);
  const ry = top ? 8 : h - 8;
  s += rivet(right ? w - 9 : 9, ry) + rivet(right ? 9 : w - 9, top ? 8 : h - 8);
  return s;
}

// ---------------------------------------------------------------- the castle's own: battlement and banner
// Below, the recruits and the Commander stand behind a stretch of battlements; above, the enemy and
// the castle are read off two blue banners hung from a gilt rail. Both in the garrison's azure and gold.
const AZURE = '#1f3558', AZURE_D = '#182a47', GILT = '#d9a441', STONE = '#a39f94', STONE_D = '#6f6c66';
function castlePlate(w, h, id) {
  const uid = `castle-${id}`;
  let s = '';
  if (id === 'foe' || id === 'keep') {
    // the banner: its lower edge cut in dags, each hemmed in gold
    const n = Math.round(w / 40), dw = (w - 8) / n;
    let edge = `M4 5H${w - 4}V${h - 9}`;
    for (let i = 0; i < n; i++) { const x = w - 4 - i * dw; edge += `L${(x - dw / 2).toFixed(1)} ${h - 1}L${(x - dw).toFixed(1)} ${h - 9}`; }
    s += `<defs><clipPath id="${uid}"><path d="${edge}Z"/></clipPath></defs><path d="${edge}Z" fill="${AZURE}"/><g clip-path="url(#${uid})">`;
    for (let i = 0; i < w / 40; i++) s += `<path d="M${i * 40 + 22} 5V${h}" stroke="${AZURE_D}" stroke-width="7" stroke-opacity=".6"/>`; // folds
    s += `<path d="${edge}Z" fill="none" stroke="${GILT}" stroke-width="7"/></g><path d="${edge}Z" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<rect x="0" y="0" width="${w}" height="6" rx="3" fill="${GILT}" stroke="${INK}" stroke-width="2"/><path d="M4 2H${w - 4}" stroke="#fbe3a2" stroke-width="1.2"/>`;
    for (const x of [3, w - 3]) s += `<circle cx="${x}" cy="3" r="5" fill="${GILT}" stroke="${INK}" stroke-width="2"/>`;
    return s;
  }
  // the battlements: merlons along the top, dressed stone, and the blue behind the men
  const step = 30, mer = 18, top = 7;
  let wall = `M1 ${h - 1}V1`;
  for (let x = 1; x + mer < w; x += step) wall += `H${Math.min(w - 1, x + mer)}V${top}H${Math.min(w - 1, x + step)}V${x + step + mer < w ? 1 : top}`;
  wall += `H${w - 1}V${h - 1}Z`;
  s += `<path d="${wall}" fill="${STONE}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += `<path d="M2 ${h - 4}H${w - 2}" stroke="${STONE_D}" stroke-width="5"/>`;
  s += `<rect x="5" y="${top + 2.5}" width="${w - 10}" height="${h - top - 7}" fill="${AZURE}" stroke="${INK}" stroke-width="1.6"/>`;
  s += `<rect x="7" y="${top + 4.5}" width="${w - 14}" height="${h - top - 11}" fill="none" stroke="${GILT}" stroke-width="1.2"/>`;
  return s;
}

const PLATES = { ork: orkPlate, human: castlePlate };

/** The enemy armies with a style of their own. (The human one is the castle garrison's, in the player's blue.) */
const FOE_SKINS = new Set(['ork']);
/** What the enemy warlord's panel wears: his army's style or, until it has one, the player's `race`. */
export const foeSkin = (faction, race) => (FOE_SKINS.has(faction) ? faction : race);

/** The plate behind panel `id` (w x h px), as an SVG string. */
export function plateSvg(race, id, w, h) {
  const paint = PLATES[race] || tablePlate;
  return `<svg class="plate" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${paint(w, h, id)}</svg>`;
}

// ---------------------------------------------------------------- arms and faces
/** An army's mark, 24 x 24, one colour (currentColor). */
const EMBLEMS = {
  human: 'M12 2l8 3v6c0 5.5-3.3 9-8 11-4.7-2-8-5.5-8-11V5l8-3zm-1.3 4v4H7v2.600h3.700V18h2.600v-5.400H17V10h-3.700V6h-2.600z',
  ork: 'M3 8c0-3.5 4-6 9-6s9 2.5 9 6v5l-2 3v5l-2.5-4h-9L5 21v-5l-2-3V8zm4 1.2 3.6 2.600L6.5 12.5 7 9.200zm10 0-3.6 2.6 4.1.7-.5-3.300zM9 14.200h6v1.300H9z',
  undead: 'M12 2c5 0 8 3.2 8 7.8 0 2.7-1.2 4.5-3 5.700V20h-2.200v-2.500h-1.500V20h-2.600v-2.500H9.200V20H7v-4.500c-1.8-1.2-3-3-3-5.700C4 5.2 7 2 12 2zM8.7 8.500a2 2 0 100 4 2 2 0 000-4zm6.6 0a2 2 0 100 4 2 2 0 000-4z',
  lily: 'M12 1.500c2.6 3 3 5.6 1.5 9.5 1-2.9 3-4.5 5-4.5 2.3 0 3.5 1.7 3.5 3.6 0 2.2-1.6 3.7-3.7 3.7 0-1.3-.6-1.9-1.3-1.9-1 0-1.9 1-2.3 2.600H17v2.200h-3.300c.2 2.4-.5 4.3-1.7 5.8-1.2-1.5-1.9-3.4-1.7-5.800H7v-2.200h2.300C8.9 12.9 8 11.9 7 11.900c-.7 0-1.3.6-1.3 1.900C3.6 13.8 2 12.3 2 10.1 2 8.2 3.2 6.5 5.5 6.500c2 0 4 1.6 5 4.500C9 7.1 9.4 4.5 12 1.500z',
  dwarf: 'M4 3h13l3 3v4l-3 1h-3.500v11h-3V11H4V3zm2.5 2.500v3h2v-3h-2z',
  castle: 'M3 22V9H1.500V2H6v3h3.500V2h5v3H18V2h4.500v7H21v13h-6.500v-6a2.5 2.5 0 00-5 0v6H3z',
  random: 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1.3 13.500h2.600V18h-2.600v-2.500zM12 6c2.5 0 4.2 1.4 4.2 3.5 0 1.5-.8 2.4-1.8 3.1-.8.6-1.1 1-1.1 1.800h-2.600c0-1.8.7-2.7 1.8-3.5.7-.5 1-.8 1-1.4 0-.7-.6-1.2-1.5-1.2-1 0-1.6.6-1.7 1.600H7.800C7.9 7.5 9.5 6 12 6z',
};
export const emblemSvg = (army, cls = 'emblem') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${EMBLEMS[army] || EMBLEMS.human}"/></svg>`;

export const ARMY_NAMES = { human: 'Human Host', ork: 'Ork Horde', undead: 'Undead Host', lily: 'Lily Kingdom', dwarf: 'Grudge Hold' };

/** Whose face stands for each warlord: one of the soldiers he brings (warlords have no art of their own, but the dwarf king). */
export const WARLORD_FACE = {
  ironmaw: 'invader_knight', vesper: 'invader_archer',
  gorgrak: 'ork_black', skabnatch: 'ork_night_goblin', grubnak: 'ork_cave_goblin', ulka: 'ork_wolf_rider',
  vaelith: 'undead_wraith', tallow: 'undead_widow',
  valmont: 'lily_tourney', ysolde: 'lily_maiden', perrin: 'lily_pegasus',
  hargrim: 'dwarf_king', brunna: 'dwarf_gunner', skarn: 'dwarf_berserker',
};
