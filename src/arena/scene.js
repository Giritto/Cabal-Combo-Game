// Composes one arena frame. Reads the engine's latest skill use; never writes to the engine.
import { drawFighter, idlePose, line, LOOKS, px, RANGED } from './fighters.js';
import { moveAt, planSkill, skillPose } from './skillAnimation.js';
import { drawCharge, drawFlight, drawImpact, drawSwing } from './effects.js';

export const ARENA_HEIGHT = 112;
const GROUND = ARENA_HEIGHT - 17;

/** Gothic hall: stairs and throne in the middle, ember light left, violet light right. */
function paintHall(W) {
  const el = document.createElement('canvas');
  el.width = W;
  el.height = ARENA_HEIGHT;
  const c = el.getContext('2d');
  const cx = Math.floor(W / 2);
  px(c, 0, 0, W, ARENA_HEIGHT, '#0e0d14');
  // Stone wall, tinted from both sides
  for (let y = 0; y < 78; y += 8) {
    for (let x = (y / 8) % 2 ? -8 : 0; x < W; x += 16) {
      const side = x / W;
      const near = Math.abs(side - 0.5) * 2;
      const r = Math.round(20 + (side < 0.5 ? near * 34 : near * 14));
      const g = Math.round(17 + near * 4);
      const b = Math.round(26 + (side > 0.5 ? near * 40 : near * 10));
      const v = ((x * 7 + y * 13) % 5) - 2;
      px(c, x, y, 15, 7, `rgb(${r + v},${g + v},${b + v})`);
    }
  }
  // Arch and throne
  for (let y = 0; y < 66; y += 1) {
    const w = y < 22 ? Math.round(Math.sqrt(22 * 22 - (22 - y) ** 2) * 1.6) : 35;
    px(c, cx - w, y + 8, w * 2, 1, '#09080e');
    px(c, cx - w - 3, y + 8, 3, 1, '#2f2b3b');
    px(c, cx + w, y + 8, 3, 1, '#2f2b3b');
  }
  line(c, cx - 15, 58, cx - 20, 22, 2, '#2a2634');
  line(c, cx + 15, 58, cx + 20, 22, 2, '#2a2634');
  line(c, cx - 20, 22, cx - 10, 32, 2, '#2a2634');
  line(c, cx + 20, 22, cx + 10, 32, 2, '#2a2634');
  px(c, cx - 11, 30, 22, 30, '#1c1925');
  px(c, cx - 7, 36, 14, 18, '#3a1521');
  for (let i = 0; i < 5; i += 1) px(c, cx - 20 - i * 5, 60 + i * 4, 40 + i * 10, 4, i % 2 ? '#201d2a' : '#2a2636');
  // Pillars
  for (const f of [0.1, 0.27, 0.73, 0.9]) {
    const x = Math.round(W * f);
    px(c, x - 8, 0, 16, 80, f < 0.5 ? '#2c1a22' : '#201c36');
    px(c, x - 6, 0, 3, 80, f < 0.5 ? '#4a2a30' : '#352f58');
    px(c, x - 11, 72, 22, 9, f < 0.5 ? '#38222a' : '#2a2546');
    px(c, x - 10, 4, 20, 5, f < 0.5 ? '#38222a' : '#2a2546');
  }
  // Floor
  for (let y = 80; y < ARENA_HEIGHT; y += 1) {
    const d = (y - 80) / 32;
    px(c, 0, y, W, 1, `rgb(${20 + d * 12},${18 + d * 10},${28 + d * 18})`);
  }
  for (let i = -9; i <= 9; i += 1) line(c, cx + i * 17, 80, cx + i * 34, ARENA_HEIGHT, 1, '#15131f');
  px(c, 0, 80, W, 1, '#3a3450');
  // Rune circle
  for (let a = 0; a < 360; a += 1) {
    const r = (a * Math.PI) / 180;
    px(c, cx + Math.cos(r) * 88, GROUND + 2 + Math.sin(r) * 11, 1, 1, '#4753a8');
    if (a % 12 < 8) px(c, cx + Math.cos(r) * 74, GROUND + 2 + Math.sin(r) * 8, 1, 1, '#353e80');
  }
  return el;
}

function candles(ctx, W, time) {
  for (const f of [0.045, 0.155, 0.215, 0.785, 0.845, 0.955]) {
    const x = Math.round(W * f);
    const y = 58 + Math.round(((f * 97) % 1) * 12);
    const up = Math.sin(time * 9 + f * 60) > 0 ? 1 : 0;
    ctx.globalAlpha = 0.13;
    px(ctx, x - 6, y - 8, 14, 14, '#ff9a4a');
    ctx.globalAlpha = 1;
    px(ctx, x, y, 2, 7, '#c9b79a');
    px(ctx, x, y - 3 - up, 2, 3 + up, '#ff9a3a');
    px(ctx, x, y - 2, 1, 2, '#fff0b0');
  }
}

