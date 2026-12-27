import { useEffect, useRef, useState } from 'react';
import { connectSounds, SkillSounds, soundFile } from './skillSounds.js';

/** Wires sounds to the engine, preloads the bar, and reports which bar skills have no file. */
export function useSkillSounds(engine, slots, starter, volume) {
  const [sounds] = useState(() => new SkillSounds());
  const [missing, setMissing] = useState([]);
  const starterRef = useRef(starter);

  useEffect(() => {
    starterRef.current = starter;
  }, [starter]);

  useEffect(() => {
    const disconnect = connectSounds(engine, sounds, () => starterRef.current);
    return () => {
      disconnect();
    };
  }, [engine, sounds]);

  useEffect(() => {
    sounds.setVolume(volume);
  }, [sounds, volume]);

  useEffect(() => {
    let stale = false;
    const skills = [...new Set([starter, ...slots.filter(Boolean)])];
    Promise.all(skills.map((s) => sounds.load(s))).then((found) => {
      if (!stale) setMissing(skills.filter((_, i) => !found[i]).map(soundFile));
    });
    return () => {
      stale = true;
    };
  }, [sounds, slots, starter]);

  return missing;
}
