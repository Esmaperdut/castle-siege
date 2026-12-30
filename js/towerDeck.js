// js/towerDeck.js
// How big the siege engines are drawn, and where the troops stand on a siege tower's deck.
// Shared by the sim (where a trooper steps off) and the renderer (where it is drawn), so
// nobody jumps when the bridge comes down.

export const ENGINE_SIZE = { ladder: 1.2, tower: 1.2, ram: 1.2, cannon: 1, hourglass: 1, anchor: 1.1, root: 1.1, wood: 1 };

/** From the point a hooked ladder is drawn at to its foot on the ground, away from the wall. */
export const LADDER_FOOT = 27 * (ENGINE_SIZE.ladder - 1) + 26 * ENGINE_SIZE.ladder;

const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// [toward the wall, along the wall] from the deck's centre, at size 1, in the order they run
// off: the front pair, the pair behind them; then the trapdoor its stair comes up through
const SPOTS = [[11, -10], [9, 10], [-12, -10], [-14, 10]];
const HATCH = [-9, 0];

/** Offset from the tower's centre of deck place i (0-3; any other: the trapdoor). */
export function deckSpot(dir, i) {
  const [f, a] = SPOTS[i] || HATCH;
  const [dx, dy] = DIR[dir] || DIR.up;
  const k = ENGINE_SIZE.tower;
  return { x: (dx * f + Math.abs(dy) * a) * k, y: (dy * f + Math.abs(dx) * a) * k };
}

/** On a tower with a cage on its deck (js/sim/captives.js) they all come out from under it, at the foot of the bridge. */
export function cageDoor(dir) {
  const [dx, dy] = DIR[dir] || DIR.up;
  return { x: dx * 15 * ENGINE_SIZE.tower, y: dy * 15 * ENGINE_SIZE.tower };
}
