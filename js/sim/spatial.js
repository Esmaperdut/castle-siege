// js/sim/spatial.js
// Lightweight 2D spatial hash grid for fast proximity queries (targeting,
// aura checks, AoE splash, and Phase 2 crowd separation).

export function createSpatialGrid(width, height, cellSize = 64) {
  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const buckets = Array.from({ length: cols * rows }, () => []);
  const used = []; // those with anybody in them

  function cellIndex(x, y) {
    const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / cellSize)));
    const cy = Math.max(0, Math.min(rows - 1, Math.floor(y / cellSize)));
    return cy * cols + cx;
  }

  return {
    // read-only views for hot loops that walk the cells themselves (same order as forEachInRadius)
    buckets, cols, rows, cellSize,

    clear() {
      for (let i = 0; i < used.length; i++) used[i].length = 0;
      used.length = 0;
    },

    insert(entity) {
      const b = buckets[cellIndex(entity.x, entity.y)];
      if (!b.length) used.push(b);
      b.push(entity);
    },

    rebuild(list) {
      this.clear();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.remove && e.state !== 'death') this.insert(e);
      }
    },

    forEachInRadius(x, y, radius, fn) {
      if (!used.length) return;
      const minX = Math.max(0, Math.floor((x - radius) / cellSize));
      const maxX = Math.min(cols - 1, Math.floor((x + radius) / cellSize));
      const minY = Math.max(0, Math.floor((y - radius) / cellSize));
      const maxY = Math.min(rows - 1, Math.floor((y + radius) / cellSize));
      const r2 = radius * radius;
      for (let cy = minY; cy <= maxY; cy++) {
        const rowOff = cy * cols;
        for (let cx = minX; cx <= maxX; cx++) {
          const b = buckets[rowOff + cx];
          for (let i = 0; i < b.length; i++) {
            const e = b[i];
            const dx = e.x - x;
            const dy = e.y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 <= r2) fn(e, d2);
          }
        }
      }
    },
  };
}
