// Framework-independent combo state machine.
// Times are seconds on the performance.now() monotonic clock (divided by 1000).
// Every public method takes an explicit `now`, so the same logic is used by
// keyboard, mouse, the rAF loop, and the automated tests.
import { tierForHits, timingWindows, gradeAt } from './comboTiming.js';
import { initialGaugeStart, nextGaugeStart, isComboEligible, TIMING_SOURCE } from './skillTiming.js';
import { TIMING_TIERS, TIER_NAMES, TIMING_EPSILON } from './comboConfig.js';

export const STATES = Object.freeze({
  IDLE: 'IDLE',
  START_DELAY: 'START_DELAY',
  WAITING_FOR_GAUGE: 'WAITING_FOR_GAUGE',
  GAUGE_ACTIVE: 'GAUGE_ACTIVE',
  SUCCESS: 'SUCCESS',
  ENDED: 'ENDED',
});

export const nowSeconds = () => performance.now() / 1000;

const HISTORY_LIMIT = 60;
// A combo-key press this soon after a timed-out gauge was meant for that gauge,
// so it must not start a new combo by accident.
const LATE_PRESS_GUARD = 0.4;

function emptyStats() {
  return { total: 0, EXCELLENT: 0, GOOD: 0, BAD: 0, MISS: 0, highestCombo: 0 };
}

/** Label in hit numbers: threshold 10 means the 11th hit is the first one in that tier. */
export function tierLabel(tierIndex, tiers = TIMING_TIERS) {
  const from = tiers[tierIndex].startHit + 1;
  const next = tiers[tierIndex + 1];
  const name = TIER_NAMES[tierIndex] ?? `Tier ${tierIndex + 1}`;
  return next ? `${name} ${from}–${next.startHit}` : `${name} ${from}+`;
}

export class ComboEngine {
  constructor({ tiers = TIMING_TIERS, sequence = [], timingSource = TIMING_SOURCE.CAST_COMBO, fixedSeconds = 1.0 } = {}) {
    this.tiers = tiers;
    this.sequence = sequence;
    this.timing = { source: timingSource, fixedSeconds };
    this.listeners = new Set();
    this.stats = emptyStats();
    this.cast = null; // latest skill use; the arena reads this, grading never does
    this.castId = 0;
    this.cooldowns = {}; // skill id -> { start, until }, kept between combos
    this.denied = null; // latest press refused because of a cooldown (for display)
    this.endedAt = -Infinity;
    this._resetCombo(STATES.IDLE);
    this._snapshot = null;
    this._emit();
  }

  // ---------- subscription ----------
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this._snapshot;

  _emit() {
    this._snapshot = this._buildSnapshot();
    this.listeners.forEach((l) => l());
  }

  // ---------- configuration (only while no combo is running) ----------
  isRunning() {
    return [STATES.START_DELAY, STATES.WAITING_FOR_GAUGE, STATES.GAUGE_ACTIVE, STATES.SUCCESS].includes(this.status);
  }

  setSequence(skills) {
    if (this.isRunning()) return false;
    this.sequence = skills.slice();
    this._resetCombo(STATES.IDLE);
    this._emit();
    return true;
  }

  setTimingOptions({ source, fixedSeconds }) {
    if (this.isRunning()) return false;
    if (source !== undefined) this.timing.source = source;
    if (fixedSeconds !== undefined) this.timing.fixedSeconds = fixedSeconds;
    this._emit();
    return true;
  }

  resetStats() {
    this.stats = emptyStats();
    this._emit();
  }

  // ---------- combo lifecycle ----------
  start(now) {
    if (this.isRunning() || this.sequence.length === 0) return false;
    this._resetCombo(STATES.START_DELAY);
    const gaugeStart = initialGaugeStart(now);
    this.gauge = this._makeGauge(gaugeStart, 0, 0);
    this.advance(now); // no-op before the delay elapses
    this._emit();
    return true;
  }

  stop() {
    if (!this.isRunning()) return false;
    this._closeGauge();
    this.status = STATES.ENDED;
    this.endReason = 'stopped';
    this._emit();
    return true;
  }

  restart(now) {
    this.stop();
    return this.start(now);
  }

  /** Back to IDLE; keeps session stats. */
  reset() {
    if (this.isRunning()) this.stop();
    this._resetCombo(STATES.IDLE);
    this._emit();
  }

