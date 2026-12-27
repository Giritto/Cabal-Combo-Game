// Code-drawn pixel fighters. Every part is plotted with whole-pixel rectangles, so limbs and
// weapons can move freely while staying crisp. Fighters face right; origin is between the feet.

const DARK = '#0b0a10';

export const LOOKS = {
  'force-blader': {
    hair: '#d9b552', hairHi: '#ffe79a', style: 'spiky', skin: '#f0c9a4', eye: '#3f8f3a',
    coat: '#23262c', coatHi: '#3a3f48', trim: '#7ee23c', leg: '#17191e', boot: '#2f343c', arm: '#2b2f36',
    tails: 'coat', weapon: 'sword', blade: '#5ff03a', core: '#e6ffd0', fx: '#7dff4a',
  },
  'force-shielder': {
    female: true, hair: '#d8b06a', hairHi: '#fbe0a0', style: 'ponytail', skin: '#f3cfae', eye: '#7a5a2a',
    coat: '#3b3a40', coatHi: '#6b675f', trim: '#c79a45', leg: '#2a2a30', boot: '#5a564f', arm: '#4b4a50',
    tails: 'waist', tailColor: '#b98a34', tailHi: '#e2b85a', weapon: 'shield', blade: '#e8d9a0', core: '#fffbe0', fx: '#ffcf5a',
  },
  'force-archer': {
    female: true, hair: '#b9c0dc', hairHi: '#f3f5ff', style: 'highpony', skin: '#f6d6bf', eye: '#4468c8',
    coat: '#22305e', coatHi: '#3c539c', trim: '#d9a948', leg: '#f0cdb4', boot: '#1c2547', arm: '#2b3c74', midriff: true,
    tails: 'jacket', tailColor: '#22305e', tailHi: '#3c539c', weapon: 'bow', blade: '#c98b2e', core: '#ffb340', fx: '#ffa63a',
  },
  'force-gunner': {
    female: true, hair: '#1f1a2a', hairHi: '#4b3b62', style: 'long', skin: '#f3cdb6', eye: '#a03048',
    coat: '#26222b', coatHi: '#45404e', trim: '#c4304a', leg: '#3a2f3b', boot: '#1d1a22', arm: '#302b36',
    weapon: 'gun', blade: '#8d7a4e', core: '#ff5a5a', fx: '#ff5b5b',
  },
  gladiator: {
    hair: '#26262b', hairHi: '#585a62', style: 'slick', skin: '#e6b48c', eye: '#8a4a20',
    coat: '#4b4850', coatHi: '#85818b', trim: '#d0963f', leg: '#35333a', boot: '#6b6770', arm: '#5e5a63', horns: '#e0a94e', big: true,
    cape: '#34353d', capeHi: '#565862', tails: 'tabard', tailColor: '#2c2a31', tailHi: '#d0963f',
    weapon: 'glaives', blade: '#3b3e38', core: '#d5dad2', glow: '#ff8a2a', fx: '#ff9a3a',
  },
  blader: {
    hair: '#1b2227', hairHi: '#41545c', style: 'topknot', skin: '#ecc39d', eye: '#3a4a2a',
    coat: '#343a2f', coatHi: '#56604a', trim: '#b6ee3a', leg: '#4a5140', boot: '#22261f', arm: '#3d4437', baggy: true,
    tails: 'waist', tailColor: '#2a2f26', tailHi: '#a8df34', weapon: 'dual', blade: '#58e63c', core: '#dcffc4', fx: '#9dff4a',
  },
  wizard: {
    female: true, hair: '#17151b', hairHi: '#403c4a', style: 'long', hairLength: 27, skin: '#f6d2b8', eye: '#5a7a2a',
    coat: '#3b3034', coatHi: '#5b4a4e', trim: '#9fd42e', leg: '#f6d2b8', boot: '#3b3034', arm: '#3b3034', bell: true, scarf: '#a9d83a',
    tails: 'sash', tailColor: '#3b3034', tailHi: '#9fd42e', weapon: 'staff', blade: '#6b5a4a', prong: '#9fd42e', core: '#c8ff5a', fx: '#b4f04a',
  },
  warrior: {
    hair: '#23262a', hairHi: '#4d565c', style: 'slick', skin: '#e4b691', eye: '#2f5a4a',
    coat: '#2a302f', coatHi: '#56635f', trim: '#8fcf4a', leg: '#262b2b', boot: '#4a5552', arm: '#49544f', big: true,
    cape: '#1d5a50', capeHi: '#2f8574', weapon: 'great', blade: '#aeb8bd', core: '#eef6f6', fx: '#d6f5e6',
  },
  'dark-mage': {
    female: true, hair: '#20233a', hairHi: '#4d5888', style: 'sweptbob', skin: '#f4cdb4', eye: '#8a4a3a',
    coat: '#26242c', coatHi: '#a08038', trim: '#c9a445', leg: '#1b1a20', boot: '#2b2930', arm: '#8a6c30', midriff: true, gem: '#c04af0',
    tails: 'panels', tailColor: '#1f1d24', tailHi: '#c3c8d6', weapon: 'skull', blade: '#5a3cf0', core: '#a9c4ff', fx: '#8f7bff',
  },
};

