// Automated logic tests for the timing engine (no UI). Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTimingTiers, TIMING_XML, TIMING_TIERS } from './comboConfig.js';
import { tierForHits, timingWindows, gradeAt } from './comboTiming.js';
import { ComboEngine, STATES } from './comboEngine.js';
import { CLASSES, RANKS } from '../data/skills.js';
import { LOOKS, idlePose } from '../arena/fighters.js';
import { planSkill, skillPose } from '../arena/skillAnimation.js';
import { eventSecondsFromFrames, resolveEventSeconds, nextGaugeStart, TIMING_SOURCE, isComboEligible } from './skillTiming.js';

const EPS = 1e-6;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < EPS, `${msg ?? ''} expected ${b} got ${a}`);

// ---------- XML configuration ----------
test('XML is parsed into three tiers with the configured values', () => {
  const tiers = parseTimingTiers(TIMING_XML);
  assert.deepEqual(tiers, [
    { startHit: 0, bad: 1.35, good: 2.7, excellent: 0.45 },
    { startHit: 10, bad: 0.75, good: 1.5, excellent: 0.25 },
    { startHit: 20, bad: 0.15, good: 0.3, excellent: 0.05 },
  ]);
  assert.equal(TIMING_TIERS.length, 3);
});

test('tier selection depends on successful-hit count, switching at 10 and 20', () => {
  assert.equal(tierForHits(0), 0);
  assert.equal(tierForHits(1), 0);
  assert.equal(tierForHits(9), 0);
  assert.equal(tierForHits(10), 1);
  assert.equal(tierForHits(19), 1);
  assert.equal(tierForHits(20), 2);
  assert.equal(tierForHits(500), 2);
});

// ---------- six boundaries (spec table, relative to gauge start) ----------
const TABLE = [
  [0, [0.35, 0.395, 0.485, 0.515, 0.605, 0.65]],
  [1, [0.416667, 0.441667, 0.491667, 0.508333, 0.558333, 0.583333]],
  [2, [0.483333, 0.488333, 0.498333, 0.501667, 0.511667, 0.516667]],
];

test('boundaries match the specification table for all three tiers', () => {
  for (const [tier, expected] of TABLE) {
    const w = timingWindows(0, tier);
    const actual = [w.badFrom, w.goodFrom, w.excellentFrom, w.excellentTo, w.goodTo, w.badTo];
    actual.forEach((v, i) => near(v, expected[i], `tier ${tier} boundary ${i}`));
    near(w.excellentCenter, 0.5, 'centre never moves');
  }
});

test('BAD deadline adjustment keeps the calculated end when it is not too late', () => {
  const w = timingWindows(10, 0);
  near(w.badTo - 10, 0.65, 'tier 1 BAD end');
});

// ---------- grading (spec tests, relative times with gauge start at 0) ----------
const GRADE_CASES = [
  [0, 0.35, 'BAD'], [0, 0.395, 'GOOD'], [0, 0.485, 'EXCELLENT'], [0, 0.5, 'EXCELLENT'],
  [0, 0.515, 'EXCELLENT'], [0, 0.605, 'GOOD'], [0, 0.65, 'BAD'],
  [1, 0.416667, 'BAD'], [1, 0.441667, 'GOOD'], [1, 0.491667, 'EXCELLENT'], [1, 0.5, 'EXCELLENT'],
  [1, 0.508333, 'EXCELLENT'], [1, 0.558333, 'GOOD'], [1, 0.583333, 'BAD'],
  [2, 0.483333, 'BAD'], [2, 0.488333, 'GOOD'], [2, 0.498333, 'EXCELLENT'], [2, 0.5, 'EXCELLENT'],
  [2, 0.501667, 'EXCELLENT'], [2, 0.511667, 'GOOD'], [2, 0.516667, 'BAD'],
];

test('grades match the specification for each tier, including exact boundaries', () => {
  for (const [tier, t, expected] of GRADE_CASES) {
    const w = timingWindows(0, tier);
    assert.equal(gradeAt(t, w), expected, `tier ${tier} at ${t}`);
  }
});

test('just outside the BAD boundaries is MISS, and the result is independent of gauge start', () => {
  for (const [tier] of TABLE) {
    const w = timingWindows(0, tier);
    assert.equal(gradeAt(w.badFrom - 1e-4, w), 'MISS');
    assert.equal(gradeAt(w.badTo + 1e-4, w), 'MISS');
  }
  // Same offsets with a large absolute gauge start (floating-point stability).
  const base = 123456.789;
  for (const [tier, t, expected] of GRADE_CASES) {
    const w = timingWindows(base, tier);
    assert.equal(gradeAt(base + t, w), expected, `offset tier ${tier} at ${t}`);
  }
});

