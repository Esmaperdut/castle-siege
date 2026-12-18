// Runs the game simulation in plain Node (no browser): the only DOM use on the sim path is the
// castle-art bake into an offscreen canvas, which gets a do-nothing canvas here.
const noop = () => {};
const ctx = new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'canvas') return fakeCanvas;
    if (/^(create(Linear|Radial|Conic)Gradient|createPattern)$/.test(k)) return () => ({ addColorStop: noop, setTransform: noop });
    if (k === 'measureText') return () => ({ width: 0 });
    if (k === 'getImageData' || k === 'createImageData') return (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
    if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    if (k === 'isPointInPath' || k === 'isPointInStroke') return () => false;
    return noop;
  },
  set(t, k, v) { t[k] = v; return true; },
});
const fakeCanvas = { width: 0, height: 0, style: {}, getContext: () => ctx, toDataURL: () => '' };
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => ({ ...fakeCanvas }) };
}
if (typeof globalThis.Path2D === 'undefined') globalThis.Path2D = class { constructor() {} addPath() {} moveTo() {} lineTo() {} arc() {} rect() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} ellipse() {} };
if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;

const ROOT = new URL('../../js/', import.meta.url).href;
export const G = await import(ROOT + 'game.js');
export const STEP = await import(ROOT + 'sim/step.js');
export const DEF = await import(ROOT + 'sim/defenders.js');
export const INV = await import(ROOT + 'sim/invaders.js');
export const CASTLES = await import(ROOT + 'castles.js');
export const CONFIG = await import(ROOT + 'config.js');
export const DT = 1 / 60; // game seconds per step (STEP.stepGameSeconds)
