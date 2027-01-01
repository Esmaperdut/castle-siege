// js/particles.js
// Lightweight particle / popup / ring system. Pure data + draw helpers, no game refs.

const MAX_PARTICLES = 420;

export function makeFx() {
  return { particles: [], rings: [], popups: [], popupCooldowns: [], clock: 0, _pOver: 0 };
}

function push(fx, p) {
  const cap = fx.maxParticles || MAX_PARTICLES;
  if (fx.particles.length >= cap) {
    const idx = (fx._pOver || 0) % cap;
    fx.particles[idx] = p;
    fx._pOver = idx + 1;
    return;
  }
  fx.particles.push(p);
}

/** Generic burst. kind: 'spark' | 'dust' | 'debris' | 'smoke' | 'ember' | 'blood' */
export function emitBurst(fx, x, y, opts = {}) {
  const {
    count = 8, kind = 'spark', color = '#ffd479', speed = 90, spread = Math.PI * 2,
    dir = 0, life = 0.5, size = 2.4, gravity = 120, jitter = 0.5,
  } = opts;
  const n = fx.density !== undefined && fx.density < 1 ? Math.max(1, Math.round(count * fx.density)) : count;
  for (let i = 0; i < n; i++) {
    const a = dir + (Math.random() - 0.5) * spread;
    const sp = speed * (1 - jitter + Math.random() * jitter * 2);
    push(fx, {
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.72 - (kind === 'smoke' ? 22 : 0),
      g: gravity,
      life: life * (0.7 + Math.random() * 0.6),
      maxLife: life,
      size: size * (0.7 + Math.random() * 0.7),
      color,
      kind,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
    });
  }
}

/** Expanding ring (oil splash, breach shockwave, rally pulse). */
export function emitRing(fx, x, y, opts = {}) {
  const { r0 = 6, r1 = 50, life = 0.45, color = 'rgba(255,190,90,0.85)', width = 3 } = opts;
  if (fx.rings.length > 40) fx.rings.shift();
  fx.rings.push({ x, y, r0, r1, life, maxLife: life, color, width });
}

const MAX_POPUPS = 22;

function evictPopup(fx) {
  const idx = fx.popups.findIndex((p) => !p.priority);
  fx.popups.splice(idx >= 0 ? idx : 0, 1);
}

export function emitPopup(fx, x, y, text, color = '#ffd479', size = 12, opts = {}) {
  const clock = fx.clock || 0;
  if (opts.tag && opts.cooldown > 0) {
    const r = opts.radius || 90;
    const cds = fx.popupCooldowns || (fx.popupCooldowns = []);
    for (let i = 0; i < cds.length; i++) {
      const c = cds[i];
      if (c.tag === opts.tag && c.until > clock && Math.hypot(c.x - x, c.y - y) <= r) {
        return;
      }
    }
    cds.push({ tag: opts.tag, x, y, until: clock + opts.cooldown });
  }

  if (opts.coalesce && typeof opts.amount === 'number' && opts.amount > 0) {
    const rad = opts.coalesce === 'gold' ? 56 : 32;
    for (let i = fx.popups.length - 1; i >= 0; i--) {
      const p = fx.popups[i];
      if (p.coalesce === opts.coalesce && (p.maxLife - p.life) < 0.48 && Math.hypot(p.x - x, p.y - y) <= rad) {
        p.amount += opts.amount;
        p.text = opts.coalesce === 'gold' ? `+${p.amount}g` : `+${p.amount}`;
        p.life = Math.max(p.life, p.maxLife * 0.88);
        p.x = (p.x + x) * 0.5;
        p.y = Math.min(p.y, y);
        return;
      }
    }
  }

  let py = y;
  for (let pass = 0; pass < 4; pass++) {
    let hit = false;
    for (let i = 0; i < fx.popups.length; i++) {
      const p = fx.popups[i];
      if (Math.abs(p.x - x) < 52 && Math.abs(p.y - py) < 14) {
        py -= 14;
        hit = true;
        break;
      }
    }
    if (!hit) break;
  }
  py = Math.max(58, py);

  if (fx.popups.length >= MAX_POPUPS) evictPopup(fx);
  fx.popups.push({
    x, y: py, text, color, size, life: 1.05, maxLife: 1.05, vy: -26,
    coalesce: opts.coalesce || null,
    amount: opts.amount || 0,
    priority: !!opts.priority,
  });
}

function swapPop(arr, i) {
  const last = arr.length - 1;
  if (i !== last) arr[i] = arr[last];
  arr.pop();
}

export function updateFx(fx, dt) {
  fx.clock = (fx.clock || 0) + dt;
  const rem = swapPop;
  if (fx.popupCooldowns && fx.popupCooldowns.length) {
    for (let i = fx.popupCooldowns.length - 1; i >= 0; i--) {
      if (fx.popupCooldowns[i].until <= fx.clock) rem(fx.popupCooldowns, i);
    }
  }
  const ps = fx.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) { rem(ps, i); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.g * dt;
    p.vx *= 1 - Math.min(1, dt * 1.6);
    p.rot += p.vr * dt;
    if (p.kind === 'smoke') { p.size += dt * 14; p.vy -= dt * 8; }
  }
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i];
    r.life -= dt;
    if (r.life <= 0) rem(fx.rings, i);
  }
  for (let i = fx.popups.length - 1; i >= 0; i--) {
    const p = fx.popups[i];
    p.life -= dt;
    if (p.life <= 0) { rem(fx.popups, i); continue; }
    p.y += p.vy * dt;
    p.vy *= 1 - Math.min(1, dt * 2.2);
  }
}

export function drawParticles(ctx, fx) {
  ctx.save();
  for (const p of fx.particles) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = p.kind === 'smoke' ? t * 0.42 : Math.min(1, t * 1.5);
    if (p.kind === 'debris') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4);
      ctx.restore();
    } else if (p.kind === 'spark' || p.kind === 'ember') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.7), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1 : 0.6 + t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  for (const r of fx.rings) {
    const t = 1 - r.life / r.maxLife;
    const rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - t, 2));
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width * (1 - t * 0.6);
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rad, rad * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawPopups(ctx, fx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of fx.popups) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = t > 0.75 ? 1 : t / 0.75;
    ctx.font = `700 ${(p.size * 1.15).toFixed(1)}px "Barlow Condensed", sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(24, 18, 10, 0.85)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function clearFx(fx) {
  fx.particles.length = 0;
  fx.rings.length = 0;
  fx.popups.length = 0;
  if (fx.popupCooldowns) fx.popupCooldowns.length = 0;
  fx.clock = 0;
}
