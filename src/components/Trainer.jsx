import { useEffect, useMemo, useState } from 'react';
import { CLASSES } from '../data/skills.js';
import { useComboEngine } from '../combo/useComboEngine.js';
import { nowSeconds } from '../combo/comboEngine.js';
import { isComboEligible, isComboStarter, TIMING_SOURCE } from '../combo/skillTiming.js';
import { TIER_NAMES } from '../combo/comboConfig.js';
import { ClassIcon } from './SkillIcon.jsx';
import { Arena } from './Arena.jsx';
import { ComboGauge } from './ComboGauge.jsx';
import { ActionBar } from './ActionBar.jsx';
import { SkillCatalog } from './SkillCatalog.jsx';
import { useSkillSounds } from '../audio/useSkillSounds.js';
import { GameWindow } from './GameWindow.jsx';
import { ComboStats } from './ComboStats.jsx';

const BAR_SIZE = 9;
const SAVE_KEY = 'cabal-combo-trainer:v2';

function defaultBar(cls) {
  const starter = cls.skills.find(isComboStarter);
  const attacks = cls.skills.filter((s) => isComboEligible(s) && s.type.endsWith('_attack')).slice(0, BAR_SIZE - 1);
  return [starter.slug, ...attacks.map((s) => s.slug)];
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY)) || {};
  } catch {
    return {};
  }
}

const isTyping = (el) => el instanceof HTMLElement && el.matches('input, select, textarea');

