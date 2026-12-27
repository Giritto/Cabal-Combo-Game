// Single home for all combo timing constants and the XML-derived tier table.
// Pure JavaScript: no React, no DOM.

// Window values are the configured ones. Thresholds are customised: hits 1-10, 11-20, 21+.
// (The original XML switches at 15 and 30 successful hits.)
export const TIER_NAMES = ['Easy', 'Medium', 'Hardest'];

export const TIMING_XML = `
<timing_tiers>
  <tier range="0:1.35:2.70:0.45"/>
  <tier range="10:0.75:1.50:0.25"/>
  <tier range="20:0.15:0.30:0.05"/>
</timing_tiers>
`;

// Timing constants (seconds).
export const START_DELAY = 0.85;      // delay before the first gauge of a normal combo
export const GAUGE_DURATION = 0.65;  // configured maximum gauge duration (actual constant, not the 0.75 comment)
export const HIT_REFERENCE = 0.25;  // hit-time reference: 0.25 s after gauge start
export const EXCELLENT_CENTER = 0.5; // EXCELLENT centre: 0.50 s after gauge start
export const INPUT_LIMIT = 1.5; // informational only: the real input limit is the calculated BAD end
export const FRAMES_PER_SECOND = 30;     // the original code divides frame values by 30

// Tolerance (1 microsecond) used ONLY to absorb floating-point representation error
// and the 6-decimal rounding of the published test values (e.g. 0.483333 stands for
// 0.4833333...). It is three orders of magnitude below performance.now() resolution.
export const TIMING_EPSILON = 1e-6;

/**
 * Parses the <tier range="start:bad:good:excellent"/> entries.
 * Returns tiers sorted by starting hit count. Values are kept as raw XML numbers;
 * conversion to seconds happens in comboTiming.js.
 */
export function parseTimingTiers(xml) {
  const tiers = [];
  const re = /range="([^"]+)"/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const parts = m[1].split(':').map((p) => Number(p.trim()));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      throw new Error(`Invalid range entry: "${m[1]}"`);
    }
    const [startHit, bad, good, excellent] = parts;
    tiers.push({ startHit, bad, good, excellent });
  }
  if (tiers.length === 0) throw new Error('No tier entries found');
  tiers.sort((a, b) => a.startHit - b.startHit);
  if (tiers[0].startHit !== 0) throw new Error('First combo tier must start at hit 0');
  return tiers;
}

export const TIMING_TIERS = parseTimingTiers(TIMING_XML);
