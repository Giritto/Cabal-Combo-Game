import { useEffect, useRef } from 'react';
import { GAUGE_DURATION } from '../combo/comboConfig.js';
import { gaugeProgress, timingWindows } from '../combo/comboTiming.js';
import { nowSeconds } from '../combo/comboEngine.js';

const pct = (seconds) => Math.min(100, Math.max(0, (seconds / GAUGE_DURATION) * 100));

export function ComboGauge({ engine, snapshot }) {
  const indicatorRef = useRef(null);
  const fillRef = useRef(null);
  const labelRef = useRef(null);

  // Render loop. It also ticks the engine so gauges open and time out on the real clock.
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const now = nowSeconds();
      engine.tick(now);
      const { gauge, status, endReason, lastResult } = engine.getSnapshot();
      let label = 'Press your combo key to start';
      if (gauge) {
        const w = gauge.windows;
        // Freeze where the combo ended rather than letting the bar run on.
        if (status !== 'ENDED') {
          const progress = gaugeProgress(now, w.gaugeStart);
          indicatorRef.current.style.left = `${progress * 100}%`;
          fillRef.current.style.transform = `scaleX(${progress})`;
} else if (endReason !== 'stopped' && lastResult && typeof lastResult.time === 'number') {
    // Snap to the exact end point: the deadline for a timeout, the press point for a
    // press. Freezing at the last rendered frame would leave the bar up to one frame
    // (16.7 ms) behind, which is half the BAD window at the hardest tier.
    const progress = gaugeProgress(lastResult.time, w.gaugeStart);
    indicatorRef.current.style.left = `${progress * 100}%`;
    fillRef.current.style.transform = `scaleX(${progress})`;
}
        if (status === 'ENDED') label = endReason === 'stopped' ? 'Combo stopped' : 'Combo over';
        else if (status !== 'GAUGE_ACTIVE') label = 'Wait for the gauge';
        else label = now < w.badFrom ? 'Ready' : 'Press!';
      } else {
        indicatorRef.current.style.left = '0%';
        fillRef.current.style.transform = 'scaleX(0)';
      }
      if (labelRef.current.textContent !== label) labelRef.current.textContent = label;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  // Bands relative to gauge start, for the tier the gauge was built with.
  const w = timingWindows(0, snapshot.gauge ? snapshot.gauge.windows.tierIndex : 0);
  const band = (from, to) => ({ left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` });

  return (
    <div className="gauge-wrap" data-state={snapshot.status}>
      <div className="gauge-head">
        <span ref={labelRef} className="gauge-label">Press your combo key to start</span>
        <span className="legend">
          <i className="k-bad" />BAD <i className="k-good" />GOOD <i className="k-exc" />EXCELLENT
        </span>
      </div>
      <div className="gauge">
        <div ref={fillRef} className="gauge-fill" />
        <div className="band band-bad" style={band(w.badFrom, w.badTo)} />
        <div className="band band-good" style={band(w.goodFrom, w.goodTo)} />
        <div className="band band-exc" style={band(w.excellentFrom, w.excellentTo)} />
        <div ref={indicatorRef} className="indicator" />
      </div>
    </div>
  );
}