test('before the BAD window and after the deadline are MISS', () => {
  const w = timingWindows(0, 0);
  assert.equal(gradeAt(0.0, w), 'MISS');
  assert.equal(gradeAt(0.34, w), 'MISS');
  assert.equal(gradeAt(0.66, w), 'MISS');
});

// ---------- skill scheduling ----------
test('frame metadata is used when present (hit === firing uses hit; otherwise firing), /30 conversion', () => {
  assert.equal(eventSecondsFromFrames({ frameHit: 30, frameFiring: 30 }), 1);
  assert.equal(eventSecondsFromFrames({ frameHit: 15, frameFiring: 45 }), 1.5);
  assert.equal(eventSecondsFromFrames({ frameHit: 15, frameFiring: 45, animationEnd: 1.0 }), 0.35);
});

test('no frame metadata in the supplied data: fallback is explicit and marked approximate', () => {
  const skill = { name: 'X', type: 'sword_attack', castCombo: 1.2 };
  const r = resolveEventSeconds(skill, { source: TIMING_SOURCE.CAST_COMBO });
  near(r.duration, 1.2);
  near(r.seconds, 0.95);
  assert.equal(r.approximate, true);
  assert.equal(r.source, TIMING_SOURCE.CAST_COMBO);
  const missing = resolveEventSeconds({ name: 'Y' }, { source: TIMING_SOURCE.CAST_COMBO, fixedSeconds: 0.9 });
  near(missing.duration, 0.9);
  assert.equal(missing.approximate, true);
});

test('a combo cast time ends on the EXCELLENT centre of the next gauge', () => {
  const s = nextGaugeStart(100, { name: 'X', type: 'magic_attack', castCombo: 1.0 }, { source: TIMING_SOURCE.CAST_COMBO });
  near(s.gaugeStart, 100 + 1.0 - 0.5, 'next gauge');
  near(s.eventAt, 100.75, 'event time');
});

test('only skills with a combo cast time are combo-eligible', () => {
  assert.equal(isComboEligible({ castCombo: 1 }), true);
  assert.equal(isComboEligible({ castCombo: null }), false);
  assert.equal(isComboEligible({ type: 'combo', castCombo: null }), false);
});

// ---------- engine flow ----------
const SKILL_A = { id: 1, name: 'A', type: 'sword_attack', castCombo: 1.0 };
const SKILL_B = { id: 2, name: 'B', type: 'magic_attack', castCombo: 2.0 };

function newEngine(seq = [SKILL_A, SKILL_B]) {
  return new ComboEngine({ sequence: seq, timingSource: TIMING_SOURCE.CAST_COMBO });
}

test('start: first gauge at +0.85 s, starting hit count 0, first tier', () => {
  const e = newEngine();
  e.start(10);
  assert.equal(e.getSnapshot().status, STATES.START_DELAY);
  assert.equal(e.getSnapshot().hitCount, 0);
  near(e.gauge.windows.gaugeStart, 10.85, 'initial gauge');
  e.tick(10.849);
  assert.equal(e.getSnapshot().status, STATES.START_DELAY);
  e.tick(10.85);
  assert.equal(e.getSnapshot().status, STATES.GAUGE_ACTIVE);
});

test('input before the gauge opens is MISS and ends the combo', () => {
  const e = newEngine();
  e.start(10);
  const r = e.input(10.5);
  assert.equal(r.grade, 'MISS');
  assert.equal(e.getSnapshot().status, STATES.ENDED);
  assert.equal(e.getSnapshot().hitCount, 0);
});

test('successful input increments the count once, keeps tier 0, and schedules the next skill gauge', () => {
  const e = newEngine();
  e.start(10);
  e.tick(10.85);
  const r = e.input(10.85 + 0.5); // EXCELLENT
  assert.equal(r.grade, 'EXCELLENT');
  const snap = e.getSnapshot();
  assert.equal(snap.hitCount, 1);
  assert.equal(snap.tierIndex, 0);
  assert.equal(snap.status, STATES.WAITING_FOR_GAUGE);
  assert.equal(snap.currentSkill.name, 'A'); // no cooldown, so the first skill is ready again
  near(snap.gauge.windows.gaugeStart, 10.85 + 0.5 + 1.0 - 0.5, 'next gauge start uses the skill just used (A)');
  // Second input before the next gauge is MISS (not counted as a success).
  e.input(10.85 + 0.51);
  assert.equal(e.getSnapshot().hitCount, 1);
  assert.equal(e.getSnapshot().status, STATES.ENDED);
});

