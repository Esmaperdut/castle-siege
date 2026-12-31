// js/hudThemes.js
// What the battle HUD is made of, by race: the enemy warlord's panel by his
// army, the others by the race the player defends with. The HUD's parts stay in the same places
// in every match (js/hud.js); a race only changes the plate behind each of them (drawn here, as SVG,
// at the panel's own size) and the colours and bars (css/style.css, [data-race=...] on each panel).
//
// A new race: add a painter to PLATES (w, h: the panel's size in px of a 1280 px wide frame; id: which
// panel), a mark to EMBLEMS and a [data-race] block in the CSS. A race without one gets the plain war-table
// plate. tests/hud-preview.html shows every army's, over a real battle.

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

/** The picture `s` of a w x h panel turned left to right and upside down, as asked. */
const flipped = (s, w, h, x, y) => (x || y ? `<g transform="translate(${x ? w : 0} ${y ? h : 0}) scale(${x ? -1 : 1} ${y ? -1 : 1})">${s}</g>` : s);

// ---------------------------------------------------------------- the Undead: a grave slab, split, with the cold light under it
const line = (d, c, w, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`;
const BONE = '#d9d6bf', BONE_D = '#8f8f7c', SOUL = '#6ff0b4';
function gravePlate(w, h, id) {
  const uid = `grave-${id}`, r = dice(17), top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord';
  // cut square above, broken off below
  const low = [];
  for (let x = w - 16; x > 14; x -= 15 + r() * 13) low.push([x, h - 2 - r() * 7]);
  const edge = [[7, 2], [w - 7, 2], [w - 7, 5], [w - 2, 5], [w - 2, h - 12], [w - 7, h - 5], ...low, [6, h - 6], [2, h - 14], [2, 5], [7, 5]];
  let s = `<defs><clipPath id="${uid}"><polygon points="${P(edge)}"/></clipPath></defs><polygon points="${P(edge)}" fill="#20262b"/><g clip-path="url(#${uid})">`;
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h; s += line(`M${x.toFixed(0)} ${y.toFixed(0)}l${(3 + r() * 9).toFixed(0)} ${(r() * 3 - 1).toFixed(0)}`, r() < 0.5 ? '#2f383d' : '#151a1e', 1.4); }
  // the line a mason cut round it, when somebody still cared
  s += `<path d="M9 8H${w - 9}V${h}M9 8V${h}" fill="none" stroke="#0f1417" stroke-width="2"/><path d="M10.200 9.400H${w - 10}" stroke="#3f4a4e" stroke-width="1"/>`;
  // the split, and what shines through it (beside his face: never behind the words)
  const c = { foe: 65, keep: w - 97, muster: 57, lord: w - 62 }[id] ?? 65, crack = `M${c + 1} 0l-4 10 5 9-6 12 5 9-6 12 4 8-3 14`;
  s += line(crack, SOUL, 9, 0.12) + line(crack, INK, 5) + line(crack, SOUL, 1.7);
  for (const [x, y, d] of [[c - 3, 10, 'l-9-3-6 2'], [c - 4, 52, 'l-8 7-9 1'], [c - 3, 60, 'l10 4 14-2']]) s += line(`M${x} ${y}${d}`, INK, 3.4) + line(`M${x} ${y}${d}`, SOUL, 1.1, 0.8);
  s += `<path d="M0 ${h}V${h - 7}H${w}V${h}Z" fill="${SOUL}" fill-opacity=".16"/></g>`;
  s += `<polygon points="${P(edge)}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M8.500 3.600H${w - 8.5}" stroke="#77858a" stroke-width="1.1"/>`;
  // somebody pulls himself up by its edge
  const y0 = h * (top ? 0.43 : 0.3);
  for (const [y, l] of [[y0, 13], [y0 + 8, 17], [y0 + 16, 16], [y0 + 24, 11]]) {
    const k = w - l, d = `M${w + 7} ${y - 1}L${w - 3} ${y - 3}M${w - 4} ${y - 3}L${k} ${y + 1}`;
    s += line(d, INK, 8.5) + line(d, BONE, 4.8) + line(`M${w + 5} ${y + 0.6}L${w - 2} ${y - 1.2}`, BONE_D, 1.3) + `<circle cx="${w - 3.5}" cy="${y - 3}" r="3.200" fill="${BONE}" stroke="${INK}" stroke-width="1.3"/>`;
  }
  return flipped(s, w, h, left, !top); // (the hand on the side of the field, the broken edge towards it)
}

// ---------------------------------------------------------------- the Grudge Hold: forged iron, copper edging, runes still hot
const COPPER = '#c9803f', COPPER_L = '#f0b377', COPPER_D = '#7a4520', EMBER = '#ff9a3c';
function forgePlate(w, h, id) {
  const top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord';
  // corners cut in steps, as they cut their halls
  const steps = (i) => `M${10 + i} ${1 + i}H${w - 10 - i}V${5 + i}H${w - 5 - i}V${10 + i}H${w - 1 - i}V${h - 10 - i}H${w - 5 - i}V${h - 5 - i}H${w - 10 - i}V${h - 1 - i}H${10 + i}V${h - 5 - i}H${5 + i}V${h - 10 - i}H${1 + i}V${10 + i}H${5 + i}V${5 + i}H${10 + i}Z`;
  let s = `<path d="${steps(0)}" fill="${COPPER}" stroke="${INK}" stroke-width="2.5"/><path d="M11 2.800H${w - 11}" stroke="${COPPER_L}" stroke-width="1.3"/>`;
  s += `<path d="${steps(4)}" fill="#2b2624" stroke="${INK}" stroke-width="2"/>`;
  for (let x = 62; x < w - 30; x += 46) s += `<path d="M${x} 7V${h - 14}" stroke="#231e1d" stroke-width="2"/><path d="M${x + 1.6} 7V${h - 14}" stroke="#3b3431" stroke-width="1"/>`; // plate beside plate
  // the band below: their angular key
  const y = h - 13.5, x1 = w - 27;
  s += `<path d="M14 ${y}H${x1}V${h - 6}H14Z" fill="${COPPER_D}" stroke="${INK}" stroke-width="1.6"/>`;
  let key = '';
  for (let x = 18; x + 11 < x1; x += 13) key += `M${x} ${h - 8}L${x + 5} ${y + 2.2}L${x + 10} ${h - 8}`;
  s += `<path d="${key}" fill="none" stroke="${COPPER_L}" stroke-width="1.7"/>`;
  // the post at the end, three runes in it: wrong, debt, axe
  s += `<path d="M${w - 25} 5V${h - 5}H${w - 10}V${h - 10}H${w - 5}V10H${w - 10}V5Z" fill="#3a322e" stroke="${INK}" stroke-width="2"/>`;
  for (const [d, ry] of [['M0 0V12M0 1L7 5M0 6L7 10', h / 2 - 25], ['M0 12V0L7 5L0 9M4 8L7 12', h / 2 - 6], ['M3.500 0V12M0 4L3.500 0L7 4M0 8.500H7', h / 2 + 13]]) for (const [c, k, o] of [[EMBER, 5, 0.22], [EMBER, 2, 1]]) s += `<path transform="translate(${w - 18.5} ${ry})" d="${d}" fill="none" stroke="${c}" stroke-width="${k}" stroke-opacity="${o}"/>`;
  for (const [x, ry] of [[5.8, h / 2], [w - 2.5, h / 2]]) s += `<circle cx="${x - 2}" cy="${ry}" r="3.400" fill="${COPPER_L}" stroke="${INK}" stroke-width="1.6"/>`;
  return flipped(s, w, h, left, !top);
}

// ---------------------------------------------------------------- the Lily Kingdom: a knight's pennon on his lance
const ROSE = '#74202c', ROSE_D = '#5f1823', CREAM = '#f3e8cf';
function pennonPlate(w, h, id) {
  const uid = `pennon-${id}`, m = (h + 7) / 2;
  const edge = `M10 7H${w + 3}L${w - 15} ${m}L${w + 3} ${h - 1}Q${w * 0.72} ${h - 5} ${w * 0.5} ${h - 2}T10 ${h - 3}Z`;
  let s = `<defs><clipPath id="${uid}"><path d="${edge}"/></clipPath></defs><path d="${edge}" fill="${ROSE}"/><g clip-path="url(#${uid})">`;
  for (let i = 0; i < 6; i++) s += `<path d="M${i * 58 + 40} 0q8 ${h / 2} -2 ${h}" fill="none" stroke="${ROSE_D}" stroke-width="13" stroke-opacity=".7"/>`; // it stirs
  // sown with lilies
  for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) s += `<path transform="translate(${62 + i * 25 + (j % 2) * 12.5} ${10 + j * 19}) scale(.58)" fill="#e9b0a4" fill-opacity=".13" d="${EMBLEMS.lily}"/>`;
  s += `<path d="${edge}" fill="none" stroke="${CREAM}" stroke-width="8"/><path d="${edge}" fill="none" stroke="${GILT}" stroke-width="4.500"/></g><path d="${edge}" fill="none" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>`;
  // the lance, in his two colours, its point towards you
  s += `<defs><clipPath id="${uid}-l"><path d="M0 1H${w - 2}V8H0Z"/></clipPath></defs><path d="M0 1H${w - 2}V8H0Z" fill="${CREAM}"/><g clip-path="url(#${uid}-l)">`;
  for (let x = -6; x < w; x += 20) s += `<path d="M${x} 9L${x + 9} 0H${x + 18}L${x + 9} 9Z" fill="#c23a3f"/>`;
  s += `</g><path d="M0 1H${w - 2}V8H0Z" fill="none" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/>`;
  s += `<path d="M${w - 3} -1.500L${w + 17} 4.500L${w - 3} 10.500Z" fill="#dfe4e8" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/><path d="M${w - 1} 4.300H${w + 10}" stroke="#8d979f" stroke-width="1.300"/>`;
  s += `<path d="M9 -2.500L19 1V8L9 11.500Z" fill="${GILT}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  return flipped(s, w, h, id === 'keep' || id === 'lord', false); // (the point always towards the field)
}