export const RANGED = new Set(['force-archer', 'force-gunner', 'wizard', 'dark-mage']);

// ---------- pixel primitives ----------
export function px(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

export function line(c, x0, y0, x1, y1, w, color) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const o = w / 2;
  c.fillStyle = color;
  for (let i = 0; i <= n; i += 1) {
    c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - o), Math.round(y0 + ((y1 - y0) * i) / n - o), w, w);
  }
}

const rad = (d) => (d * Math.PI) / 180;

// ---------- weapons ----------
function sword(c, x, y, a, len, look, w = 3) {
  const dx = Math.cos(rad(a));
  const dy = Math.sin(rad(a));
  line(c, x - dx * 4, y - dy * 4, x + dx * 2, y + dy * 2, 2, '#4a4038');
  line(c, x + dx * 3 - dy * 3, y + dy * 3 + dx * 3, x + dx * 3 + dy * 3, y + dy * 3 - dx * 3, 2, look.trim);
  line(c, x + dx * 4, y + dy * 4, x + dx * len, y + dy * len, w, look.blade);
  line(c, x + dx * 5, y + dy * 5, x + dx * (len + 1), y + dy * (len + 1), 1, look.core);
}

function greatsword(c, x, y, a, look) {
  const dx = Math.cos(rad(a));
  const dy = Math.sin(rad(a));
  line(c, x - dx * 7, y - dy * 7, x + dx * 3, y + dy * 3, 2, '#3b3a3a');
  line(c, x + dx * 4 - dy * 5, y + dy * 4 + dx * 5, x + dx * 4 + dy * 5, y + dy * 4 - dx * 5, 3, '#5d6a66');
  line(c, x + dx * 6, y + dy * 6, x + dx * 28, y + dy * 28, 7, look.blade);
  line(c, x + dx * 28, y + dy * 28, x + dx * 32, y + dy * 32, 4, look.blade);
  line(c, x + dx * 7 - dy * 2, y + dy * 7 + dx * 2, x + dx * 31, y + dy * 31, 2, look.core);
  line(c, x + dx * 8 + dy * 2, y + dy * 8 - dx * 2, x + dx * 20 + dy * 2, y + dy * 20 - dx * 2, 1, look.trim);
}

function glaive(c, x, y, a, look, side) {
  // Crescent blade gripped at its hub: a long upper horn and a short lower one, both curving
  // back towards the wielder. `side` mirrors it for the far hand.
  const ox = Math.cos(rad(a));
  const oy = Math.sin(rad(a));
  const ux = oy * side;
  const uy = -ox * side;
  for (let s = -1; s <= 1.001; s += 0.025) {
    const along = s > 0 ? s * 28 : s * 15;
    const out = 4 - s * s * (s > 0 ? 7 : 5);
    const w = 5 * (1 - Math.abs(s) ** 1.8) + 0.5;
    const mx = x + ux * along + ox * out;
    const my = y + uy * along + oy * out;
    line(c, mx - ox * w * 0.5, my - oy * w * 0.5, mx + ox * w * 0.5, my + oy * w * 0.5, 2, look.blade);
    px(c, mx + ox * w * 0.6, my + oy * w * 0.6, 1, 1, look.core);
    if (Math.abs(s) < 0.75) px(c, mx - ox * w * 0.15, my - oy * w * 0.15, 1, 1, Math.abs(s) < 0.45 ? look.glow : look.trim);
  }
  // Barbs on the cutting edge
  [[17, 7], [-9, 7]].forEach(([k, r]) => line(c, x + ux * k + ox * 4, y + uy * k + oy * 4, x + ux * (k + 3) + ox * r, y + uy * (k + 3) + oy * r, 1, look.core));
  px(c, x + ox * 2 - 3, y + oy * 2 - 3, 6, 6, look.trim);
  px(c, x + ox * 2 - 2, y + oy * 2 - 2, 4, 4, '#6b3a16');
  px(c, x + ox * 2 - 1, y + oy * 2 - 1, 2, 2, look.glow);
}

