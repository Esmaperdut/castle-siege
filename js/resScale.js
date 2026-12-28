// KEEP & RAMPART - adaptive drawing resolution.
//
// The battlefield canvas is drawn at a share of the screen's full resolution. When the game
// keeps running slow, the share steps down; once it has run smoothly for a good while, it
// steps back up. So that it doesn't see-saw, the second time it has to drop to a level at a
// game speed, that level becomes the sharpest it will go at that speed and every faster one,
// for the rest of the session (until the page is reloaded). Slower speeds keep their own,
// so a machine that can't draw a crowded field sharp at 10x still gets it sharp at 1x.

export const RES_LEVELS = [1, 0.85, 0.7, 0.6, 0.5]; // share of the screen's resolution

const DROP_FPS = 45;  // below this ...
const DROP_S = 2;     // ... for this long: one level down
const RAISE_FPS = 57; // at or above this ...
const RAISE_S = 10;   // ... for this long: one level up
const BUSY = 0.6;     // the game's own code takes this share of the time: the processor is the slow part
const SETTLE_S = 3;   // after any change (or a new match) nothing is judged for this long

export function createResScale() {
  let level = 0;  // index into RES_LEVELS (0 = full resolution)
  let slowT = 0;
  let smoothT = 0;
  let settleT = SETTLE_S;
  const drops = []; // { speed, level } each time it had to step down
  const limits = []; // { speed, level }: from this game speed up, never sharper than level

  /** The sharpest level allowed at a game speed. */
  const limitAt = (speed) => {
    let m = 0;
    for (const l of limits) if (speed >= l.speed && l.level > m) m = l.level;
    return m;
  };
  const settle = () => { slowT = 0; smoothT = 0; settleT = SETTLE_S; };

  return {
    get scale() { return RES_LEVELS[level]; },
    limitAt,

    /** A match begins: start at the sharpest level its speed allows. */
    startMatch(speed) {
      level = limitAt(speed);
      settle();
    },

    /** Play isn't running (paused, hidden tab, speed 0): judge afresh once it resumes. */
    hold() { settle(); },

    /**
     * One fps reading covering `dt` seconds of play at `speed`, `busy` of them (0..1) spent in the
     * game's own code: when that is what makes it slow, fewer pixels would only blur the picture,
     * and nothing is lowered. Returns true when the level
     * changed (the caller resizes the canvas).
     */
    sample(fps, dt, speed, busy = 0) {
      const limit = limitAt(speed);
      if (level < limit) { level = limit; settle(); return true; } // sped up past a learned limit
      if (settleT > 0) { settleT -= dt; return false; }
      slowT = fps < DROP_FPS && busy < BUSY ? slowT + dt : 0;
      smoothT = fps >= RAISE_FPS ? smoothT + dt : 0;
      if (slowT >= DROP_S && level < RES_LEVELS.length - 1) {
        level++;
        // the second drop to this level at this speed or a slower one: it's this machine's limit here
        if (drops.some((d) => d.level === level && d.speed <= speed)) limits.push({ speed, level });
        drops.push({ speed, level });
        settle();
        return true;
      }
      if (smoothT >= RAISE_S && level > limit) {
        level--;
        settle();
        return true;
      }
      return false;
    },
  };
}
