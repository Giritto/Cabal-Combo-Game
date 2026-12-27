// Chooses and poses an animation for each skill from its name and type. Visual only:
// the timing engine never reads anything from here.
import { idlePose, RANGED } from './fighters.js';

const ELEMENTS = [
  [/terra|stone|earth|quake|seismic|dig|meteor/, '#d79a4e'],
  [/aqua|hydro/, '#4aa8ff'],
  [/freez|ice|icicle|hail|arctic|glacial/, '#a8ecff'],
  [/wind|storm|vacuum|sonic|whirl|tornado/, '#8df0c0'],
  [/lightning|satellite|ion|energy/, '#ffe95e'],
  [/fire|burning|blaze|infernal|sunset|crimson|apocalypse|hell/, '#ff7a35'],
  [/crystal|prismatic/, '#ff9cf0'],
  [/venom|poison|acid|creeping|nature/, '#9be04a'],
  [/dark|shadow|skull|death|night|abyssal|demon|soul|spirit|bone|reaper|doom/, '#b86bff'],
];

function shape(n) {
  if (/lance|javelin|ballista|drilled/.test(n)) return 'lance';
  if (/ray|beam|lightning strike|valkyrie/.test(n)) return 'beam';
  if (/barrage|forest|shower|hail|meteor|satellite|missiles|fallen|night fall|shadow fall|swarm|storm blitz/.test(n)) return 'rain';
  if (/field|trap|fog|waltz|affair|vacuum|collapse|gravity|totem|requiem|pain|offering|harvest|redemption/.test(n)) return 'field';
  if (/blast|explosion|bomb|burst|grenade|freeze|hand|scream|vanquish/.test(n)) return 'burst';
  if (/cannon|canon|crasher|smasher|launcher|bombard|gluttony|mouse/.test(n)) return 'ball';
  return 'bolt';
}

const MELEE_CYCLES = [
  ['down', 'up', 'wide'],
  ['thrust', 'up', 'down'],
  ['wide', 'down', 'thrust'],
  ['up', 'wide', 'slam'],
];

function meleeMoves(n, id) {
  if (/stab|thrust|charge|assault|scud|kick|dash|shadow step/.test(n)) return ['thrust'];
  if (/cross|double|triple|twin|dual|trinity/.test(n)) return ['down', 'up'];
  if (/rising|soaring/.test(n)) return ['up'];
  if (/round|whirl|tornado|waving|crescent|spiral|rolling|dance|cut/.test(n)) return ['wide', 'wide', 'up'];
  if (/slam|crush|crash|guillotine|hammer|divide|break|quake|seismic|cataclysm|apocalypse|press|smash|earth|impact/.test(n)) return ['slam'];
  return MELEE_CYCLES[id % MELEE_CYCLES.length];
}

const RECOVERY = 0.2; // time kept after the last hit to return to stance

/**
 * Hit times within `duration`. Listed first/last hits are at normal cast speed, so they are scaled
 * by the same factor that shortens the cast. Skills without listed hits get evenly spaced swings.
 */
function strikeTimes(name, skill, duration) {
  const latest = duration - Math.min(RECOVERY, duration * 0.35);
  if (skill.hits) {
    const speed = duration / (skill.cast || skill.castCombo);
    const last = Math.min(skill.lastHit * speed, latest);
    // Some listed hits land after the cast is over; those are pulled in, keeping their order.
    const first = skill.hits === 1 ? last : Math.min(skill.firstHit * speed, last - Math.min(0.06 * (skill.hits - 1), last * 0.6));
    return Array.from({ length: skill.hits }, (_, i) => first + ((last - first) * i) / Math.max(1, skill.hits - 1));
  }
  const named = /triple|trinity/.test(name) ? 3 : /double|dual|twin|cross/.test(name) ? 2 : 0;
  const count = named || Math.max(1, Math.round(duration / 0.8));
  const last = Math.min(duration * 0.75, latest);
  return Array.from({ length: count }, (_, i) => (last * (i + 1)) / count);
}

/** Describes how a skill plays: move list, strike times, projectile shape and colour. */
export function planSkill(classId, look, skill, duration) {
  const n = skill.name.toLowerCase();
  const color = (ELEMENTS.find(([re]) => re.test(n)) || [null, look.fx])[1];
  const magic = RANGED.has(classId) || (skill.type === 'magic_attack' && !/shield shock/.test(n)) || skill.type === 'totem';
  const wave = !magic && /sword cannon|soaring|shot|ray|grenade|splinter|cry/.test(n);
  const strikes = strikeTimes(n, skill, duration);
  // Hits can land faster than a body can swing; the body then follows every second or third one.
  const swings = strikes.filter((s, i) => {
    const step = Math.max(1, Math.ceil(0.18 / Math.max(0.01, (strikes[1] ?? 9) - strikes[0])));
    return (strikes.length - 1 - i) % step === 0;
  });
  return {
    color,
    duration,
    strikes,
    swings,
    magic,
    fx: magic ? shape(n) : wave ? 'wave' : /quake|seismic|terra|earth|cataclysm|apocalypse|slam|crash/.test(n) ? 'ground' : 'none',
    flight: magic || wave ? Math.min(0.16, strikes[0] * 0.5) : 0,
    moves: magic ? ['cast'] : /shield/.test(n) ? ['bash', 'down'] : meleeMoves(n, skill.id),
  };
}