// ---------------------------------------------------------------- the Patient Dynasty: a temple gate, under a winged sun
// The gate stands upright in every corner (never flipped upside down): leaning walls, a gold roll, and a cornice of
// palm leaves with the sun on it. The enemy's is violet; the garrison's lapis, like the cloth its soldiers wear.
const LACQ = '#231d33', VIOLET = '#6d50a4', SUN = '#f0b532', SUN_L = '#ffe9a6';
function tombPlate(w, h, id) {
  const own = id !== 'foe', body = own ? '#17233a' : LACQ, hue = own ? '#2f5fa6' : VIOLET, dim = own ? '#24406e' : '#453070', cut = own ? '#33486e' : '#4a3d68';
  const y = 11, m = w / 2;
  let s = `<path d="M7 ${y}H${w - 7}L${w - 1.5} ${h - 1.5}H1.5Z" fill="${body}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  // what is written on it, cut small into the wall's end: an eye, water, a loaf, the sun
  const x = id === 'keep' || id === 'lord' ? 15 : w - 15, gap = (h - y - 20) / 3, k0 = y + 11;
  s += line(`M${x - 5} ${k0}Q${x} ${k0 - 5} ${x + 5} ${k0}Q${x} ${k0 + 4} ${x - 5} ${k0}M${x} ${k0 + 2.5}l-3 4`, cut, 1.5) + `<circle cx="${x}" cy="${k0 - 0.4}" r="1.400" fill="${cut}"/>`;
  s += line(`M${x - 5} ${k0 + gap + 2}l2.500-2.500 2.500 2.500 2.500-2.500 2.500 2.500`, cut, 1.6) + `<path d="M${x - 4.5} ${k0 + gap * 2 + 2}a4.500 4.500 0 0 1 9 0Z" fill="${cut}"/><circle cx="${x}" cy="${k0 + gap * 3 - 0.5}" r="3" fill="none" stroke="${cut}" stroke-width="1.500"/>`;
  // the walls' edge in gold, and the ground line
  s += `<path d="M9.500 ${y + 3}L4.600 ${h - 4.5}H${w - 4.6}L${w - 9.5} ${y + 3}" fill="none" stroke="${SUN}" stroke-width="1.300" stroke-linejoin="round"/>`;
  // the cornice: palm leaves, quiet, leaning outwards; and the roll under it
  s += `<path d="M7 ${y}Q6 4 1 1H${w - 1}Q${w - 6} 4 ${w - 7} ${y}Z" fill="${dim}" stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/>`;
  const n = Math.round((w - 14) / 9), out = (v) => (v - m) * (1 + 8 / w) + m;
  for (let i = 1; i < n; i++) { const v = 7 + (i * (w - 14)) / n; s += `<path d="M${v.toFixed(1)} ${y - 1}L${out(v).toFixed(1)} 3" stroke="${hue}" stroke-width="3.200"/>`; }
  s += line(`M5.500 ${y}H${w - 5.5}`, INK, 5.6) + line(`M5.500 ${y}H${w - 5.5}`, SUN, 3) + line(`M7 ${y - 0.8}H${w - 7}`, SUN_L, 0.9);
  // the winged sun
  const wing = (k) => `<g transform="translate(${m} 6) scale(${k} 1)"><path d="M5-3.500C16-6 34-6.500 48-6L44-2.800 39-2.600 36 .2 30 .2 27 2.800 20 2.600 17 4.600 5 4.500Z" fill="${SUN}" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"/><path d="M8-1.600C18-3.600 30-4 41-4M8 1C15-.4 22-1 29-1.200" fill="none" stroke="${hue}" stroke-width="1.500"/></g>`;
  s += wing(1) + wing(-1) + `<circle cx="${m}" cy="6" r="7" fill="#e8622c" stroke="${INK}" stroke-width="2"/><path d="M${m - 3.6} 3.600a4.400 4.400 0 0 1 4-2.200" fill="none" stroke="#ffc08a" stroke-width="1.500" stroke-linecap="round"/>`;
  return s;
}

