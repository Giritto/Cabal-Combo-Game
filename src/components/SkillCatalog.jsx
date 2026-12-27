import { useMemo, useState } from 'react';
import { GameWindow } from './GameWindow.jsx';
import { SkillIcon } from './SkillIcon.jsx';
import { RANKS } from '../data/skills.js';
import { isComboEligible, isComboStarter } from '../combo/skillTiming.js';

const ALL = 'All';

export function SkillCatalog({ cls, bar, held, setHeld, locked, onReset }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(ALL);

  const grades = useMemo(() => {
    // Combo Start has no cast time, so it is not combo-eligible, but it still belongs in the
    // list so it can be put back on the bar. It is shown under Regular.
    const skills = cls.skills.filter((s) => isComboEligible(s) || isComboStarter(s));
    return RANKS.map((rank) => ({
      rank,
      skills: skills.filter((s) => (isComboStarter(s) ? 'Regular' : s.rank) === rank),
    })).filter((g) => g.skills.length);
  }, [cls]);
  const tab = grades.some((g) => g.rank === picked) ? picked : ALL;
  const q = query.trim().toLowerCase();
  const shown = grades
    .filter((g) => tab === ALL || g.rank === tab)
    .map((g) => ({ ...g, skills: g.skills.filter((s) => s.name.toLowerCase().includes(q)) }))
    .filter((g) => g.skills.length);
  const inUse = bar.filter((slug) => cls.skills.some((s) => s.slug === slug)).length;

  return (
    <GameWindow title={`${cls.name} Skills`} className="skill-win">
      <div className="tabs" role="group" aria-label="Skill grade">
        {[ALL, ...grades.map((g) => g.rank)].map((name) => (
          <button type="button" key={name} aria-pressed={tab === name} onClick={(e) => { setPicked(name); e.currentTarget.blur(); }}>{name}</button>
        ))}
      </div>

      <div className="skill-tools">
        <p aria-live="polite">
          {locked
            ? 'Finish the combo to change your bar.'
            : held
              ? <>Press <b>1–9</b> or click a slot to place <b>{held.name}</b>. Esc cancels.</>
              : 'Pick a skill, then press 1–9 or click a slot. You can also drag it onto the bar.'}
        </p>
        <input type="search" placeholder="Find a skill" aria-label="Find a skill" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="well">
        {shown.map(({ rank, skills }) => (
          <section className="grade" key={rank} aria-label={`${rank} skills`}>
            <h3>{rank}</h3>
            <div className="skill-list">
              {skills.map((s) => {
                const slot = bar.indexOf(s.slug);
                return (
                  <button
                    type="button"
                    key={s.slug}
                    className={`skill-row ${held?.slug === s.slug ? 'is-held' : ''}`}
                    aria-pressed={held?.slug === s.slug}
                    disabled={locked}
                    draggable={!locked}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', s.slug)}
                    onClick={(e) => {
                      setHeld(held?.slug === s.slug ? null : s);
                      e.currentTarget.blur();
                    }}
                  >
                    <SkillIcon skill={s} size={38} />
                    <span className="skill-text">
                      <span className="skill-name">{s.name}</span>
                      <span className="skill-meta">{isComboStarter(s) ? 'Starts a combo' : `${s.castCombo}s in combo, ${s.cooldown}s cooldown`}</span>
                    </span>
                    {slot >= 0
                      ? <span className="skill-box in-use"><span className="sr">On slot </span>{slot + 1}</span>
                      : <span className="skill-box" aria-hidden="true">+</span>}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        {shown.length === 0 && <p className="none">No {tab === ALL ? '' : `${tab} `}{cls.name} skill matches “{query}”.</p>}
      </div>

      <div className="win-foot">
        <span>Skill slots (in use / total) <b>{inUse} / {bar.length}</b></span>
        <button type="button" className="btn" disabled={locked} onClick={onReset}>Set to default</button>
      </div>
    </GameWindow>
  );
}