function bow(c, x, y, a, pull, look, draw) {
  const dx = Math.cos(rad(a));
  const dy = Math.sin(rad(a));
  const at = (s) => [x - dy * s * 18 - dx * s * s * 8, y + dx * s * 18 - dy * s * s * 8];
  for (let s = -1; s <= 1.001; s += 0.05) {
    const [bx, by] = at(s);
    const w = Math.abs(s) > 0.75 ? 2 : 3;
    px(c, bx - w / 2, by - w / 2, w, w, look.blade);
    if (Math.abs(s) > 0.2) px(c, bx + dx, by + dy, 1, 1, look.core);
  }
  const [tx, ty] = at(-1);
  const [ux, uy] = at(1);
  const mx = draw ? pull.x : (tx + ux) / 2;
  const my = draw ? pull.y : (ty + uy) / 2;
  line(c, tx, ty, mx, my, 1, '#ffd98a');
  line(c, ux, uy, mx, my, 1, '#ffd98a');
  if (draw) line(c, mx, my, x + dx * 7, y + dy * 7, 2, look.core);
}

function gun(c, x, y, a, look) {
  const dx = Math.cos(rad(a));
  const dy = Math.sin(rad(a));
  line(c, x - dx * 10, y - dy * 10, x + dx * 14, y + dy * 14, 6, '#2c2932');
  line(c, x + dx * 4, y + dy * 4, x + dx * 24, y + dy * 24, 3, look.blade);
  line(c, x - dx * 8 + dy * 2, y - dy * 8 - dx * 2, x + dx * 12 + dy * 2, y + dy * 12 - dx * 2, 1, look.core);
  line(c, x + dx * 22 - dy * 2, y + dy * 22 + dx * 2, x + dx * 22 + dy * 2, y + dy * 22 - dx * 2, 3, '#4d4653');
}

function staff(c, x, y, a, look, time) {
  const dx = Math.cos(rad(a));
  const dy = Math.sin(rad(a));
  line(c, x - dx * 17, y - dy * 17, x + dx * 20, y + dy * 20, 2, look.blade);
  const gx = x + dx * 24;
  const gy = y + dy * 24;
  line(c, x + dx * 18, y + dy * 18, gx - dy * 5 + dx * 2, gy + dx * 5 + dy * 2, 2, look.prong);
  line(c, x + dx * 18, y + dy * 18, gx + dy * 5 + dx * 2, gy - dx * 5 + dy * 2, 2, look.prong);
  px(c, gx - 2, gy - 2, 5, 5, look.core);
  px(c, gx - 1, gy - 1, 2, 2, Math.sin(time * 5) > 0 ? '#ffffff' : look.trim);
}

function crystal(c, x, y) {
  [1, 3, 5, 5, 3, 3, 1, 1].forEach((w, i) => px(c, x - (w >> 1), y - 4 + i, w, 1, i < 2 ? '#2c2a4c' : '#4f6dff'));
  px(c, x, y - 1, 1, 4, '#c5e4ff');
  px(c, x - 2, y - 5, 1, 2, '#2c2a4c');
  px(c, x + 2, y - 5, 1, 2, '#2c2a4c');
}

function skull(c, x, y, look, time) {
  // A skull burning inside a violet flame above the palm.
  const oy = y - 10 + Math.round(Math.sin(time * 3));
  [5, 9, 11, 11, 11, 11, 11, 9, 7, 5].forEach((w, i) => px(c, x - (w >> 1), oy - 5 + i, w, 1, look.blade));
  const lick = Math.sin(time * 11) > 0 ? 1 : 0;
  px(c, x - 3 + lick, oy - 8, 2, 3, look.blade);
  px(c, x + 1, oy - 9 + lick, 2, 4, look.blade);
  px(c, x - 3, oy - 4, 7, 5, look.core);
  px(c, x - 2, oy + 1, 5, 2, look.core);
  px(c, x - 2, oy - 2, 2, 2, '#160f33');
  px(c, x + 1, oy - 2, 2, 2, '#160f33');
  px(c, x - 1, oy + 2, 1, 1, '#160f33');
  px(c, x + 1, oy + 2, 1, 1, '#160f33');
}

