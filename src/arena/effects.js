// Skill effects as pure functions of elapsed time: a dropped frame never desynchronises them.
import { line, px } from './fighters.js';

const WHITE = '#ffffff';

function ring(ctx, x, y, r, w, color, squash = 1) {
  const n = Math.max(8, Math.ceil(r * 5));
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    px(ctx, x + Math.cos(a) * r - w / 2, y + Math.sin(a) * r * squash - w / 2, w, w, color);
  }
}

function disc(ctx, x, y, r, color) {
  for (let dy = -r; dy <= r; dy += 1) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    px(ctx, x - w, y + dy, w * 2 + 1, 1, color);
  }
}

const ARCS = { down: [-115, 65], up: [100, -85], wide: [165, -35], slam: [-125, 85] };

/** The sweep left behind by a blade, starting just before the strike lands. */
export function drawSwing(ctx, move, age, x, y, color) {
  const p = (age + 0.05) / 0.2;
  if (p < 0 || p > 1) return;
  if (move === 'thrust' || move === 'bash') {
    const reach = 22 + p * 22;
    line(ctx, x + 14 + p * 14, y, x + reach, y, p < 0.6 ? 3 : 1, color);
    line(ctx, x + 18 + p * 14, y, x + reach + 3, y, 1, WHITE);
    return;
  }
  const [a0, a1] = ARCS[move] || ARCS.down;
  const headT = Math.min(1, p * 2.2);
  const tailT = Math.max(0, p * 1.6 - 0.6);
  const squash = move === 'wide' ? 0.45 : 1;
  for (let t = tailT; t <= headT; t += 0.012) {
    const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
    const w = Math.max(1, Math.round(6 * Math.sin(Math.PI * Math.min(1, (t - tailT) / Math.max(0.1, headT - tailT)))));
    const cx = Math.cos(a);
    const cy = Math.sin(a) * squash;
    px(ctx, x + cx * 29 - w / 2, y + cy * 29 - w / 2, w, w, color);
    if (w > 2) px(ctx, x + cx * 31, y + cy * 31, 2, 2, WHITE);
  }
}

/** Charge-up glimmer at the caster's hand. */
export function drawCharge(ctx, p, x, y, color) {
  for (let i = 0; i < 7; i += 1) {
    const a = i * 0.9 + p * 4;
    const r = 13 * (1 - ((p * 2 + i / 7) % 1));
    px(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 2, 2, i % 3 ? color : WHITE);
  }
  if (p > 0.4) px(ctx, x - 1, y - 1, 3, 3, WHITE);
}

/** Projectile between release (p=0) and landing (p=1). */
export function drawFlight(ctx, fx, p, x0, y0, x1, y1, color) {
  const x = x0 + (x1 - x0) * p;
  const y = y0 + (y1 - y0) * p;
  if (fx === 'bolt') {
    line(ctx, x - 12, y, x + 4, y, 2, color);
    px(ctx, x + 2, y - 2, 4, 4, WHITE);
  } else if (fx === 'lance') {
    line(ctx, x - 24, y, x + 6, y, 4, color);
    line(ctx, x - 16, y, x + 10, y, 2, WHITE);
  } else if (fx === 'ball') {
    disc(ctx, x, y, 8, color);
    disc(ctx, x + 1, y - 1, 4, WHITE);
    for (let i = 1; i < 5; i += 1) px(ctx, x - 7 - i * 4, y + ((i * 5) % 9) - 4, 3, 3, color);
  } else if (fx === 'burst') {
    disc(ctx, x, y, 4, color);
    disc(ctx, x, y, 2, WHITE);
  } else if (fx === 'wave') {
    for (let a = -65; a <= 65; a += 5) {
      const r = (a * Math.PI) / 180;
      px(ctx, x + Math.cos(r) * 13 - 10, y + Math.sin(r) * 17, 4, 3, Math.abs(a) < 30 ? WHITE : color);
    }
  } else if (fx === 'rain') {
    for (let i = 0; i < 6; i += 1) {
      const q = Math.min(1, p * 1.25 - i * 0.05);
      if (q < 0) continue;
      const tx = x1 - 18 + i * 7;
      const ty = -14 + (y1 + 12) * q;
      line(ctx, tx - 7, ty - 13, tx, ty, 2, color);
      px(ctx, tx - 1, ty - 1, 3, 3, WHITE);
    }
  } else if (fx === 'field') {
    ring(ctx, x1, y1 + 22, 5 + p * 22, 2, color, 0.28);
  }
}

/** What the target's side of the arena shows once a strike lands. */
export function drawImpact(ctx, fx, age, x, y, groundY, color, last, muzzleX, muzzleY) {
  if (age < 0) return;
  if (fx === 'beam' && age < 0.2) {
    const w = age < 0.07 ? 8 : age < 0.14 ? 5 : 2;
    line(ctx, muzzleX, muzzleY, x, y, w, color);
    line(ctx, muzzleX, muzzleY, x, y, Math.max(1, w - 4), WHITE);
  }
  const span = last ? 0.34 : 0.24;
  const p = age / span;
  if (p > 1) return;
  const size = (last ? 1.45 : 1) * (fx === 'ball' || fx === 'burst' ? 1.35 : 1);
  if (fx === 'burst' || fx === 'ball') {
    if (p < 0.35) disc(ctx, x, y, Math.round(12 * size), p < 0.15 ? WHITE : color);
    ring(ctx, x, y, (8 + p * 18) * size, p < 0.5 ? 4 : 2, color);
  }
  if (fx === 'field' || fx === 'rain') {
    ring(ctx, x, groundY - 2, 10 + p * 26, 2, color, 0.28);
    for (let i = 0; i < 7; i += 1) {
      const h = 34 * Math.sin(Math.PI * p) * (i % 2 ? 0.65 : 1);
      line(ctx, x - 24 + i * 8, groundY - 1, x - 24 + i * 8, groundY - h, 2, i % 3 ? color : WHITE);
    }
  }
  if (fx === 'ground') {
    for (let i = 0; i < 8; i += 1) {
      const q = p * 2 - i * 0.13;
      if (q <= 0 || q >= 1) continue;
      const h = 5 + 17 * Math.sin(q * Math.PI) * (1 - i * 0.05);
      px(ctx, x - 22 + i * 7, groundY - h, 5, Math.ceil(h), i % 2 ? color : '#6b625c');
      px(ctx, x - 21 + i * 7, groundY - h, 2, 3, WHITE);
    }
  }
  const rays = last ? 10 : 7;
  for (let i = 0; i < rays; i += 1) {
    const a = (i / rays) * Math.PI * 2 + 0.35;
    const r0 = (3 + p * 14) * size;
    const r1 = r0 + (1 - p) * 9 * size;
    line(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, p < 0.4 ? 2 : 1, i % 2 ? color : WHITE);
  }
}