// ---------------------------------------------------------------- the Undercity: stolen cloth, stitched together and gnawed
const PLUM = '#3f2846', PLUM_L = '#553660', STITCH = '#cdb98c', GLOW = '#ffdf3d', TAIL = '#e8a199';
function patchPlate(w, h, id) {
  const uid = `patch-${id}`, r = dice({ foe: 7, keep: 23, muster: 41, lord: 59 }[id] || 3), top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord';
  // straight where it was hemmed; along the other edge somebody has been eating
  let low = `L${w - 3} ${h - 5}`;
  for (let x = w - 3; x > 14;) {
    const run = 16 + r() * 30, bite = 7 + r() * 5, a = Math.max(8, x - run), b = Math.max(4, a - bite * 2);
    low += `L${a.toFixed(1)} ${(h - 2 - r() * 2).toFixed(1)}`;
    if (b > 8) low += `q-1.500-${(bite * 0.55).toFixed(1)} -${(bite * 0.66).toFixed(1)}-${(bite * 0.4).toFixed(1)}t-${(bite * 0.7).toFixed(1)}-1t-${(bite * 0.64).toFixed(1)} ${(bite * 0.5).toFixed(1)}`;
    x = b;
  }
  const edge = `M4 3L${w * 0.4} 2L${w - 4} 3.500${low}L3 ${h - 3}Z`;
  let s = `<defs><clipPath id="${uid}"><path d="${edge}"/></clipPath></defs><path d="${edge}" fill="${PLUM}"/><g clip-path="url(#${uid})">`;
  const a = Math.round(w * 0.37), b = Math.round(w * 0.71);
  s += `<path d="M${a} 0H${b}L${b + 6} ${h}H${a - 5}Z" fill="#37233e"/><path d="M${b} 0H${w}V${h}H${b + 6}Z" fill="${PLUM_L}"/>`;
  for (let i = 0; i < 9; i++) s += line(`M${b + 8 + i * 13} 0L${b - 20 + i * 13} ${h}`, '#4b3055', 2.6); // striped, once a curtain
  const seamAt = (d) => line(d, '#281730', 1.6) + `<path d="${d}" fill="none" stroke="${STITCH}" stroke-width="5" stroke-dasharray="1.300 6" stroke-opacity=".26"/>`;
  s += seamAt(`M${a} 0L${a - 5} ${h}`) + seamAt(`M${b} 0L${b + 6} ${h}`) + '</g>';
  s += `<path d="${edge}" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>`;
  s += `<path d="M9 7.500H${w - 10}" fill="none" stroke="${STITCH}" stroke-width="1.500" stroke-dasharray="6 4"/>`;
  s = flipped(s, w, h, left, !top);
  // a hole at the end, and who looks out of it (the right way up in every corner)
  const x = left ? 19 : w - 19, y = h * 0.5 + (top ? -2 : 2), k = left ? -1 : 1;
  s += `<g transform="translate(${x} ${y}) scale(${k} 1)"><path d="M-14 4Q-16-8-8-14T8-13T14 1T8 14T-8 14T-14 4Z" fill="#150a18" stroke="${STITCH}" stroke-width="1.300" stroke-dasharray="2.500 2.500"/>`;
  s += `<path d="M-9-4Q-12-11-5.500-11-3-10.500-2.500-7H2.500Q3-10.500 5.500-11 12-11 9-4 8 4 3 8.500H-3Q-8 4-9-4Z" fill="#4b3a3c"/>`;
  for (const ex of [-4.4, 4.4]) s += `<circle cx="${ex}" cy="-1.500" r="4.600" fill="${GLOW}" fill-opacity=".2"/><path d="M${ex + (ex < 0 ? -2.8 : 2.8)}-3.600Q${ex} -3.200 ${ex + (ex < 0 ? 2.4 : -2.4)} .8Q${ex + (ex < 0 ? -2.4 : 2.4)} 1.400 ${ex + (ex < 0 ? -2.8 : 2.8)}-3.600Z" fill="${GLOW}"/>`;
  s += `<path d="M-1.800 5.800H1.800L0 7.800Z" fill="${TAIL}"/><path d="M-1.500 8.800H1.500V12H-1.500Z" fill="#fff4d8"/><path d="M0 8.800V12" stroke="#150a18" stroke-width=".8"/></g>`;
  // a tail hangs out from under the cloth
  const tail = `M${w - 40} ${h - 5}C${w - 42} ${h + 4} ${w - 58} ${h + 5} ${w - 66} ${h}S${w - 84} ${h - 4} ${w - 90} ${h + 3}`;
  return s + flipped(line(tail, INK, 5.6) + line(tail, TAIL, 2.6), w, h, left, !top);
}

