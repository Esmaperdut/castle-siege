// js/sim/spatial.js
// Lightweight 2D spatial hash grid for fast proximity queries (targeting,
// aura checks, AoE splash, and Phase 2 crowd separation).

export function createSpatialGrid(width, height, cellSize = 64) {
  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const buckets = Array.from({ length: cols * rows }, () => []);

  function cellIndex(x, y) {
    const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / cellSize)));
    const cy = Math.max(0, Math.min(rows - 1, Math.floor(y / cellSize)));
    return cy * cols + cx;
  }

  return {
    // read-only views for hot loops that walk the cells themselves (same order as forEachInRadius)
    buckets, cols, rows, cellSize,

    clear() {
      for (let i = 0; i < buckets.length; i++) buckets[i].length = 0;
    },

    insert(entity) {
      buckets[cellIndex(entity.x, entity.y)].push(entity);
    },

    rebuild(list) {
      this.clear();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.remove && e.state !== 'death') this.insert(e);
      }
    },

    forEachInRadius(x, y, radius, fn) {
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
            if (dx * dx + dy * dy <= r2) fn(e, dx * dx + dy * dy);
          }
        }
      }
    },
  };
}