test('one input per gauge: repeated calls inside a gauge do not add successes', () => {
  const e = newEngine();
  e.start(0);
  e.tick(0.85);
  e.input(0.85 + 0.5);
  e.input(0.85 + 0.5);
  e.input(0.85 + 0.5);
  assert.equal(e.getSnapshot().stats.total, 1);
  assert.equal(e.getSnapshot().hitCount, 1);
});

test('no press: the bar runs past the BAD deadline to its end before MISS', () => {
  const e = newEngine([SKILL_A]);
  e.start(0);
  e.tick(0.85);
  for (let i = 0; i < 10; i += 1) {
    e.input(e.gauge.windows.excellentCenter);
    e.tick(e.gauge.windows.gaugeStart);
  }
  // Tier 2 now: the BAD deadline is before the end of the bar.
  const { badTo, gaugeEnd } = e.gauge.windows;
  assert.ok(badTo < gaugeEnd);
  e.tick(badTo + 0.02);
  assert.equal(e.getSnapshot().status, STATES.GAUGE_ACTIVE); // still running
  e.tick(gaugeEnd); // still allowed at exactly the end
  assert.equal(e.getSnapshot().status, STATES.GAUGE_ACTIVE);
  e.tick(gaugeEnd + 0.001);
  const snap = e.getSnapshot();
  assert.equal(snap.status, STATES.ENDED);
  assert.equal(snap.lastResult.grade, 'MISS');
  assert.equal(snap.hitCount, 10);
});

test('a late press inside the bar still ends the combo as MISS', () => {
  const e = newEngine([SKILL_A]);
  e.start(0);
  e.tick(0.85);
  for (let i = 0; i < 10; i += 1) {
    e.input(e.gauge.windows.excellentCenter);
    e.tick(e.gauge.windows.gaugeStart);
  }
  const { badTo, gaugeEnd } = e.gauge.windows;
  const r = e.input(badTo + 0.02); // after the BAD deadline, before the bar ends
  assert.ok(badTo + 0.02 < gaugeEnd);
  assert.equal(r.grade, 'MISS');
  assert.equal(r.reason, 'late');
  assert.equal(e.getSnapshot().status, STATES.ENDED);
});

test('tier advances to tier 2 after the 10th successful hit, and tier 3 after the 20th', () => {
  const e = newEngine([SKILL_A]);
  let t = 0;
  e.start(t);
  t += 0.85;
  e.tick(t);
  for (let i = 1; i <= 30; i += 1) {
    const snap = e.getSnapshot();
    const expectedTier = i - 1 >= 20 ? 2 : i - 1 >= 10 ? 1 : 0;
    assert.equal(snap.tierIndex, expectedTier, `tier while gauge ${i}`);
    const w = e.gauge.windows;
    const excel = w.excellentCenter;
    const result = e.input(excel);
    assert.equal(result.grade, 'EXCELLENT');
    // Next gauge boundaries must match the tier that was active for it.
    const nextSnap = e.getSnapshot();
    if (i < 30) {
      const expectedNextTier = i >= 20 ? 2 : i >= 10 ? 1 : 0;
      assert.equal(nextSnap.tierIndex, expectedNextTier, `tier after hit ${i}`);
      const nw = e.gauge.windows;
      near(nw.badTo - nw.gaugeStart, timingWindows(0, expectedNextTier).badTo, `window width after hit ${i}`);
      e.tick(nw.gaugeStart);
      t = nw.gaugeStart;
    }
  }
  assert.equal(e.getSnapshot().hitCount, 30);
  assert.equal(e.getSnapshot().stats.highestCombo, 30);
});

test('a GOOD/BAD success counts exactly like EXCELLENT', () => {
  const e = newEngine([SKILL_A]);
  e.start(0);
  e.tick(0.85);
  const r = e.input(0.85 + 0.395); // GOOD boundary
  assert.equal(r.grade, 'GOOD');
  assert.equal(e.getSnapshot().hitCount, 1);
});

test('dropped frames do not change the grade: only the input timestamp matters', () => {
  const e1 = newEngine([SKILL_A]);
  e1.start(0);
  e1.tick(0.85);
  // Simulate a long gap with no ticks, then input at the exact same timestamp.
  const r1 = e1.input(0.85 + 0.4);
  const e2 = newEngine([SKILL_A]);
  e2.start(0);
  e2.tick(0.85); e2.tick(0.85 + 0.1); e2.tick(0.85 + 0.2); e2.tick(0.85 + 0.3); e2.tick(0.85 + 0.4);
  const r2 = e2.input(0.85 + 0.4);
  assert.equal(r1.grade, r2.grade);
});