// ---------------------------------------------------------------- the Sunless: black ice, antlers, and the sun that went out
const HOT = '#ee4b93', FROST = '#c9d3e2', HORN = '#ecdfbd';
function nightPlate(w, h, id) {
  const uid = `night-${id}`, r = dice({ foe: 13, keep: 31, muster: 53, lord: 71 }[id] || 3), top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord', y = h - 8;
  // broken off above in long flat faces, icicles below
  let low = '';
  for (let x = w - 30; x > 8;) { const k = 6 + r() * 9, l = 3 + r() * 9; low += `L${x.toFixed(1)} ${y}L${(x - k * 0.45).toFixed(1)} ${(y + l).toFixed(1)}L${Math.max(6, x - k).toFixed(1)} ${y}`; x -= k + (r() < 0.35 ? 8 + r() * 14 : 0.5); }
  const edge = `M6 5L${w * 0.3} 2L${w * 0.66} 4.500L${w - 8} 2L${w - 2} 12V${y - 6}L${w - 12} ${y + 3}L${w - 26} ${y}${low}L2 ${y - 5}Z`;
  let s = `<defs><clipPath id="${uid}"><path d="${edge}"/></clipPath></defs><path d="${edge}" fill="#20222c"/><g clip-path="url(#${uid})">`;
  for (const [p, c] of [[[[0, 0], [w * 0.3, 0], [w * 0.18, h]], '#282b37'], [[[w * 0.3, 0], [w * 0.52, h], [w * 0.18, h]], '#1b1c25'], [[[w * 0.66, 0], [w * 0.84, h], [w * 0.52, h]], '#272a36'], [[[w * 0.84, h], [w, 0], [w, h]], '#2d303d']]) s += `<polygon points="${P(p)}" fill="${c}"/>`;
  s += `<path d="M0 ${y - 1.5}H${w}V${h + 6}H0Z" fill="${FROST}"/><path d="M0 ${y + 1.5}H${w}V${h + 6}H0Z" fill="#8f9db4"/></g>`; // rime along the edge
  s += `<path d="${edge}" fill="none" stroke="${INK}" stroke-width="3.200" stroke-linejoin="round"/>` + line(`M8 6.500L${w * 0.3} 4.200L${w * 0.66} 6.700L${w - 9} 4.500`, '#6a6e7d', 1.2);
  s = flipped(s, w, h, left, !top);
  // the black sun under a pair of antlers: upright in every corner
  const cx = left ? 21 : w - 21, cy = h * 0.5 + 10, horn = 'M4-8C8-15 17-15 17-24C17-29 15-32 16-37M14.500-17C10-20 9-23 9.500-28M17-25C21-27 22-30 22-34';
  let rays = '';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = i % 2 ? 13 : 15.5; rays += `M${(cx + Math.cos(a - 0.2) * 8.5).toFixed(1)} ${(cy + Math.sin(a - 0.2) * 8.5).toFixed(1)}L${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}L${(cx + Math.cos(a + 0.2) * 8.5).toFixed(1)} ${(cy + Math.sin(a + 0.2) * 8.5).toFixed(1)}`; }
  s += `<circle cx="${cx}" cy="${cy}" r="18" fill="${HOT}" fill-opacity=".14"/><path d="${rays}Z" fill="${HOT}" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round" paint-order="stroke"/>`;
  for (const k of [1, -1]) s += `<g transform="translate(${cx} ${cy}) scale(${k} ${(h / 72).toFixed(2)})">${line(horn, INK, 5.6)}${line(horn, HORN, 2.8)}</g>`;
  return s + `<circle cx="${cx}" cy="${cy}" r="9" fill="#08080c" stroke="${HOT}" stroke-width="2.200"/>`;
}

// ---------------------------------------------------------------- the Black Court (dark elves): a dragon's wing, folded out
const NIGHTSKIN = '#251f2d', NIGHTSKIN_L = '#3a3147', PURPLE = '#8440a8', TOOTH = '#ece4dc';
function wingPlate(w, h, id) {
  const own = id !== 'foe', SKIN = own ? '#1c2438' : NIGHTSKIN, SKIN_L = own ? '#2f3c5c' : NIGHTSKIN_L, EDGE = own ? '#33558c' : PURPLE; // (the player's: the castle's blue)
  const uid = `wing-${id}`, top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord';
  // the skin hangs in bows between the fingers
  const n = Math.round(w / 52), dw = (w - 22) / n, tips = [];
  let low = '';
  for (let i = 0; i < n; i++) { const x = w - 18 - i * dw, q = x - dw; low += `Q${(x - dw / 2).toFixed(1)} ${h - 9} ${q.toFixed(1)} ${h - (i === n - 1 ? 3 : 1)}`; tips.push([q, h - (i === n - 1 ? 3 : 1)]); }
  const edge = `M3 4H${w - 10}L${w - 2} 16L${w - 18} ${h - 1}${low}Z`;
  let s = `<defs><clipPath id="${uid}"><path d="${edge}"/></clipPath></defs><path d="${edge}" fill="${SKIN}"/><g clip-path="url(#${uid})">`;
  // scales, more of them towards the shoulder
  for (let j = 0; j < 5; j++) for (let i = 0; i < 7 - j; i++) s += `<path d="M${w - 12 - i * 13 - (j % 2) * 6.5} ${8 + j * 9}a6.500 6.500 0 0 1-13 0" fill="none" stroke="${SKIN_L}" stroke-width="2"/>`;
  for (const [x, y] of tips) s += line(`M${w - 12} 9Q${(x + w) / 2 - 6} 12 ${x} ${y}`, SKIN_L, 3); // the fingers, seen through it
  s += `<path d="M${w - 18} ${h - 1}${low}" fill="none" stroke="${INK}" stroke-width="10"/><path d="M${w - 18} ${h - 1}${low}" fill="none" stroke="${EDGE}" stroke-width="6.500"/></g>`;
  s += `<path d="${edge}" fill="none" stroke="${INK}" stroke-width="3.200" stroke-linejoin="round"/>`;
  for (const [x, y] of [...tips, [w - 18, h - 1]]) s += `<path d="M${x - 3.5} ${y - 5}H${x + 3.5}L${x - 0.5} ${y + 4.5}Z" fill="${TOOTH}" stroke="${INK}" stroke-width="1.700" stroke-linejoin="round"/>`;
  // the arm above, its claw at the wrist, a row of silver stars
  s += line(`M4 4.500H${w - 12}`, INK, 8) + line(`M4 4.500H${w - 12}`, '#6d6580', 4.4) + line(`M6 3.400H${w - 14}`, '#a9a1bd', 1.1);
  s += `<path d="M${w - 17}-1.500C${w - 4}-3.500 ${w + 9} 3 ${w + 12} 15C${w + 5} 10 ${w - 2} 10.500 ${w - 9} 14Z" fill="${TOOTH}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/>` + line(`M${w - 6} 3C${w} 3.500 ${w + 5} 6.500 ${w + 8} 10`, '#b9b2c0', 1.6);
  for (let i = 0; i < 3; i++) { const x = w - 12 - i * 2, y = 25 + (i * (h - 38)) / 2.6, k = 7 - i; s += `<path d="M${x} ${(y - k).toFixed(1)}l1.800 ${k - 1.8} ${k - 2.6} 1.800-${k - 2.6} 1.800-1.800 ${k + 1.4}-1.800-${k + 1.4}-${k - 2.6}-1.800 ${k - 2.6}-1.800Z" fill="#d3d8e0" stroke="${INK}" stroke-width="1.400" stroke-linejoin="round"/>`; }
  return flipped(s, w, h, left, !top);
}