export function Trainer() {
  const { engine, snapshot } = useComboEngine();
  const [saved, setSaved] = useState(load);
  const [held, setHeld] = useState(null);
  const [source, setSource] = useState(TIMING_SOURCE.CAST_COMBO);
  const [fixedSeconds, setFixedSeconds] = useState(1);

  const cls = CLASSES.find((c) => c.id === saved.classId) || CLASSES.find((c) => c.id === 'blader');
  const opponentId = CLASSES.some((c) => c.id === saved.opponentId) ? saved.opponentId : 'warrior';
  const bar = useMemo(() => saved.bars?.[cls.id] || defaultBar(cls), [saved.bars, cls]);
  const slots = useMemo(() => bar.map((slug) => cls.skills.find((s) => s.slug === slug) || null), [bar, cls]);
  // Slot numbers of the attacks, in bar order: Space uses the first of these that is ready.
  const attackSlots = useMemo(() => slots.flatMap((s, i) => (isComboEligible(s) ? [i] : [])), [slots]);

  const volume = typeof saved.volume === 'number' ? saved.volume : 0.7;
  const starter = useMemo(() => cls.skills.find(isComboStarter), [cls]);
  const missingSounds = useSkillSounds(engine, slots, starter, volume);

  const running = !['IDLE', 'ENDED'].includes(snapshot.status);

  useEffect(() => {
    engine.setSequence(attackSlots.map((i) => slots[i]));
  }, [engine, attackSlots, slots]);
  useEffect(() => {
    engine.setTimingOptions({ source, fixedSeconds });
  }, [engine, source, fixedSeconds]);
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } catch {
      /* storage unavailable: the bar still works for this visit */
    }
  }, [saved]);

  const setBar = (next) => setSaved((s) => ({ ...s, bars: { ...s.bars, [cls.id]: next } }));
  const place = (slot, slug) => {
    if (cls.skills.some((s) => s.slug === slug)) setBar(bar.map((b, i) => (i === slot ? slug : b)));
    setHeld(null);
  };

  // The one path for keys 1-9 and slot clicks. `time` is when the event happened.
  const use = (slot, time) => {
    if (held && !running) {
      place(slot, held.slug);
      return;
    }
    const skill = slots[slot];
    if (isComboStarter(skill)) engine.comboKey(time);
    else engine.useSkill(time, skill);
  };

  useEffect(() => {
    const onDown = (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (e.code === 'Space') e.preventDefault(); // no page scroll, no button activation
      if (e.repeat) return;
      if (e.code === 'Space') engine.comboKey(e.timeStamp / 1000);
      else if (digit) use(Number(digit[1]) - 1, e.timeStamp / 1000);
      else if (e.code === 'Escape') {
        if (held) setHeld(null);
        else engine.stop();
      }
    };
    const onUp = (e) => {
      if (e.code === 'Space' && !isTyping(e.target)) e.preventDefault();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  });

  const last = snapshot.lastResult;
  const nextTier = snapshot.tiers[snapshot.tierIndex + 1];
  const tierStart = snapshot.tiers[snapshot.tierIndex].startHit;
  const toNext = nextTier ? nextTier.startHit - snapshot.hitCount : 0;
  const noAttacks = attackSlots.length === 0;

  return (
    <div className="app">
      <header>
        <h1>Combo Trainer</h1>
        <div className="classes" role="group" aria-label="Your class">
          {CLASSES.map((c) => (
            <button
              type="button"
              key={c.id}
              aria-pressed={c.id === cls.id}
              disabled={running}
              onClick={(e) => {
                setSaved((s) => ({ ...s, classId: c.id }));
                setHeld(null);
                engine.clearCooldowns();
                e.currentTarget.blur();
              }}
            >
              <ClassIcon cls={c} size={30} />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </header>

      <main>
        <section className="stage">
          <Arena engine={engine} classId={cls.id} opponentId={opponentId}>
            <div className={`combo-count tier-${snapshot.tierIndex}`}>
              <b>{snapshot.hitCount}</b>
              <span>{snapshot.tierLabel}</span>
            </div>
            <div className="grade-pop" aria-live="polite">
              {last && <span key={`${snapshot.history.length}-${last.time}`} className={`g-${last.grade}`}>{last.grade}</span>}
            </div>
            <label className="opponent">
              Opponent
              <select value={opponentId} onChange={(e) => { setSaved((s) => ({ ...s, opponentId: e.target.value })); e.currentTarget.blur(); }}>
                {CLASSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </Arena>

          <ComboGauge engine={engine} snapshot={snapshot} />

          <ActionBar
            slots={slots}
            engine={engine}
            denied={snapshot.denied}
            suggested={running && snapshot.gauge.nextIndex >= 0 ? attackSlots[snapshot.gauge.nextIndex] : -1}
            waiting={running && snapshot.gauge.nextIndex < 0}
            held={held}
            locked={running}
            status={nextTier ? `${toNext} ${toNext === 1 ? 'hit' : 'hits'} to ${TIER_NAMES[snapshot.tierIndex + 1]}` : 'Hardest timing'}
            progress={nextTier ? (snapshot.hitCount - tierStart) / (nextTier.startHit - tierStart) : 1}
            onUse={use}
            onPlace={place}
            onClear={(i) => setBar(bar.map((b, k) => (k === i ? null : b)))}
            left={<button type="button" className="btn btn-main" disabled={noAttacks || running} onClick={(e) => { engine.start(nowSeconds()); e.currentTarget.blur(); }}>Start Combo</button>}
            right={
              <>
                <button type="button" className="btn" disabled={noAttacks} onClick={(e) => { engine.restart(nowSeconds()); e.currentTarget.blur(); }}>Restart</button>
                <button type="button" className="btn" disabled={!running} onClick={(e) => { engine.stop(); e.currentTarget.blur(); }}>Stop</button>
              </>
            }
          />
          <p className="controls-hint">
            {noAttacks
              ? 'Put at least one attack on your bar to start a combo.'
              : <>Start with the combo skill or <kbd>Space</kbd>, then time each skill with <kbd>1</kbd>–<kbd>9</kbd>. <kbd>Space</kbd> uses the first ready skill on your bar.</>}
          </p>
        </section>

        <ComboStats snapshot={snapshot} onResetStats={() => engine.resetStats()} />
      </main>

      <SkillCatalog cls={cls} bar={bar} held={held} setHeld={setHeld} locked={running} onReset={() => { setBar(defaultBar(cls)); setHeld(null); }} />

      <GameWindow title="Option" className="option-win">
        <h3>Gauge pacing</h3>
        <div className="well">
          <label>
            <span>Pace gauges by</span>
            <select value={source} disabled={running} onChange={(e) => setSource(e.target.value)}>
              <option value={TIMING_SOURCE.CAST_COMBO}>Combo cast time</option>
              <option value={TIMING_SOURCE.CAST}>Normal cast time</option>
              <option value={TIMING_SOURCE.FIXED}>Fixed time between presses</option>
            </select>
          </label>
          {source === TIMING_SOURCE.FIXED && (
            <label>
              <span>Time between presses: {fixedSeconds.toFixed(2)}s</span>
              <input type="range" min="0.5" max="3" step="0.05" value={fixedSeconds} disabled={running} onChange={(e) => setFixedSeconds(Number(e.target.value))} />
            </label>
          )}
          <p>
            Each skill lasts exactly its listed combo cast time, and the EXCELLENT mark is where it ends.
            Nipperlug doesn't list Cabal's internal hit frames, so the real game may differ slightly.
          </p>
        </div>
        <h3>Sound</h3>
        <div className="well">
          <label>
            <span>Skill sounds: {Math.round(volume * 100)}%</span>
            <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setSaved((s) => ({ ...s, volume: Number(e.target.value) }))} />
          </label>
          <p>
            {missingSounds.length === 0
              ? 'Every skill on your bar has a sound.'
              : `No sound file in SkillSounds for: ${missingSounds.join(', ')}`}
          </p>
        </div>
      </GameWindow>
    </div>
  );
}