  // ---------- time-driven transitions ----------
  /** Called from the rAF loop. Applies start/deadline transitions for time `now`. */
  tick(now) {
    const before = this._stateKey();
    this.advance(now);
    if (this._stateKey() !== before) this._emit();
  }

  /** Applies all time-based transitions up to `now`, without emitting. */
  advance(now) {
    if (!this.gauge) return;
    if (this.status === STATES.START_DELAY || this.status === STATES.WAITING_FOR_GAUGE) {
      if (now >= this.gauge.windows.gaugeStart) {
        this.status = STATES.GAUGE_ACTIVE;
        this.gauge.inputEnabled = true;
      }
    }
    // No press does not fail at the BAD deadline: the bar keeps running to its end,
    // so a late press can still be made (and graded MISS). Only reaching the end of
    // the bar with no press registers the MISS.
    if (this.status === STATES.GAUGE_ACTIVE && this.gauge.inputEnabled && now > this.gauge.windows.gaugeEnd) {
      const { gaugeEnd } = this.gauge.windows;
      this._fail(this._pick(gaugeEnd) < 0 ? 'cooldown' : 'timeout', gaugeEnd);
    }
  }

  // ---------- skill use ----------
  /** A cooldown runs from the moment the skill is used. */
  isReady(skill, time) {
    const cd = this.cooldowns[skill.id];
    return !cd || time >= cd.until - TIMING_EPSILON;
  }

  /** Leftmost skill on the bar that is ready at `time`; -1 if none. */
  _pick(time) {
    return this.sequence.findIndex((skill) => this.isReady(skill, time));
  }

  clearCooldowns() {
    this.cooldowns = {};
    this._emit();
  }

  /** A press that cannot use a skill does nothing: it is not an input and does not end the combo. */
  _deny(skill) {
    this.denied = { id: (this.denied?.id ?? 0) + 1, skillId: skill ? skill.id : null };
    this._emit();
    return null;
  }

  /** Combo Start / Space: starts a combo, or presses the current gauge while one is running. */
  comboKey(now) {
    if (this.isRunning()) return this.input(now);
    if ((this.endReason === 'timeout' || this.endReason === 'cooldown') && now - this.endedAt < LATE_PRESS_GUARD) return null;
    this.start(now);
    return null;
  }

  /**
   * A skill key. During a combo it is the gauge input and that skill becomes the next attack.
   * Outside a combo the skill is simply used once, with its normal cast time.
   */
  useSkill(now, skill) {
    if (!isComboEligible(skill)) return null;
    if (this.isRunning()) return this.input(now, skill);
    if (this.cast && now < this.cast.startTime + this.cast.duration) return null; // still casting
    if (!this.isReady(skill, now)) return this._deny(skill);
    this._cast(skill, now, skill.cast > 0 ? skill.cast : skill.castCombo, 'single');
    this._emit();
    return null;
  }

  _cast(skill, startTime, duration, mode) {
    this.castId += 1;
    this.cast = { id: this.castId, skill, startTime, duration, mode };
    if (skill.cooldown > 0) {
      this.cooldowns = { ...this.cooldowns, [skill.id]: { start: startTime, until: startTime + skill.cooldown } };
    }
  }

  // ---------- input ----------
  /**
   * Single entry point for keyboard and mouse. `now` is captured at the moment of
   * the event. `skill` is the skill pressed; without one, the first ready skill on the bar is used.
   * Returns { grade, offsetMs } for a processed input, or null if ignored.
   */
  input(now, skill = null) {
    if (this.status === STATES.IDLE || this.status === STATES.ENDED || !this.gauge) return null;
    this.advance(now);
    if (this.status === STATES.ENDED) {
      // The deadline passed before this press: a late MISS (already recorded once).
      this._emit();
      return { grade: 'MISS', offsetMs: this.lastResult.offsetMs, reason: 'timeout' };
    }

    const used = skill || this.sequence[this._pick(now)];
    if (!used || !this.isReady(used, now)) return this._deny(skill);

    if (this.status === STATES.START_DELAY || this.status === STATES.WAITING_FOR_GAUGE) {
      // Input before the gauge (and its BAD window) has opened is a MISS.
      const result = this._fail('early', now);
      this._emit();
      return result;
    }

    if (this.status === STATES.GAUGE_ACTIVE) {
      if (this.gauge.inputConsumed) return null; // one input per gauge
      this.gauge.inputConsumed = true;
      this.gauge.inputEnabled = false;
      const w = this.gauge.windows;
      const grade = gradeAt(now, w);
      let result;
      if (grade === 'MISS') {
        const reason = now < w.badFrom - TIMING_EPSILON ? 'early' : 'late';
        result = this._fail(reason, now);
      } else {
        result = this._success(grade, now, used);
      }
      this._emit();
      return result;
    }
    return null;
  }

