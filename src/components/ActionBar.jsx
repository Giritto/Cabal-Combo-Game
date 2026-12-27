import { useEffect, useRef, useState } from 'react';
import { SkillIcon } from './SkillIcon.jsx';
import { isComboStarter } from '../combo/skillTiming.js';
import { nowSeconds } from '../combo/comboEngine.js';

// Silver scrollwork at each end of the bar: each path is stroked dark, then mid, then bright.
const SCROLLS = [
  'M104 92 C70 92 58 80 62 62 C66 44 90 46 88 62 C87 72 74 72 75 63',
  'M104 78 C96 50 82 34 60 30 C38 27 30 44 42 51 C52 56 59 45 50 41',
  'M104 56 C102 30 94 14 76 8 C62 4 54 15 62 22 C69 27 75 19 70 15',
  'M66 90 C44 94 24 88 20 74 C17 62 32 57 37 66 C40 73 31 77 29 71',
  'M34 90 C20 94 8 92 2 86',
];

function Scrollwork({ side }) {
  return (
    <svg className={`scroll scroll-${side}`} viewBox="0 0 106 98" aria-hidden="true">
      <defs>
        <linearGradient id={`silver-${side}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3e8ec" />
          <stop offset="0.5" stopColor="#8a939b" />
          <stop offset="1" stopColor="#4b535a" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round">
        {SCROLLS.map((d) => <path key={d} d={d} stroke="#050607" strokeWidth="9" />)}
        {SCROLLS.map((d) => <path key={d} d={d} stroke={`url(#silver-${side})`} strokeWidth="5.5" />)}
        {SCROLLS.map((d) => <path key={d} d={d} stroke="#f4f7f9" strokeOpacity="0.55" strokeWidth="1.2" transform="translate(-0.8 -1.2)" />)}
      </g>
    </svg>
  );
}

/** Cooldown shade and countdown over a slot, painted straight from the engine's clock. */
function Cooldown({ engine, skillId }) {
  const ref = useRef(null);
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      const el = ref.current;
      const cd = engine.getSnapshot().cooldowns[skillId];
      const left = cd ? cd.until - nowSeconds() : 0;
      el.hidden = left <= 0;
      if (left > 0) {
        el.style.setProperty('--done', `${(1 - left / (cd.until - cd.start)) * 100}%`);
        el.textContent = left < 10 ? (Math.ceil(left * 10) / 10).toFixed(1) : Math.ceil(left);
      }
      raf = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(raf);
  }, [engine, skillId]);
  return <span ref={ref} className="slot-cd" aria-hidden="true" hidden />;
}

export function ActionBar({ engine, denied, waiting, slots, suggested, held, locked, status, progress, onUse, onPlace, onClear, left, right }) {
  const [hovered, setHovered] = useState(-1);
  const named = slots[hovered >= 0 ? hovered : suggested];

  return (
    <div className={`hotbar ${held ? 'placing' : ''}`}>
      <div className="hotbar-side">{left}</div>
      <Scrollwork side="left" />
      <div className="hotbar-frame">
        <div className="hotbar-info">
          <span className="hotbar-skill">
            {held ? `Place ${held.name}` : named ? `${hovered < 0 ? 'Next: ' : ''}${named.name}` : waiting ? 'All skills on cooldown' : 'Skill bar'}
          </span>
          <span>{status}</span>
        </div>
        <div className="slots">
          {slots.map((skill, i) => (
            <div
              key={i}
              className={`slot ${isComboStarter(skill) ? 'slot-combo' : ''} ${suggested === i ? 'slot-next' : ''}`}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(-1)}
              onDragOver={(e) => { if (!locked) e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                if (!locked) onPlace(i, e.dataTransfer.getData('text/plain'));
              }}
            >
              <button
                type="button"
                className="slot-btn"
                aria-label={held ? `Put ${held.name} in slot ${i + 1}` : `Slot ${i + 1}: ${skill ? skill.name : 'empty'}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  onUse(i, e.timeStamp / 1000);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (!locked) onClear(i);
                }}
                onClick={(e) => {
                  // detail 0 = activated by keyboard or assistive tech, with no pointerdown first
                  if (e.detail === 0) onUse(i, e.timeStamp / 1000);
                }}
              >
                {skill && <SkillIcon skill={skill} size="100%" />}
                {skill && !isComboStarter(skill) && <Cooldown engine={engine} skillId={skill.id} />}
                {denied && skill && (denied.skillId === null ? isComboStarter(skill) : denied.skillId === skill.id) && <i key={denied.id} className="slot-denied" />}
                <span className="slot-key">{i + 1}</span>
              </button>
              {skill && !locked && !held && (
                <button type="button" className="slot-x" aria-label={`Remove ${skill.name} from slot ${i + 1}`} onClick={() => onClear(i)}>×</button>
              )}
            </div>
          ))}
        </div>
        <div className="tier-line"><i style={{ width: `${progress * 100}%` }} /></div>
      </div>
      <Scrollwork side="right" />
      <div className="hotbar-side hotbar-right">{right}</div>
    </div>
  );
}
