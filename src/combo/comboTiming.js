// Pure timing math. No React, no DOM, no clock access.
import {
  TIMING_TIERS,
  GAUGE_DURATION,
  EXCELLENT_CENTER,
  HIT_REFERENCE,
  FRAMES_PER_SECOND,
  TIMING_EPSILON,
} from './comboConfig.js';

/** Returns the index of the active tier for a successful-hit count. */
export function tierForHits(hitCount, tiers = TIMING_TIERS) {
  let index = 0;
  for (let i = 0; i < tiers.length; i += 1) {
    if (hitCount >= tiers[i].startHit) index = i;
  }
  return index;
}

/**
 * Computes the six absolute boundaries for a gauge that starts at gaugeStart,
 * using the tier selected by tierIndex. Mirrors the original formulas exactly.
 */
export function timingWindows(gaugeStart, tierIndex, tiers = TIMING_TIERS) {
  const tier = tiers[tierIndex];
  const scale = (v) => v / FRAMES_PER_SECOND;

  const excellentValue = tier.excellent;
  const goodValue = tier.good;
  const badValue = tier.bad;

  const excellentCenter = gaugeStart + EXCELLENT_CENTER;
  const excellentHalfWidth = scale(excellentValue);
  const goodHalfWidth = scale(goodValue + excellentValue);
  const badHalfWidth = scale(badValue + goodValue + excellentValue);

  const badFrom = excellentCenter - badHalfWidth;
  const goodFrom = excellentCenter - goodHalfWidth;
  const excellentFrom = excellentCenter - excellentHalfWidth;
  const excellentTo = excellentCenter + excellentHalfWidth;
  const goodTo = excellentCenter + goodHalfWidth;
  let badTo = excellentCenter + badHalfWidth;

  // Deadline adjustment.
  const gaugeEnd = gaugeStart + GAUGE_DURATION;
  if (badTo - gaugeEnd > 0.1) {
    badTo = gaugeEnd;
  }

  return {
    tierIndex,
    gaugeStart,
    hitReference: gaugeStart + HIT_REFERENCE,
    excellentCenter,
    excellentHalfWidth,
    goodHalfWidth,
    badHalfWidth,
    badFrom,
    goodFrom,
    excellentFrom,
    excellentTo,
    goodTo,
    badTo,
    gaugeEnd,
  };
}

/**
 * Grades an absolute input timestamp against the window boundaries.
 * Conditions follow the specification exactly (inclusive/exclusive edges preserved);
 * TIMING_EPSILON only absorbs floating-point representation error.
 * Returns 'EXCELLENT' | 'GOOD' | 'BAD' | 'MISS'.
 */
export function gradeAt(time, w) {
  const e = TIMING_EPSILON;
  const eStart = w.excellentFrom - e;
  const eEnd = w.excellentTo + e;
  const gStart = w.goodFrom - e;
  const gEnd = w.goodTo + e;
  const bStart = w.badFrom - e;
  const bEnd = w.badTo + e;

  if (time >= eStart && time <= eEnd) return 'EXCELLENT';

  if ((time >= gStart && time < eStart) || (time > eEnd && time <= gEnd)) return 'GOOD';

  if ((time >= bStart && time < gStart) || (time > gEnd && time <= bEnd)) return 'BAD';

  return 'MISS';
}

/** Gauge progress 0..1 over the configured 0.65 s gauge, based on the absolute clock. */
export function gaugeProgress(now, gaugeStart) {
  const p = (now - gaugeStart) / GAUGE_DURATION;
  return Math.min(1, Math.max(0, p));
}

/** Converts a window boundary to milliseconds relative to gauge start (for display). */
export function relativeMs(time, gaugeStart) {
  return Math.round((time - gaugeStart) * 1000);
}