test('a late input noticed only at input time is still graded as MISS (no tick needed)', () => {
  const e = newEngine([SKILL_A]);
  e.start(0);
  // No ticks at all; input arrives after the deadline.
  const r = e.input(0.85 + 0.7);
  assert.equal(r.grade, 'MISS');
  assert.equal(e.getSnapshot().status, STATES.ENDED);
});

test('stop does not count as MISS; restart resets counter, tier, history and timers', () => {
  const e = newEngine([SKILL_A]);
  e.start(0);
  e.tick(0.85);
  e.input(0.85 + 0.5);
  assert.equal(e.getSnapshot().hitCount, 1);
  e.stop();
  let snap = e.getSnapshot();
  assert.equal(snap.status, STATES.ENDED);
  assert.equal(snap.endReason, 'stopped');
  assert.equal(snap.stats.MISS, 0);
  e.restart(100);
  snap = e.getSnapshot();
  assert.equal(snap.status, STATES.START_DELAY);
  assert.equal(snap.hitCount, 0);
  assert.equal(snap.tierIndex, 0);
  assert.equal(snap.history.length, 0);
  assert.equal(snap.lastResult, null);
  near(e.gauge.windows.gaugeStart, 100.85, 'restart gauge');
  // Session stats keep accumulating across combos until resetStats().
  assert.equal(snap.stats.total, 1);
});

test('MISS ends the combo and records MISS in stats without changing the counter', () => {
  const e = newEngine([SKILL_A]);
  e.start(0);
  e.tick(0.85);
  e.input(0.85 + 0.5);
  e.tick(e.gauge.windows.gaugeStart);
  e.input(e.gauge.windows.gaugeStart + 0.01); // early
  const snap = e.getSnapshot();
  assert.equal(snap.status, STATES.ENDED);
  assert.equal(snap.hitCount, 1);
  assert.equal(snap.stats.MISS, 1);
  assert.equal(snap.stats.total, 1);
});

test('pressing a specific skill in a combo uses that skill and its timing', () => {
  const e = newEngine();
  e.start(0);
  e.useSkill(0.85 + 0.5, SKILL_B);
  const snap = e.getSnapshot();
  assert.equal(snap.hitCount, 1);
  assert.equal(snap.lastResult.skillName, 'B');
  assert.equal(snap.cast.skill.name, 'B');
  near(snap.gauge.windows.gaugeStart, 1.35 + 2.0 - 0.5, 'uses skill B timing');
});

test('a skill used outside a combo plays once and cannot overlap itself', () => {
  const e = newEngine();
  const skill = { ...SKILL_A, cast: 1.5 };
  e.useSkill(5, skill);
  assert.equal(e.getSnapshot().status, STATES.IDLE);
  assert.equal(e.getSnapshot().cast.duration, 1.5);
  e.useSkill(5.5, skill);
  assert.equal(e.getSnapshot().cast.id, 1);
  e.useSkill(6.6, skill);
  assert.equal(e.getSnapshot().cast.id, 2);
  assert.equal(e.getSnapshot().stats.total, 0);
});

test('combo key starts, then grades, and a slightly late press does not restart', () => {
  const e = newEngine();
  e.comboKey(0);
  assert.equal(e.getSnapshot().status, STATES.START_DELAY);
  assert.equal(e.comboKey(1.35).grade, 'EXCELLENT');
  const end = e.gauge.windows.gaugeEnd;
  e.tick(end + 0.01);
  e.comboKey(end + 0.05);
  assert.equal(e.getSnapshot().status, STATES.ENDED);
  e.comboKey(end + 1);
  assert.equal(e.getSnapshot().status, STATES.START_DELAY);
});