function shield(c, x, y, look) {
  const rows = [5, 9, 11, 13, 13, 13, 13, 13, 11, 11, 9, 7, 5, 3];
  rows.forEach((w, i) => px(c, x - (w >> 1), y - 8 + i, w, 1, i < 2 ? look.tailHi : '#8a6a32'));
  rows.forEach((w, i) => { if (w > 5) px(c, x - (w >> 1) + 2, y - 8 + i, w - 4, 1, '#4d4538'); });
  px(c, x - 1, y - 6, 2, 10, look.tailHi);
  px(c, x - 3, y - 3, 6, 2, look.tailHi);
  px(c, x - 1, y - 3, 2, 2, '#fff6cf');
}

// ---------- body ----------
function leg(c, look, hx, hy, fx, fy, far) {
  const w = look.baggy ? 6 : look.female ? 3 : look.big ? 5 : 4;
  const kx = (hx + fx) / 2 + 2;
  const ky = (hy + fy) / 2;
  line(c, hx, hy, kx, ky, w, far ? look.boot : look.leg);
  line(c, kx, ky, fx, fy - 3, look.baggy ? 5 : w, look.boot);
  px(c, fx - 2, fy - 3, look.female ? 5 : 6, 3, look.boot);
  if (!far) px(c, kx - 1, ky - 1, 2, 2, look.trim);
}

function arm(c, look, sx, sy, hx, hy, far) {
  const w = look.big ? 4 : 3;
  const ex = (sx + hx) / 2 - 1;
  const ey = (sy + hy) / 2 + 3;
  line(c, sx, sy, ex, ey, w, far ? look.coat : look.arm);
  line(c, ex, ey, hx, hy, w, far ? look.coat : look.coatHi);
  if (look.bell) {
    // Wide sleeve hanging from the forearm
    for (let i = 0; i < 7; i += 1) {
      const t = i / 6;
      line(c, ex + (hx - ex) * t, ey + (hy - ey) * t, ex + (hx - ex) * t - 1, ey + (hy - ey) * t + 2 + i, 2, i === 6 ? look.trim : look.coat);
    }
  }
  px(c, hx - 1, hy - 1, 3, 3, look.skin);
}

function backLayer(c, look, shX, shY, hipY, hx, hy, time, sway) {
  const s = (k) => Math.sin(time * 2.4 + k) * 1.2 - sway * k;
  if (look.cape) {
    for (let i = 0; i < 30; i += 1) {
      const w = 9 + Math.round(i * 0.35);
      const x = shX - 8 - i * 0.22 + s(i / 14);
      px(c, x, shY + i, w, 1, look.cape);
      px(c, x, shY + i, 2, 1, look.capeHi);
    }
  }
  if (['coat', 'panels', 'sash'].includes(look.tails)) {
    for (let i = 0; i < 16; i += 1) {
      const w = 9 + Math.round(i * 0.4);
      const x = -6 - i * 0.35 + s(i / 10);
      px(c, x, hipY - 2 + i, w, 1, look.tailColor || look.coat);
      px(c, x, hipY - 2 + i, 1, 1, look.tails === 'coat' ? look.trim : look.tailHi);
      if (look.tails === 'panels' && i % 5 === 3) px(c, x - 1, hipY - 2 + i, 1, 2, look.tailHi);
    }
  }
  if (look.scarf) {
    for (let i = 0; i < 17; i += 1) px(c, shX - 6 - i * 0.55 + s(i / 8), shY + i, i > 13 ? 2 : 4, 1, i % 5 === 4 ? look.trim : look.scarf);
  }
  if (look.weapon === 'skull') {
    [[-17, -30], [-9, -56], [15, -58]].forEach(([x, y], i) => crystal(c, x + Math.sin(time * 1.3 + i * 2) * 1.5, y + Math.sin(time * 2 + i * 2.1) * 2));
  }
  if (look.style === 'ponytail' || look.style === 'highpony') {
    const n = look.style === 'highpony' ? 24 : 18;
    for (let i = 0; i < n; i += 1) {
      const x = hx - 7 - Math.sin(i / 7) * 4 + s(i / 12);
      const w = i < 3 || i > n - 5 ? 2 : 4;
      px(c, x, hy - 11 + i, w, 1, look.hair);
      px(c, x + 1, hy - 11 + i, 1, 1, look.hairHi);
    }
  }
  if (look.style === 'long') {
    const n = look.hairLength || 20;
    for (let i = 0; i < n; i += 1) px(c, hx - 7 + s(i / 16), hy - 9 + i, i > n - 4 ? 4 : 7, 1, i % 6 === 2 ? look.hairHi : look.hair);
  }
  if (look.style === 'topknot') {
    line(c, hx - 3, hy - 13, hx - 6 + s(0.4), hy - 18, 3, look.hair);
    line(c, hx - 6, hy - 17, hx - 11 + s(1), hy - 8, 2, look.hair);
  }
}