// ---------------------------------------------------------------- the Walking Wood: birch bark round deep green, and the branch still has its leaves
const BIRCH = '#f2ecde', WOOD_D = '#26351a', LEAF_G = '#7f9f43', LEAF_Y = '#ebb63a';
const leafAt = (x, y, a, k, c, rib) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0C4-7 11-8 14-6L16-8 18-4.500C22-3 25-1 28 0C25 1 22 3 18 4.500L16 8 14 6C11 8 4 7 0 0Z" fill="${c}" stroke="${INK}" stroke-width="${2 / k}" stroke-linejoin="round"/><path d="M-3 0H22M8 0l4-3.500M8 0l4 3.500M14 0l3.500-2.500M14 0l3.500 2.500" fill="none" stroke="${rib}" stroke-width="1.300" stroke-linecap="round"/></g>`;
function birchPlate(w, h, id) {
  const own = id !== 'foe', DARK = own ? '#1c2a45' : WOOD_D, VEIN = own ? '#2a3d63' : '#2f4120', LF = own ? '#7f9fd0' : LEAF_G, LF_D = own ? '#33558c' : '#4d6a26'; // (the player's: the castle's blue)
  const uid = `birch-${id}`, r = dice({ foe: 19, keep: 37, muster: 61, lord: 79 }[id] || 3), top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord';
  const ring = `M7 1.500C${w * 0.3} 3 ${w * 0.7} .5 ${w - 8} 2Q${w - 1} 3 ${w - 1.5} 10V${h - 11}Q${w - 2} ${h - 2} ${w - 10} ${h - 2}C${w * 0.6} ${h - 0.5} ${w * 0.3} ${h - 3} 8 ${h - 1.5}Q1.500 ${h - 2} 1.500 ${h - 9}V8Q1.500 2 7 1.500Z`;
  const well = `M9 7H${w - 9}Q${w - 7} 7 ${w - 7} 10V${h - 12}Q${w - 7} ${h - 8} ${w - 11} ${h - 8}H10Q7 ${h - 8} 7 ${h - 11}V9Q7 7 9 7Z`;
  let s = `<defs><clipPath id="${uid}"><path d="${ring}"/></clipPath><clipPath id="${uid}-w"><path d="${well}"/></clipPath></defs><path d="${ring}" fill="${BIRCH}"/><g clip-path="url(#${uid})">`;
  s += `<path d="M0 ${h - 4}H${w}" stroke="#bfb6a2" stroke-width="3"/>`;
  for (let x = 12; x < w - 10; x += 13 + r() * 26) { const t = r() < 0.5, l = 4 + r() * 9; s += line(`M${x.toFixed(0)} ${t ? 3.4 : h - 5.4}h${l.toFixed(0)}`, '#2b241f', 1.9) + (r() < 0.4 ? line(`M${(x + 3).toFixed(0)} ${t ? 5.4 : h - 3.4}h4`, '#2b241f', 1.3) : ''); }
  s += `</g><path d="${ring}" fill="none" stroke="${INK}" stroke-width="2.800"/><path d="${well}" fill="${DARK}" stroke="${INK}" stroke-width="2"/><g clip-path="url(#${uid}-w)">`;
  // one great leaf's veins in the dark, from the end
  s += line(`M${w} ${h * 0.5}C${w * 0.6} ${h * 0.4} ${w * 0.3} ${h * 0.6} 0 ${h * 0.5}`, VEIN, 3.4);
  for (let i = 1; i < w / 46; i++) { const x = w - i * 46; s += line(`M${x + 14} ${h * 0.5}L${x - 14} 6M${x + 14} ${h * 0.5}L${x - 14} ${h - 6}`, VEIN, 2.4); }
  s += '</g>';
  // the twig at the end: leaves, an acorn
  const x = w - 13, y = h - 12;
  s += line(`M${w - 6} 12C${w - 16} ${h * 0.35} ${w - 6} ${h * 0.6} ${x} ${y}`, INK, 5.4) + line(`M${w - 6} 12C${w - 16} ${h * 0.35} ${w - 6} ${h * 0.6} ${x} ${y}`, '#937560', 2.6);
  s += leafAt(w - 9, h * 0.36, -28, 0.78, LF, LF_D) + leafAt(w - 11, h * 0.5, 152, 0.56, LEAF_Y, '#b97f28') + leafAt(x + 1, y - 2, 12, 0.86, LEAF_Y, '#b97f28') + leafAt(x, y + 1, 166, 0.82, LF, LF_D) + leafAt(x, y + 2, 62, 0.6, '#d8662c', '#a5471f');
  s += `<path d="M${x - 5} ${y - 1}Q${x - 4.5} ${y + 8} ${x} ${y + 11}Q${x + 4.500} ${y + 8} ${x + 5} ${y - 1}Z" fill="#c98f3c" stroke="${INK}" stroke-width="1.800"/><path d="M${x - 6.500} ${y}Q${x} ${y - 9} ${x + 6.500} ${y}Z" fill="#6d5343" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"/>`;
  return flipped(s, w, h, left, !top);
}

