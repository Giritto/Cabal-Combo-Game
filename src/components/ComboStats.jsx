import { GameWindow } from './GameWindow.jsx';

const REASON = {
  early: 'too early',
  late: 'too late',
  timeout: 'no press',
  cooldown: 'all on cooldown',
};

const offset = (ms) => (ms === 0 ? 'on centre' : `${ms > 0 ? '+' : '−'}${Math.abs(ms)} ms`);

export function ComboStats({ snapshot, onResetStats }) {
  const s = snapshot.stats;
  return (
    <aside className="stats">
      <GameWindow title="Session" className="session-win">
      <dl className="totals well">
        <div><dt>Best combo</dt><dd>{s.highestCombo}</dd></div>
        <div><dt>Total hits</dt><dd>{s.total}</dd></div>
        <div className="g-EXCELLENT"><dt>Excellent</dt><dd>{s.EXCELLENT}</dd></div>
        <div className="g-GOOD"><dt>Good</dt><dd>{s.GOOD}</dd></div>
        <div className="g-BAD"><dt>Bad</dt><dd>{s.BAD}</dd></div>
        <div className="g-MISS"><dt>Miss</dt><dd>{s.MISS}</dd></div>
      </dl>
        <div className="win-foot">
          <button type="button" className="btn" onClick={onResetStats}>Clear</button>
        </div>
      </GameWindow>
      <GameWindow title="Combo Log" className="log-win">
      <ol className="history well">
        {snapshot.history.length === 0 && <li className="empty">Your hits will be listed here.</li>}
        {snapshot.history.map((h, i) => (
          <li key={snapshot.history.length - i} className={`g-${h.grade}`}>
            <span className="h-num">{h.miss ? '×' : h.hitNumber}</span>
            <span className="h-main">{h.miss ? 'MISS' : h.skillName}</span>
            <span className="h-off">{h.miss ? REASON[h.reason] : offset(h.offsetMs)}</span>
          </li>
        ))}
      </ol>
      </GameWindow>
    </aside>
  );
}