function torso(c, look, shX, shY, hipY) {
  const h = hipY - shY + 1;
  for (let i = 0; i < h; i += 1) {
    const t = i / h;
    const x = shX * (1 - t);
    let w = look.big ? 12 - Math.round(t * 3) : 10 - Math.round(t * 2);
    if (look.female) w = t < 0.4 ? 9 : t < 0.75 ? 6 : 8;
    const skin = look.midriff && t >= 0.42 && t < 0.75;
    px(c, x - w / 2, shY + i, w, 1, skin ? look.skin : look.coat);
    if (!skin) px(c, x + w / 2 - 3, shY + i, 2, 1, look.coatHi);
  }
  if (look.female && look.midriff) px(c, shX - 1, shY, 4, 2, look.skin);
  line(c, shX + 1, shY + 2, 1, hipY - 2, 1, look.midriff ? look.skin : look.trim);
  px(c, -5, hipY - 1, 10, 2, look.trim);
  if (look.gem) {
    px(c, 0, hipY - 2, 4, 4, '#d8cfae');
    px(c, 1, hipY - 1, 2, 2, look.gem);
  }
}

function frontTails(c, look, hipY, time, sway) {
  const s = (k) => Math.sin(time * 2.4 + k) * 0.9 - sway * k;
  if (look.tails === 'waist') {
    for (let i = 0; i < 10; i += 1) {
      px(c, -6 + s(i / 9), hipY + i, 6, 1, look.tailColor);
      px(c, -1 + s(i / 9), hipY + i, 1, 1, look.tailHi);
    }
  } else if (look.tails === 'tabard') {
    for (let i = 0; i < 13; i += 1) {
      const x = -3 + s(i / 10);
      px(c, x, hipY + 1 + i, 7, 1, look.tailColor);
      px(c, x, hipY + 1 + i, 1, 1, look.tailHi);
      px(c, x + 6, hipY + 1 + i, 1, 1, look.tailHi);
      if (i > 10) px(c, x + 1, hipY + 1 + i, 5, 1, i === 11 ? look.tailHi : look.coatHi);
    }
    px(c, 0, hipY + 5, 1, 4, look.glow);
  } else if (look.tails === 'jacket') {
    for (let i = 0; i < 8; i += 1) px(c, -7 + s(i / 9), hipY + i, 7, 1, i === 7 ? look.trim : look.tailColor);
  } else if (look.tails === 'panels') {
    // Split skirt: a black panel over the near hip with a barbed silver edge
    for (let i = 0; i < 14; i += 1) {
      const x = -5 + s(i / 10);
      px(c, x, hipY + i, 4, 1, i === 11 ? look.trim : look.tailColor);
      px(c, x + 4, hipY + i, i % 5 === 3 ? 2 : 1, 1, look.tailHi);
    }
    px(c, -1 + s(1.4), hipY + 14, 1, 2, look.tailHi);
  } else if (look.tails === 'sash') {
    // Long lime-edged panel that leaves the leading leg bare
    for (let i = 0; i < 14; i += 1) {
      const x = -5 + s(i / 10);
      px(c, x, hipY + i, 6, 1, i > 11 ? look.tailHi : look.tailColor);
      px(c, x, hipY + i, 1, 1, look.tailHi);
      px(c, x + 5, hipY + i, 1, 1, look.tailHi);
    }
    px(c, -5, hipY - 1, 7, 3, look.scarf);
  }
}