// ---------------------------------------------------------------- the Long Noon: a warm pale stone (the only light one), a frill spread behind it
const SLAB = '#e6d9b8', SLAB_D = '#c9b88f', TURQ = '#37b0a3', NOON_RED = '#c94d31';
function noonPlate(w, h, id) {
  const uid = `noon-${id}`, r = dice({ foe: 9, keep: 27, muster: 45, lord: 63 }[id] || 3), top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord', y = h - 10;
  // the frill: skin between spines
  const n = Math.round((w - 24) / 17), dw = (w - 24) / n;
  let frill = `M6 ${y - 4}`, spines = '';
  for (let i = 0; i < n; i++) { const a = 8 + i * dw, t = a + dw * 0.62; frill += `L${t.toFixed(1)} ${h + 1}L${(a + dw).toFixed(1)} ${h - 6}`; spines += `M${(a + dw * 0.3).toFixed(1)} ${y - 3}L${t.toFixed(1)} ${h}`; }
  let s = `<path d="${frill}L${w - 12} ${y - 4}Z" fill="${NOON_RED}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/>` + line(spines, TURQ, 2);
  const edge = `M8 2H${w - 9}L${w - 2} 9V${y - 8}L${w - 10} ${y}H9L2 ${y - 6}V8Z`;
  s += `<defs><clipPath id="${uid}"><path d="${edge}"/></clipPath></defs><path d="${edge}" fill="${SLAB}"/><g clip-path="url(#${uid})">`;
  s += `<path d="M0 ${y - 2}H${w}" stroke="${SLAB_D}" stroke-width="5"/><path d="M0 3.500H${w}" stroke="#fbf3db" stroke-width="3"/>`;
  for (let i = 0; i < w / 60; i++) { const x = r() * w, k = 8 + r() * 14; s += line(`M${x.toFixed(0)} 2l${(k * 0.4).toFixed(0)} ${(k * 0.5).toFixed(0)} ${(-k * 0.3).toFixed(0)} ${(k * 0.4).toFixed(0)}M${(x + 40).toFixed(0)} ${y}l-${(k * 0.4).toFixed(0)}-${(k * 0.4).toFixed(0)} 3-${(k * 0.3).toFixed(0)}`, SLAB_D, 1.5); } // cracked by the heat
  s += `</g><path d="${edge}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  // the sun at its height, with a lizard's pupil
  const cx = w - 16, cy = y * 0.5 + 1;
  let rays = '';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rays += `M${(cx + Math.cos(a - 0.22) * 10).toFixed(1)} ${(cy + Math.sin(a - 0.22) * 10).toFixed(1)}L${(cx + Math.cos(a) * 16).toFixed(1)} ${(cy + Math.sin(a) * 16).toFixed(1)}L${(cx + Math.cos(a + 0.22) * 10).toFixed(1)} ${(cy + Math.sin(a + 0.22) * 10).toFixed(1)}`; }
  s += `<path d="${rays}Z" fill="${NOON_RED}" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/><circle cx="${cx}" cy="${cy}" r="10" fill="#f2bb3f" stroke="${INK}" stroke-width="2.200"/><path d="M${cx - 6} ${cy - 4}Q${cx - 3} ${cy - 7.5} ${cx + 1} ${cy - 7.2}" fill="none" stroke="#fff0bf" stroke-width="1.600" stroke-linecap="round"/><path d="M${cx} ${cy - 7.500}Q${cx + 4.500} ${cy} ${cx} ${cy + 7.500}Q${cx - 4.500} ${cy} ${cx} ${cy - 7.500}Z" fill="${INK}"/>`;
  return flipped(s, w, h, left, !top);
}

// ---------------------------------------------------------------- the Brimstone Host: a cracked iron door with the furnace behind it
const CHAR = '#2a1620', LAVA = '#ff8420', LAVA_L = '#ffd64f';
function furnacePlate(w, h, id) {
  const uid = `pit-${id}`, r = dice({ foe: 15, keep: 33, muster: 57, lord: 77 }[id] || 3), top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord', y = h - 9;
  let s = '';
  // hot along the side that faces the field: it drips from the panels above, and burns up from those below
  if (top) {
    let d = `M8 ${y - 3}`;
    for (let x = 10; x < w - 44;) { const g = 3 + r() * r() * 34, k = 9 + r() * 8, l = 6 + r() * r() * 11, a = x + g, f = (v) => v.toFixed(1); d += `H${f(a)}C${f(a + k * 0.3)} ${y - 2} ${f(a + k * 0.22)} ${f(y + l * 0.5)} ${f(a + k * 0.26)} ${f(y + l - 2)}Q${f(a + k * 0.5)} ${f(y + l + 2.4)} ${f(a + k * 0.74)} ${f(y + l - 2)}C${f(a + k * 0.78)} ${f(y + l * 0.5)} ${f(a + k * 0.7)} ${y - 2} ${f(a + k)} ${y - 3}`; x = a + k; }
    s += `<path d="${d}H${w - 8}V${y - 8}H8Z" fill="${LAVA}" stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/>` + line(`M12 ${y + 0.6}H${w - 14}`, LAVA_L, 1.8);
  } else {
    let d = `M8 ${y - 2}`, inner = '';
    for (let x = 8; x < w - 12;) { const k = 9 + r() * 8, l = 5 + r() * 8, b = r() * 4 - 1; d += `Q${(x + k * 0.1).toFixed(1)} ${(y + l * 0.6).toFixed(1)} ${(x + k * 0.5 + b).toFixed(1)} ${(y + l).toFixed(1)}Q${(x + k * 0.6).toFixed(1)} ${(y + l * 0.4).toFixed(1)} ${(x + k).toFixed(1)} ${y + 0.5}`; inner += `M${(x + k * 0.26).toFixed(1)} ${y - 1}L${(x + k * 0.5 + b * 0.6).toFixed(1)} ${(y + l * 0.56).toFixed(1)}L${(x + k * 0.76).toFixed(1)} ${y - 1}Z`; x += k; }
    s += `<path d="${d}V${y - 8}H8Z" fill="${LAVA}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/><path d="${inner}" fill="${LAVA_L}"/>`;
  }
  // the door: iron, spiked at the corners
  const edge = `M2 1L12 4H${w - 13}L${w - 2} 1L${w - 4} 12V${y - 9}L${w - 1} ${y + 2}L${w - 13} ${y}H12L1 ${y + 2}L4 ${y - 9}V12Z`;
  s += `<path d="${edge}" fill="#4a434f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` + line(`M13 5.600H${w - 14}`, '#857b8e', 1.2);
  const well = `M8 8H${w - 8}V${y - 4}H8Z`;
  s += `<defs><clipPath id="${uid}"><path d="${well}"/></clipPath></defs><path d="${well}" fill="${CHAR}" stroke="${INK}" stroke-width="1.800"/><g clip-path="url(#${uid})">`;
  // cracks from the far end, where it is hottest: gone before they reach the words
  for (let i = 0; i < 5; i++) { let x = w - 6, q = 12 + (i * (y - 18)) / 4, d = `M${x} ${q.toFixed(1)}`; for (let j = 0; j < 3 + (i % 2); j++) { x -= 7 + r() * 5; q += (r() - 0.5) * 11; d += `L${x.toFixed(1)} ${q.toFixed(1)}`; } s += line(d, LAVA, 5, 0.16) + line(d, LAVA, 1.6, 0.85); }
  s += '</g>';
  for (const x of [w * 0.25, w * 0.5, w * 0.75]) s += `<circle cx="${x.toFixed(1)}" cy="${y - 2}" r="1.700" fill="#857b8e" stroke="${INK}" stroke-width="1"/>`;
  s = flipped(s, w, h, left, !top);
  // a horned skull at the end, the right way up in every corner, with a fire in it
  const cx = left ? 21 : w - 21, cy = (top ? y : h + 9) / 2 + 4;
  s += `<g transform="translate(${cx} ${cy})">` + line('M0-3V8', LAVA, 26, 0.12);
  for (const k of [1, -1]) s += `<path transform="scale(${k} 1)" d="M5-8C11-8 15-12 14-20C20-14 19-5 10-2Z" fill="#e8d6a8" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"/>`;
  s += `<path d="M-9-7Q-7-12 0-12T9-7L8.500 2 5 6 4 12H-4L-5 6-8.500 2Z" fill="#a92a45" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M-7-4L-1.500-.5-3 2-6.500.5ZM7-4L1.500-.5 3 2 6.500.5Z" fill="${LAVA_L}" stroke="${INK}" stroke-width=".9"/><path d="M-3.500 7H3.500M-1.300 7V11M1.300 7V11" fill="none" stroke="${LAVA_L}" stroke-width="1.400"/></g>`;
  return s;
}

