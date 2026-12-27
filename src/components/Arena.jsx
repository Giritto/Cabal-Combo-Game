import { useEffect, useRef } from 'react';
import { nowSeconds } from '../combo/comboEngine.js';
import { ARENA_HEIGHT, createScene } from '../arena/scene.js';

export function Arena({ engine, classId, opponentId, children }) {
  const canvasRef = useRef(null);
  const who = useRef({ classId, opponentId });
  useEffect(() => {
    who.current = { classId, opponentId };
  }, [classId, opponentId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const draw = createScene();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Whole-number pixel scale keeps every art pixel the same size.
    const fit = () => {
      const width = canvas.parentElement.clientWidth;
      const scale = width >= 720 ? 3 : 2;
      canvas.width = Math.ceil(width / scale);
      canvas.height = ARENA_HEIGHT;
      canvas.style.width = `${canvas.width * scale}px`;
      canvas.style.height = `${ARENA_HEIGHT * scale}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas.parentElement);
    let raf = 0;
    const loop = () => {
      // Width is 0 until the page has been laid out; there is nothing to draw on yet.
      if (canvas.width > 0) draw(ctx, canvas.width, nowSeconds(), { ...who.current, snapshot: engine.getSnapshot(), still });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [engine]);

  return (
    <div className="arena">
      <canvas ref={canvasRef} role="img" aria-label="Arena with your fighter facing a sparring partner" />
      {children}
    </div>
  );
}