function head(c, look, x, y) {
  const { hair, hairHi: hi, skin } = look;
  px(c, x - 1, y - 1, 3, 3, skin);
  px(c, x - 5, y - 10, 10, 8, skin);
  px(c, x - 4, y - 2, 9, 1, skin);
  px(c, x - 2, y - 1, 5, 1, skin);
  // Tall anime eyes: dark lash, coloured iris.
  px(c, x - 1, y - 6, 2, 3, '#17121c');
  px(c, x + 3, y - 6, 2, 3, '#17121c');
  px(c, x, y - 5, 1, 2, look.eye);
  px(c, x + 4, y - 5, 1, 2, look.eye);
  px(c, x - 1, y - 6, 1, 1, '#ffffff');

  // Hair cap and side lock
  px(c, x - 6, y - 12, 11, 3, hair);
  px(c, x - 5, y - 13, 9, 1, hair);
  px(c, x - 6, y - 9, 3, look.female ? 8 : 5, hair);
  px(c, x - 4, y - 12, 5, 1, hi);
  if (look.style !== 'slick') {
    px(c, x - 3, y - 9, 3, 2, hair);
    px(c, x + 1, y - 9, 4, 1, hair);
    px(c, x + 3, y - 8, 1, 1, hair);
  }
  if (look.style === 'spiky') {
    [[-7, -11, 2], [-5, -15, 2], [-2, -16, 2], [1, -15, 3], [4, -13, 2], [-8, -8, 3]].forEach(([dx, dy, w]) => px(c, x + dx, y + dy, w, 3, hair));
    px(c, x - 2, y - 15, 1, 3, hi);
    px(c, x + 2, y - 14, 1, 2, hi);
  } else if (look.style === 'sweptbob') {
    // Asymmetric bob falling over one eye
    px(c, x - 7, y - 11, 4, 11, hair);
    px(c, x - 3, y - 9, 4, 5, hair);
    px(c, x - 2, y - 4, 2, 2, hair);
    px(c, x - 5, y - 11, 6, 1, hi);
    px(c, x - 2, y - 8, 1, 4, hi);
  } else if (look.style === 'topknot') {
    px(c, x - 4, y - 15, 4, 2, look.trim);
  } else if (look.style === 'slick') {
    px(c, x - 7, y - 11, 2, 5, hair);
    px(c, x - 1, y - 11, 5, 1, hi);
    px(c, x - 5, y - 10, 1, 4, hi);
  } else if (look.style === 'highpony') {
    px(c, x - 7, y - 13, 3, 3, look.trim);
  }
}

function pauldrons(c, look, shX, shY) {
  const w = look.big ? 7 : 5;
  px(c, shX - w - 1, shY - 1, w, 4, look.coatHi);
  px(c, shX - w - 1, shY - 1, w, 1, look.trim);
  if (look.horns) {
    // Broad plates on both shoulders, each with a gold horn curving up and out
    for (const d of [-1, 1]) {
      const x = shX + d * 8;
      px(c, x - 3, shY - 1, 6, 5, look.coatHi);
      px(c, x - 3, shY + 3, 6, 1, look.trim);
      line(c, x + d, shY - 2, x + d * 3, shY - 6, 2, look.horns);
      line(c, x + d * 3, shY - 7, x + d * 3, shY - 9, 1, '#fff0c0');
    }
  }
  if (look.scarf) {
    px(c, shX - 5, shY - 2, 9, 3, look.scarf);
    px(c, shX, shY + 1, 2, 2, look.trim);
  }
  if (look.hairLength) {
    // Long lock falling in front of the shoulder
    for (let i = 0; i < 15; i += 1) px(c, shX - 6, shY - 3 + i, i > 11 ? 2 : 4, 1, look.hair);
    px(c, shX - 5, shY, 1, 8, look.hairHi);
  }
}

export const IDLE = { x: 0, y: 0, c: 0, lean: 0, hfx: 9, hfy: -19, hbx: -6, hby: -17, wa: -55, wb: -120, ffx: 6, fbx: -6, ffy: 0, fby: 0, draw: 0, sway: 0 };