export function createScene() {
  let hall = null;
  let plan = null;
  let planKey = '';
  let shownClass = null;
  let staleCast = 0; // the previous class's last skill must not carry over to a new fighter

  return function draw(ctx, W, now, { classId, opponentId, snapshot, still }) {
    if (!hall || hall.width !== W) hall = paintHall(W);
    const look = LOOKS[classId];
    const foe = LOOKS[opponentId];
    const { lastResult } = snapshot;
    if (classId !== shownClass) {
      staleCast = shownClass && snapshot.cast ? snapshot.cast.id : 0;
      shownClass = classId;
    }
    const cast = snapshot.cast && snapshot.cast.id !== staleCast ? snapshot.cast : null;

    const key = cast ? `${cast.id}:${classId}` : '';
    if (key !== planKey) {
      plan = cast ? planSkill(classId, look, cast.skill, cast.duration) : null;
      planKey = key;
    }
    const t = cast ? now - cast.startTime : 99;
    const cx = Math.floor(W / 2);
    const gap = RANGED.has(classId) ? Math.min(74, cx - 34) : 31;
    const ax = cx - gap;
    const ox = cx + (RANGED.has(classId) ? gap : 29);

    // Time since the most recent strike landed
    let hitAge = 99;
    let hitLast = false;
    if (plan) {
      plan.strikes.forEach((s, i) => {
        if (t >= s) {
          hitAge = t - s;
          hitLast = i === plan.strikes.length - 1;
        }
      });
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(hall, 0, 0);
    candles(ctx, W, still ? 0 : now);
    if (!still && hitLast && hitAge < 0.14) ctx.setTransform(1, 0, 0, 1, Math.round(Math.sin(hitAge * 90) * 2), 0);

    ctx.globalAlpha = 0.45;
    px(ctx, ax - 14, GROUND - 1, 28, 3, '#000000');
    px(ctx, ox - 14, GROUND - 1, 28, 3, '#000000');
    ctx.globalAlpha = 1;

    // Opponent: guard stance, knocked back by each strike
    const breathe = still ? 0 : Math.round(Math.sin(now * 2.6) * 0.6);
    const foePose = idlePose(foe);
    foePose.c = still ? 0 : Math.round(Math.sin(now * 2.6 + 1.7) * 0.6);
    if (hitAge < 0.28) {
      const k = 1 - hitAge / 0.28;
      foePose.x = -(hitLast ? 9 : 5) * k;
      foePose.lean = -5 * k;
      foePose.c = 2;
      foePose.sway = -2 * k;
    }
    drawFighter(ctx, foe, foePose, ox, GROUND, { flip: true, time: still ? 0 : now + 3, flash: hitLast && hitAge < 0.045 });

    // Player
    let pose = plan && t >= 0 ? skillPose(look, plan, t) : idlePose(look);
    const casting = plan && t < plan.duration;
    if (!casting) {
      pose = { ...pose, c: pose.c + breathe };
      const missAge = lastResult && lastResult.miss ? now - lastResult.time : 99;
      if (missAge >= 0 && missAge < 0.55) {
        const k = Math.sin((Math.PI * missAge) / 0.55);
        pose = { ...pose, lean: 6 * k, c: 5 * k, x: 3 * k, hfy: pose.hfy + 6 * k, wa: pose.wa + 45 * k };
      }
    }
    drawFighter(ctx, look, pose, ax, GROUND, { time: still ? 0 : now });

    if (!plan || t < 0) return;
    const tx = ox - 2;
    const ty = GROUND - 25;
    const hand = look.weapon === 'bow' || look.weapon === 'gun' ? 26 : 22;
    const mx = ax + pose.x + hand;
    const my = GROUND - (look.weapon === 'staff' ? 32 : 24);
    // Where the spell gathers: weapon tip for casters, free hand for blade classes
    const reach = { staff: 24, gun: 24, bow: 8, skull: 0 }[look.weapon];
    const aim = (pose.wa * Math.PI) / 180;
    const gx = ax + pose.x + (reach === undefined ? pose.hbx : pose.hfx + (reach ? Math.cos(aim) * reach : 0));
    const gy = GROUND + pose.y + (reach === undefined ? pose.hby : pose.hfy + (reach ? Math.sin(aim) * reach : -9));
    if (!plan.magic) {
      plan.swings.forEach((s, i) => drawSwing(ctx, moveAt(plan, i), t - s + plan.flight, ax + pose.x + 4, GROUND - 22, plan.color));
    }
    plan.strikes.forEach((s, i) => {
      const age = t - s;
      const last = i === plan.strikes.length - 1;
      const release = s - plan.flight;
      const prev = i ? plan.strikes[i - 1] : 0;
      if (plan.magic && t < release && t > prev) {
        drawCharge(ctx, (t - prev) / Math.max(0.05, release - prev), gx, gy, plan.color);
      }
      if (plan.flight && t >= release && age < 0) drawFlight(ctx, plan.fx, 1 + age / plan.flight, mx, my, tx, ty, plan.color);
      drawImpact(ctx, plan.fx, age, tx, ty, GROUND, plan.color, last, mx, my);
    });
  };
}
