// Skill-driven scheduling of subsequent gauges. Pure JavaScript.
//
// Data availability (nipperlug.com skills wiki, Cabal Online):
//   AVAILABLE : skill id (skillIdx), name, skillType (attack classification),
//               castTime (s), castTimeCombo (s).
//   NOT PRESENT: frameHit, frameFiring, animation frames, FX hit/firing frames,
//               firing-animation-local frame.
// A frame-based branch is implemented below and activates automatically
// if a skill object carries those fields. With the current data it does not fire,
// so the fallback sources below are used and are clearly labelled approximate.
import {
  START_DELAY,
  GAUGE_DURATION,
  HIT_REFERENCE,
  EXCELLENT_CENTER,
  FRAMES_PER_SECOND,
} from './comboConfig.js';

export const TIMING_SOURCE = {
  FRAME: 'frame',           // original hit/firing frame data (exact, when present)
  CAST_COMBO: 'castCombo',  // castTimeCombo from wiki (APPROXIMATION)
  CAST: 'cast',             // castTime from wiki (APPROXIMATION)
  FIXED: 'fixed',           // user-configured interval (APPROXIMATION)
};

export const TIMING_SOURCE_LABEL = {
  [TIMING_SOURCE.FRAME]: 'Frame data (exact)',
  [TIMING_SOURCE.CAST_COMBO]: 'castTimeCombo (approximation)',
  [TIMING_SOURCE.CAST]: 'castTime (approximation)',
  [TIMING_SOURCE.FIXED]: 'Fixed interval (approximation)',
};

/** Any skill with a combo cast time can be used inside a combo. */
export function isComboEligible(skill) {
  return !!skill && typeof skill.castCombo === 'number' && skill.castCombo > 0;
}

/** The "Combo Start" skill, which starts the combo and also accepts gauge inputs. */
export function isComboStarter(skill) {
  return !!skill && skill.type === 'combo';
}

/** The first gauge of a normal combo starts this many seconds after the combo starts. */
export function initialGaugeStart(startTime) {
  return startTime + START_DELAY;
}

/**
 * Original attack-skill event selection:
 *   eventAt = (frameHit === frameFiring ? frameHit : frameFiring) / 30
 *   if eventAt > animationEnd: eventAt = animationEnd - 0.65
 * Returns null when the skill has no frame metadata.
 */
export function eventSecondsFromFrames(skill) {
  if (!skill || typeof skill.frameHit !== 'number' || typeof skill.frameFiring !== 'number') {
    return null;
  }
  const frame = skill.frameHit === skill.frameFiring ? skill.frameHit : skill.frameFiring;
  let seconds = frame / FRAMES_PER_SECOND;

  if (typeof skill.animationEnd === 'number' && seconds > skill.animationEnd) {
    seconds = skill.animationEnd - GAUGE_DURATION;
  }

  // FX-specific early-hit correction. Only applies when FX + animation metadata exist.
  // If hitReference < 50% of the effective animation duration, use the 80% point instead.
  if (skill.fx && typeof skill.fx.animationDuration === 'number') {
    const duration = skill.fx.animationDuration;
    if (seconds < duration * 0.5) {
      seconds = duration * 0.8;
    }
  }
  return seconds;
}

// The hit point sits this long before the EXCELLENT centre (0.50 - 0.25).
const HIT_TO_CENTRE = EXCELLENT_CENTER - HIT_REFERENCE;

/**
 * Resolves the seconds from the start of a skill to its event (hit/firing) point, plus the
 * skill's full `duration`.
 *
 * A cast time is the skill's whole length: Nipperlug divides damage by it to get DPS, so it is
 * the time from one press to the next. The best moment for the next press is therefore exactly
 * when it runs out, which puts the event point HIT_TO_CENTRE before the end.
 */
export function resolveEventSeconds(skill, { source = TIMING_SOURCE.CAST_COMBO, fixedSeconds = 1.0 } = {}) {
  const fromFrames = eventSecondsFromFrames(skill);
  if (fromFrames !== null) {
    return { seconds: fromFrames, duration: fromFrames + HIT_TO_CENTRE, source: TIMING_SOURCE.FRAME, approximate: false };
  }
  const field = { [TIMING_SOURCE.CAST]: 'cast', [TIMING_SOURCE.CAST_COMBO]: 'castCombo' }[source];
  const value = field && skill ? skill[field] : null;
  const known = typeof value === 'number' && value > 0;
  const duration = known ? value : fixedSeconds;
  return {
    seconds: duration - HIT_TO_CENTRE,
    duration,
    source: known ? source : TIMING_SOURCE.FIXED,
    approximate: true,
  };
}

/**
 * Calculates the next gauge start after a successful input at successTime.
 *   eventAt        = successTime + eventSeconds   (absolute)
 *   nextGaugeStart   = eventAt - HIT_REFERENCE
 * The start is clamped so it never precedes the successful input.
 */
export function nextGaugeStart(successTime, skill, options) {
  const resolved = resolveEventSeconds(skill, options);
  const eventAt = successTime + resolved.seconds;
  let gaugeStart;

if (resolved.duration > 2.0) {
  // Long skills: start the next gauge when 70% of the cast has elapsed.
  gaugeStart = successTime + resolved.duration * 0.70;
} else {
  // Short skills: preserve the original timing.
  gaugeStart = eventAt - HIT_REFERENCE;
}
  let clamped = false;
  if (gaugeStart < successTime) {
    gaugeStart = successTime;
    clamped = true;
  }
  return {
    gaugeStart,
    eventAt,
    eventSeconds: resolved.seconds,
    duration: resolved.duration,
    source: resolved.source,
    approximate: resolved.approximate,
    clamped,
  };
}