const IDLE_BY_WEAPON = {
  sword: { wa: -50 },
  shield: { wa: -40, hbx: -7, hby: -19 },
  bow: { hfx: 10, hfy: -20, wa: 15, hbx: -5, hby: -17 },
  gun: { hfx: 6, hfy: -17, hbx: 11, hby: -19, wa: -8 },
  glaives: { hfx: 13, hfy: -15, wa: 24, hbx: -13, hby: -15, wb: 156 },
  dual: { hfx: 10, hfy: -17, wa: 25, hbx: -8, hby: -19, wb: 215 },
  staff: { hfx: 9, hfy: -20, wa: -62, hbx: -7, hby: -18 },
  great: { hfx: 7, hfy: -22, wa: -125, hbx: 3, hby: -19 },
  skull: { hfx: 12, hfy: -24, hbx: -7, hby: -16 },
};

export function idlePose(look) {
  return { ...IDLE, ...IDLE_BY_WEAPON[look.weapon] };
}

function drawBody(c, look, p, time) {
  const hipY = -15 + p.c;
  const shX = p.lean;
  const shY = hipY - 12;
  const hx = p.lean * 1.35;
  const hy = shY - 2;
  const hf = { x: p.hfx, y: p.hfy };
  const hb = { x: p.hbx, y: p.hby };

  backLayer(c, look, shX, shY, hipY, hx, hy, time, p.sway);
  if (look.weapon === 'dual') sword(c, hb.x, hb.y, p.wb, 21, look, 2);
  if (look.weapon === 'glaives') glaive(c, hb.x, hb.y, p.wb, look, -1);
  // Resting on the shoulder, the greatsword sits behind the head.
  const shouldered = look.weapon === 'great' && p.wa < -80;
  if (shouldered) greatsword(c, hf.x, hf.y, p.wa, look);
  arm(c, look, shX - 4, shY + 2, hb.x, hb.y, true);
  leg(c, look, -2, hipY, p.fbx, p.fby, true);
  leg(c, look, 2, hipY, p.ffx, p.ffy, false);
  torso(c, look, shX, shY, hipY);
  frontTails(c, look, hipY, time, p.sway);
  head(c, look, hx, hy);
  if (look.weapon === 'sword') sword(c, hf.x, hf.y, p.wa, 25, look);
  if (look.weapon === 'shield') sword(c, hf.x, hf.y, p.wa, 19, look);
  if (look.weapon === 'dual') sword(c, hf.x, hf.y, p.wa, 23, look, 2);
  if (look.weapon === 'great' && !shouldered) greatsword(c, hf.x, hf.y, p.wa, look);
  if (look.weapon === 'bow') bow(c, hf.x, hf.y, p.wa, hb, look, p.draw > 0.5);
  if (look.weapon === 'gun') gun(c, hf.x, hf.y, p.wa, look);
  if (look.weapon === 'staff') staff(c, hf.x, hf.y, p.wa, look, time);
  arm(c, look, shX + 3, shY + 2, hf.x, hf.y, false);
  pauldrons(c, look, shX, shY);
  if (look.weapon === 'glaives') glaive(c, hf.x, hf.y, p.wa, look, 1);
  if (look.weapon === 'skull') skull(c, hf.x, hf.y, look, time);
  if (look.weapon === 'shield') shield(c, hb.x, hb.y, look);
}

const SW = 150;
const SH = 120;
const OX = 75;
const OY = 100;
let sprite = null;
let mask = null;

function makeCanvas() {
  const el = document.createElement('canvas');
  el.width = SW;
  el.height = SH;
  return el.getContext('2d');
}

/** Draws a fighter with a one-pixel outline. flash = draw as a white silhouette (on being hit). */
export function drawFighter(ctx, look, pose, x, y, { flip = false, time = 0, flash = false } = {}) {
  sprite ||= makeCanvas();
  mask ||= makeCanvas();
  sprite.setTransform(1, 0, 0, 1, 0, 0);
  sprite.clearRect(0, 0, SW, SH);
  sprite.setTransform(flip ? -1 : 1, 0, 0, 1, OX, OY);
  drawBody(sprite, look, pose, time);

  mask.globalCompositeOperation = 'source-over';
  mask.clearRect(0, 0, SW, SH);
  mask.drawImage(sprite.canvas, 0, 0);
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = flash ? '#ffffff' : DARK;
  mask.fillRect(0, 0, SW, SH);

  const dx = Math.round(x + (flip ? -pose.x : pose.x)) - OX;
  const dy = Math.round(y + pose.y) - OY;
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => ctx.drawImage(mask.canvas, dx + a, dy + b));
  ctx.drawImage(flash ? mask.canvas : sprite.canvas, dx, dy);
}