// [wind-up, strike] keyframes, layered over the class's idle stance.
const MOVES = {
  down: [
    { x: 4, lean: -3, hfx: -3, hfy: -39, hbx: 4, hby: -30, wa: -135, wb: -160, c: 0 },
    { x: 14, lean: 5, hfx: 15, hfy: -14, hbx: 7, hby: -18, wa: 38, wb: 160, ffx: 12, fbx: -9, c: 3, sway: 2 },
  ],
  up: [
    { x: 6, lean: 3, hfx: -5, hfy: -11, hbx: -9, hby: -14, wa: 130, wb: 150, c: 4, ffx: 9 },
    { x: 14, lean: -2, hfx: 14, hfy: -36, hbx: 9, hby: -26, wa: -58, wb: -30, ffx: 9, fbx: -8, sway: 2 },
  ],
  thrust: [
    { x: -2, lean: -4, hfx: -6, hfy: -23, hbx: 8, hby: -25, wa: 0, wb: -20, c: 2, fbx: -9 },
    { x: 18, lean: 6, hfx: 18, hfy: -23, hbx: -8, hby: -22, wa: 0, wb: 180, ffx: 14, fbx: -12, c: 4, sway: 3 },
  ],
  wide: [
    { x: 5, lean: -3, hfx: -9, hfy: -24, hbx: -9, hby: -21, wa: 185, wb: 160, c: 2 },
    { x: 14, lean: 3, hfx: 17, hfy: -23, hbx: 11, hby: -20, wa: -8, wb: 15, ffx: 11, fbx: -8, c: 2, sway: 3 },
  ],
  slam: [
    { x: 7, y: -16, lean: -2, hfx: 1, hfy: -41, hbx: -3, hby: -39, wa: -115, wb: -130, ffx: 4, fbx: -5, ffy: -5, fby: -3 },
    { x: 15, y: 0, lean: 7, hfx: 15, hfy: -10, hbx: 10, hby: -11, wa: 58, wb: 70, ffx: 11, fbx: -9, c: 6, sway: 3 },
  ],
  bash: [
    { x: 0, lean: -3, hbx: -8, hby: -22, hfx: 3, hfy: -20, wa: -100, c: 2 },
    { x: 18, lean: 6, hbx: 16, hby: -22, hfx: -2, hfy: -19, wa: -130, ffx: 13, fbx: -10, c: 3, sway: 3 },
  ],
};

const CAST = {
  bow: [
    { lean: -2, hfx: 14, hfy: -26, hbx: -4, hby: -26, wa: -2, draw: 1, ffx: 9, fbx: -8, c: 1 },
    { lean: -1, hfx: 15, hfy: -26, hbx: -9, hby: -24, wa: -4, draw: 0, ffx: 9, fbx: -8, c: 1, sway: 1 },
  ],
  gun: [
    { lean: 2, hfx: 6, hfy: -20, hbx: 14, hby: -21, wa: 0, ffx: 10, fbx: -9, c: 3 },
    { x: -4, lean: -3, hfx: 2, hfy: -21, hbx: 10, hby: -22, wa: -9, ffx: 11, fbx: -10, c: 3, sway: -2 },
  ],
  staff: [
    { lean: -2, hfx: 4, hfy: -35, hbx: -7, hby: -28, wa: -88, c: 0 },
    { x: 3, lean: 4, hfx: 15, hfy: -25, hbx: 12, hby: -29, wa: -20, ffx: 10, c: 2, sway: 2 },
  ],
  skull: [
    { lean: -2, hfx: 3, hfy: -36, hbx: -8, hby: -33, c: -1 },
    { x: 3, lean: 4, hfx: 17, hfy: -23, hbx: 13, hby: -28, ffx: 9, c: 2, sway: 2 },
  ],
  // Blade classes cast with the free hand while the weapon is held back.
  offhand: [
    { lean: -2, hbx: 2, hby: -28, hfx: 0, hfy: -15, wa: 150, c: 1 },
    { x: 3, lean: 4, hbx: 18, hby: -26, hfx: -5, hfy: -17, wa: 165, ffx: 10, fbx: -8, c: 2, sway: 2 },
  ],
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t;

function mix(a, b, t) {
  const out = {};
  for (const k in a) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

function frames(look, plan, i) {
  const idle = idlePose(look);
  const move = plan.moves[i % plan.moves.length];
  const pair = move === 'cast' ? CAST[look.weapon] || CAST.offhand : MOVES[move];
  return pair.map((k) => ({ ...idle, ...k }));
}

const HOLD = 0.1;
const SNAP = 0.09;

/**
 * Body pose `t` seconds into a skill. Wind-ups stretch to fill the time before each strike and the
 * recovery ends exactly at plan.duration, so the animation always runs at the skill's cast speed.
 */
export function skillPose(look, plan, t) {
  const idle = idlePose(look);
  if (t >= plan.duration) return idle;
  let from = idle;
  let segStart = 0;
  for (let i = 0; i < plan.swings.length; i += 1) {
    const [windup, strike] = frames(look, plan, i);
    const release = plan.swings[i] - plan.flight;
    if (t < release) {
      const snap = Math.min(SNAP, (release - segStart) * 0.4);
      const span = release - snap - segStart;
      if (t < segStart + span) return mix(from, windup, easeOut(clamp01((t - segStart) / span)));
      return mix(windup, strike, easeIn(clamp01((t - segStart - span) / snap)));
    }
    const next = plan.swings[i + 1] === undefined ? plan.duration : plan.swings[i + 1] - plan.flight;
    const hold = Math.min(HOLD, (next - release) * 0.3);
    if (t < release + hold) return strike;
    from = strike;
    segStart = release + hold;
  }
  return mix(from, idle, easeOut(clamp01((t - segStart) / (plan.duration - segStart))));
}

export function moveAt(plan, i) {
  return plan.moves[i % plan.moves.length];
}