// ---------------------------------------------------------------- the Thousand Lanterns: black lacquer; eaves over it, or lanterns under it
const LACQUER = '#251d29', CHERRY = '#e2608a', PETAL = '#f6b3c8';
const petals = (x, y, k, c = PETAL) => { let s = ''; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; s += `<circle cx="${(x + Math.cos(a) * k * 0.62).toFixed(1)}" cy="${(y + Math.sin(a) * k * 0.62).toFixed(1)}" r="${(k * 0.5).toFixed(1)}" fill="${c}" stroke="${INK}" stroke-width="1.300" paint-order="stroke"/>`; } return `${s}<circle cx="${x}" cy="${y}" r="${(k * 0.34).toFixed(1)}" fill="#edb93e"/>`; };
function lacquerPlate(w, h, id) {
  const top = id === 'foe' || id === 'keep', left = id === 'keep' || id === 'lord', X = (x) => (left ? w - x : x), y0 = top ? 4 : 11, y1 = top ? h - 10 : h - 2;
  let s = '';
  if (top) for (const [x, k] of [[w - 22, 1], [w - 46, 0.84], [30, 0.84]]) { // lit, and hung where no word is over them
    s += `<g transform="translate(${X(x)} ${y1}) scale(${k})"><circle cy="9" r="13" fill="#ffcf6a" fill-opacity=".2"/><path d="M0-2V4" stroke="${INK}" stroke-width="2"/><path d="M-3.500 3H3.500Q7.500 5 7.500 8.500T3.500 14H-3.500Q-7.500 12-7.500 8.500T-3.500 3Z" fill="${CHERRY}" stroke="${INK}" stroke-width="1.900"/><path d="M-2.500 5H2.500V12H-2.500Z" fill="#ffd98a"/><path d="M-7 8.500H7M-3.500 3H3.500M-3.500 14H3.500" stroke="${INK}" stroke-width="1.300"/></g>`;
  }
  s += `<path d="M4 ${y0}H${w - 4}V${y1}H4Z" fill="${LACQUER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` + line(`M8 ${y0 + 4}H${w - 8}`, '#ffffff', 1, 0.12);
  s += `<path d="M7.500 ${y0 + 3.5}H${w - 7.5}V${y1 - 3.5}H7.500Z" fill="none" stroke="#c9973a" stroke-width="1.200"/>`;
  // a plum branch painted on it, from the end: in flower there, bare before it reaches the words
  const m = (y0 + y1) / 2, B = `M${X(w - 6)} ${y1 - 6}C${X(w - 16)} ${m + 6} ${X(w - 12)} ${m} ${X(w - 24)} ${y0 + 13}`, C = `M${X(w - 13)} ${m + 5}C${X(w - 22)} ${m + 9} ${X(w - 26)} ${y1 - 12} ${X(w - 37)} ${y1 - 9}`;
  s += line(B, '#7a5a48', 3) + line(C, '#7a5a48', 2.2) + petals(X(w - 22), y0 + 15, 5.4) + petals(X(w - 12), m - 1, 4.6, CHERRY) + petals(X(w - 25), y1 - 12, 4.4) + `<circle cx="${X(w - 36)}" cy="${y1 - 9.500}" r="2" fill="${CHERRY}" stroke="${INK}" stroke-width="1"/><path d="M${X(w - 31)} ${m + 1}q2-2 3 .5-2 1.500-3-.5Z" fill="${PETAL}"/>`;
  if (top) { // the beam it hangs from
    s += `<path d="M0 0H${w}L${w - 4} 6.500H4Z" fill="#8f2f50" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/>` + line(`M5 2.600H${w - 5}`, CHERRY, 1.3);
    for (const x of [16, w / 2, w - 16]) s += `<path d="M${x - 5} -.5H${x + 5}V7H${x - 5}Z" fill="#edb93e" stroke="${INK}" stroke-width="1.700"/>`;
    return s;
  }
  // the eaves: tiles, and corners that turn up
  const roof = `M-3 -2Q8 5 22 3.500H${w - 22}Q${w - 8} 5 ${w + 3} -2L${w - 1} 8Q${w - 8} 13 ${w - 20} 12.500H20Q8 13 1 8Z`;
  s += `<defs><clipPath id="roof-${id}"><path d="${roof}"/></clipPath></defs><path d="${roof}" fill="#57475d"/><g clip-path="url(#roof-${id})">`;
  for (let x = 6; x < w; x += 9) s += `<path d="M${x} 0V9a3 3 0 0 0 6 0V0" fill="#6f5d76" stroke="${INK}" stroke-width="1.300"/>`;
  s += `</g><path d="${roof}" fill="none" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/>` + line(`M20 3.500H${w - 20}`, INK, 5.4) + line(`M20 3.500H${w - 20}`, CHERRY, 2.6);
  for (const x of [-1, w + 1]) s += `<circle cx="${x}" cy="0" r="3" fill="#edb93e" stroke="${INK}" stroke-width="1.700"/>`;
  return s;
}

const PLATES = {
  ork: orkPlate, human: castlePlate, undead: gravePlate, dwarf: forgePlate, lily: pennonPlate, tomb: tombPlate,
  // (all of these but the Black Court and the Walking Wood have no warlord and no garrison yet: seen on tests/hud-preview.html, worn as soon as they have)
  rat: patchPlate, sunless: nightPlate, drowned: wingPlate, grove: birchPlate, noon: noonPlate, pit: furnacePlate, lantern: lacquerPlate,
};