test('every skill: listed combo cast, gauge centre on its end, animation finished by then', () => {
  for (const cls of CLASSES) {
    for (const skill of cls.skills.filter((s) => s.type !== 'combo')) {
      const name = `${cls.id} ${skill.name}`;
      assert.ok(skill.castCombo > 0, `${name} has a combo cast time`);
      const s = nextGaugeStart(10, skill, { source: TIMING_SOURCE.CAST_COMBO });
      // A gauge cannot open before the press, so 0.5 s is the shortest possible gap.
      near(timingWindows(s.gaugeStart, 0).excellentCenter, 10 + Math.max(0.5, skill.castCombo), name);

      for (const duration of [skill.castCombo, skill.cast].filter((d) => d > 0)) {
        const look = LOOKS[cls.id];
        const plan = planSkill(cls.id, look, skill, duration);
        assert.equal(plan.strikes.length >= 1, true, name);
        plan.strikes.forEach((t, i) => {
          assert.ok(t > (i ? plan.strikes[i - 1] : 0) && t < duration, `${name} strike ${i} at ${t} of ${duration}`);
        });
        if (skill.hits) assert.equal(plan.strikes.length, skill.hits, `${name} hit count`);
        const end = skillPose(look, plan, duration);
        const idle = idlePose(look);
        for (const k in idle) near(end[k], idle[k], `${name} pose ${k}`);
      }
    }
  }
});

test('no battle mode skills are listed and every skill has a known grade', () => {
  for (const cls of CLASSES) {
    for (const s of cls.skills) {
      assert.ok(!s.type.startsWith('battle_mode'), s.name);
      assert.ok(!/#\d|No\. \d|Attack [AB]$|(Level|Stage) \d/.test(s.name), s.name);
      assert.ok(RANKS.includes(s.rank), `${s.name}: ${s.rank}`);
    }
  }
});

const cd = (id, castCombo, cooldown) => ({ id, name: `S${id}`, type: 'sword_attack', cast: castCombo, castCombo, cooldown });
const hitCentre = (e) => {
  const t = e.gauge.windows.excellentCenter;
  e.tick(e.gauge.windows.gaugeStart);
  e.comboKey(t);
  return e.getSnapshot().cast.skill.id;
};

test('combo key always uses the leftmost skill that is off cooldown', () => {
  // Skill 1 comes back while skill 4 is being used, so it is next, not skill 5.
  const e = newEngine([cd(1, 1, 3.5), cd(2, 1, 20), cd(3, 1, 20), cd(4, 1, 20), cd(5, 1, 20)]);
  e.start(0);
  const used = Array.from({ length: 6 }, () => {
    const planned = e.sequence[e.gauge.nextIndex].id;
    const id = hitCentre(e);
    assert.equal(id, planned, 'highlighted skill is the one used');
    return id;
  });
  assert.deepEqual(used, [1, 2, 3, 4, 1, 5]);
});

test('pressing a skill on cooldown does nothing and leaves the gauge open', () => {
  const a = cd(1, 1, 5);
  const e = newEngine([a, cd(2, 1, 1)]);
  e.start(0);
  hitCentre(e);
  const t = e.gauge.windows.excellentCenter;
  e.useSkill(t - 0.8, a); // even before the gauge opens, this is not an early press
  e.useSkill(t, a);
  let snap = e.getSnapshot();
  assert.equal(snap.hitCount, 1);
  assert.equal(snap.status, STATES.GAUGE_ACTIVE);
  assert.equal(snap.denied.skillId, 1);
  e.comboKey(t + 0.001);
  snap = e.getSnapshot();
  assert.equal(snap.hitCount, 2);
  assert.equal(snap.cast.skill.id, 2);
});

test('with every skill cooling down the combo ends for that reason', () => {
  const e = newEngine([cd(1, 1, 5)]);
  e.start(0);
  hitCentre(e);
  assert.equal(e.gauge.nextIndex, -1);
  e.tick(e.gauge.windows.gaugeEnd + 0.01);
  assert.equal(e.getSnapshot().endReason, 'cooldown');
});

test('cooldowns also apply outside combos and carry into the next one', () => {
  const a = cd(1, 1, 5);
  const e = newEngine([a, cd(2, 1, 1)]);
  e.useSkill(0, a);
  e.useSkill(3, a);
  assert.equal(e.getSnapshot().cast.id, 1);
  e.start(3);
  assert.equal(hitCentre(e), 2);
  e.stop();
  e.useSkill(6, a); // after the 4.35-5.35 cast of skill 2
  assert.equal(e.getSnapshot().cast.skill.id, 1);
  assert.equal(e.getSnapshot().cast.startTime, 6);
});

test('the default bar of every class can hold a 60-hit combo on the combo key', () => {
  for (const cls of CLASSES) {
    const seq = cls.skills.filter((s) => isComboEligible(s) && s.type.endsWith('_attack')).slice(0, 8);
    const e = newEngine(seq);
    e.start(0);
    for (let i = 0; i < 60; i += 1) hitCentre(e);
    assert.equal(e.getSnapshot().hitCount, 60, cls.id);
    assert.ok(cls.skills.every((s) => s.type === 'combo' || s.cooldown > 0), cls.id);
  }
});