  // ---------- internal transitions ----------
  _success(grade, now, used) {
    this.status = STATES.SUCCESS;
    const w = this.gauge.windows;
    const offsetMs = Math.round((now - w.excellentCenter) * 1000);
    this.hitCount += 1;
    this.stats.total += 1;
    this.stats[grade] += 1;
    this.stats.highestCombo = Math.max(this.stats.highestCombo, this.hitCount);
    const entry = {
      grade,
      offsetMs,
      hitNumber: this.hitCount,
      skillName: used.name,
      time: now,
      miss: false,
    };
    this._pushHistory(entry);
    this.lastResult = entry;
    this._closeGauge();

    // Tier is picked from the NEW successful count, for the next gauge.
    this.tierIndex = tierForHits(this.hitCount, this.tiers);

    // The pressed skill is the attack this input initiates: its timing sets the next gauge.
    const schedule = nextGaugeStart(now, used, this.timing);
    this._cast(used, now, schedule.duration, 'combo');
    this.gauge = this._makeGauge(schedule.gaugeStart, this.tierIndex, this.gaugeNumber + 1, schedule);
    this.status = STATES.WAITING_FOR_GAUGE;
    this.advance(now);
    return { grade, offsetMs };
  }

  _fail(reason, time) {
    const entry = {
      grade: 'MISS',
      offsetMs: this.gauge ? Math.round((time - this.gauge.windows.excellentCenter) * 1000) : 0,
      hitNumber: null,
      reason,
      time,
      skillName: this.gauge && this.gauge.skill ? this.gauge.skill.name : '—',
      miss: true,
    };
    this.stats.MISS += 1;
    this._pushHistory(entry);
    this.lastResult = entry;
    this._closeGauge();
    this.status = STATES.ENDED;
    this.endReason = reason;
    this.endedAt = time;
    return { grade: 'MISS', offsetMs: entry.offsetMs, reason };
  }

  _closeGauge() {
    if (this.gauge) {
      this.gauge.inputEnabled = false;
      this.gauge.closed = true;
    }
  }

  _makeGauge(gaugeStart, tierIndex, index, schedule = null) {
    const windows = timingWindows(gaugeStart, tierIndex, this.tiers);
    const nextIndex = this._pick(windows.excellentCenter); // what the combo key will use on the mark
    this.gaugeNumber = index;
    return {
      index,
      windows,
      nextIndex,
      skill: this.sequence[nextIndex] || null,
      inputEnabled: false,
      inputConsumed: false,
      closed: false,
      schedule,
    };
  }

  _resetCombo(status) {
    this.status = status;
    this.hitCount = 0;
    this.tierIndex = 0;
    this.gaugeNumber = -1;
    this.gauge = null;
    this.history = [];
    this.lastResult = null;
    this.endReason = null;
  }

  _pushHistory(entry) {
    this.history = [entry, ...this.history].slice(0, HISTORY_LIMIT);
  }

  _stateKey() {
    return `${this.status}|${this.gauge ? this.gauge.index + ':' + this.gauge.inputEnabled : '-'}`;
  }

  _buildSnapshot() {
    const g = this.gauge;
    return {
      status: this.status,
      hitCount: this.hitCount,
      tierIndex: this.tierIndex,
      tierLabel: tierLabel(this.tierIndex, this.tiers),
      tiers: this.tiers,
      gauge: g
        ? {
            index: g.index,
            nextIndex: g.nextIndex,
            windows: g.windows,
            inputEnabled: g.inputEnabled,
            inputConsumed: g.inputConsumed,
            closed: g.closed,
            skill: g.skill,
            schedule: g.schedule,
          }
        : null,
      currentSkill: g && g.skill ? g.skill : null,
      cast: this.cast,
      cooldowns: this.cooldowns,
      denied: this.denied,
      sequence: this.sequence,
      timing: { ...this.timing },
      lastResult: this.lastResult,
      history: this.history,
      stats: { ...this.stats },
      endReason: this.endReason,
    };
  }
}