/** The enemy armies with a style of their own. (The human one is the castle garrison's, in the player's blue.) */
const FOE_SKINS = new Set(['ork', 'undead', 'dwarf', 'lily', 'tomb', 'rat', 'sunless', 'drowned', 'grove', 'noon', 'pit', 'lantern']);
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
  tomb: 'M12 4.500c4.6 0 8 2.6 10 5.700-2 3-5.2 5.2-9 5.500l3.200 5.300h-2.800l-3-5.300H9.800l-2.300 3.800c-.9 1.4-2.9 1.6-4 .4l1.600-1.500c.3.3.7.2.9-.1l1.700-2.900C5.200 14.400 3.300 12.600 2 10.200 4 7.1 7.4 4.5 12 4.500zm0 2.400a3.300 3.300 0 100 6.600 3.300 3.300 0 000-6.600zM3 3.500C5.500 1.800 8.500 1 12 1s6.500.8 9 2.500l-1.200 1.700C17.700 3.900 15 3.200 12 3.200s-5.700.7-7.800 2z',
  rat: 'M5 4a4.200 4.200 0 014 1.700C10 5.300 11 5 12 5s2 .3 3 .7A4.200 4.200 0 1120.500 12c0 1.500-1.700 3.800-4 5.700L12 22l-4.500-4.300C5.200 15.800 3.500 13.500 3.500 12A4.200 4.200 0 015 4zm3.500 6.500a1.600 1.900 0 100 3.800 1.600 1.900 0 000-3.800zm7 0a1.600 1.900 0 100 3.800 1.600 1.900 0 000-3.800zM10.500 18.500h3L12 20.300z',
  sunless: 'M12 9a5.500 5.500 0 110 11 5.500 5.500 0 010-11zm0 2.400a3.100 3.100 0 100 6.200 3.100 3.100 0 000-6.200zM9.500 8.800C5.500 8.500 3 6 2.500 1.500h1.900c.2 1.400.6 2.500 1.200 3.400L6.500 1h1.800l-.9 5.300c.8.5 1.800.7 3 .8zM14.500 8.800c4-.3 6.500-2.800 7-7.300h-1.900c-.2 1.400-.6 2.500-1.200 3.400L17.500 1h-1.800l.9 5.300c-.8.5-1.800.7-3 .8zM11 21h2v2.500h-2zM2.500 13.500H5v2H2.500zM19 13.500h2.500v2H19z',
  drowned: 'M3 2c7 .5 14 4 19 11-2-.9-3.700-.8-5 .3.300 1.700-.1 3.300-1.200 4.900-1.200-1.300-2.500-1.800-4-1.500-.2 1.900-1 3.600-2.600 5.300-.3-2.500-1.300-4.300-3-5.500C5.900 11.500 5 7 3 2zm3.500 4c1.200 3 1.900 6 2.300 9l1.700.6C10.300 12.100 9 8.900 6.500 6zm2.800 1.800c2 2.300 3.300 4.800 3.900 7.300l1.700.5c-.4-3-2.300-5.700-5.600-7.800z',
  grove: 'M21.500 2.500C22.500 11 19 18 11 18c-1.800 0-3.200-.4-4.300-1.100L3.500 22 1.600 20.700 5.200 15.400C4 13.900 3.500 12.200 3.700 10.500 4.500 5 12 3.500 21.500 2.500zM17.500 6C12.500 8 9 11 6.700 14.300l1.300 1C10.500 12 13.500 9 17.500 6z',
  noon: 'M12 6a6 6 0 110 12 6 6 0 010-12zm0 1.800c-1.500 2.600-1.500 5.800 0 8.400 1.500-2.600 1.500-5.800 0-8.400zM10.700 0h2.600L12 4.500zM10.700 24h2.600L12 19.500zM0 10.700v2.600L4.500 12zM24 10.700v2.600L19.500 12zM2.600 4.400l1.800-1.800 2.200 4zM21.400 4.400l-1.800-1.800-2.200 4zM2.600 19.600l1.800 1.800 2.200-4zM21.400 19.600l-1.800 1.800-2.200-4z',
  pit: 'M3 1.500c.2 3.500 1.600 5.300 4.200 6C8.500 6.400 10.200 6 12 6s3.500.4 4.800 1.500c2.600-.7 4-2.500 4.200-6 2.200 4 1.800 7.800-1.700 10.200l-.4 3.300-2.700 2.400-.7 4.600h-7l-.7-4.600-2.700-2.400-.4-3.300C1.200 9.300.8 5.500 3 1.500zM7.500 11l1 3 2.800.6-.6-1.800zM16.500 11l-1 3-2.800.6.6-1.800zM10 17.500v2.300h1v-2.300zM13 17.500v2.300h1v-2.300z',
  lantern: 'M11 0h2v2.500h3V5c2.700 1.200 4 3.300 4 6s-1.300 4.800-4 6v2.500h-3V24h-2v-4.500H8V17c-2.700-1.200-4-3.300-4-6s1.300-4.800 4-6V2.500h3zM6.300 9.200h11.400a5 5 0 00-1.300-2H7.600a5 5 0 00-1.300 2zM6 11.200c0 .7.100 1.300.3 1.800h11.400c.2-.5.3-1.100.3-1.800zM7.600 15h8.800l.1-.1H7.500z',
  castle: 'M3 22V9H1.500V2H6v3h3.500V2h5v3H18V2h4.500v7H21v13h-6.500v-6a2.5 2.5 0 00-5 0v6H3z',
  random: 'M12 2a10 10 0 100 20 10 10 0 000-20zm-1.3 13.500h2.600V18h-2.600v-2.500zM12 6c2.5 0 4.2 1.4 4.2 3.5 0 1.5-.8 2.4-1.8 3.1-.8.6-1.1 1-1.1 1.800h-2.600c0-1.8.7-2.7 1.8-3.5.7-.5 1-.8 1-1.4 0-.7-.6-1.2-1.5-1.2-1 0-1.6.6-1.7 1.600H7.800C7.9 7.5 9.5 6 12 6z',
};
export const emblemSvg = (army, cls = 'emblem') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${EMBLEMS[army] || EMBLEMS.human}"/></svg>`;

export const ARMY_NAMES = { human: 'Human Host', ork: 'Ork Horde', undead: 'Undead Host', lily: 'Lily Kingdom', dwarf: 'Grudge Hold', tomb: 'Patient Dynasty', rat: 'Undercity', sunless: 'Sunless', drowned: 'Black Court', grove: 'Walking Wood', noon: 'Long Noon', pit: 'Brimstone Host', lantern: 'Thousand Lanterns' };

/** Whose face stands for each warlord: one of the soldiers he brings (warlords have no art of their own, but the dwarf king and the Dynasty's three). */
export const WARLORD_FACE = {
  ironmaw: 'invader_knight', vesper: 'invader_archer',
  gorgrak: 'ork_black', skabnatch: 'ork_night_goblin', grubnak: 'ork_cave_goblin', ulka: 'ork_wolf_rider',
  vaelith: 'undead_wraith', tallow: 'undead_widow',
  valmont: 'lily_valmont', jehanne: 'lily_jehanne', perrin: 'lily_perrin',
  hargrim: 'dwarf_king', brunna: 'dwarf_gunner', skarn: 'dwarf_berserker',
  tiaret: 'tomb_queen', nebamun: 'tomb_keeper', senu: 'tomb_architect',
  nerion: 'drowned_prince', corvane: 'drowned_corvane', velka: 'drowned_velka', rowan: 'grove_lady', yew: 'grove_yew', hern: 'grove_hern',
};
