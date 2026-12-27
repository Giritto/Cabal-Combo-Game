// React bridge only. All timing decisions live in comboEngine.js.
import { useState, useSyncExternalStore } from 'react';
import { ComboEngine } from './comboEngine.js';

export function useComboEngine() {
  const [engine] = useState(() => new ComboEngine({ sequence: [] }));
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  return { engine, snapshot };
}
