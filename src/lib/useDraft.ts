import { useState } from 'react';

/**
 * Formularentwurf zu gespeicherten Daten: Neu geladene Daten werden übernommen,
 * solange nichts bearbeitet wurde – ungespeicherte Eingaben bleiben immer erhalten.
 */
export function useDraft<T>(initial: T, stored: T | null) {
  const [draft, setDraft] = useState<T>(initial);
  const [dirty, setDirty] = useState(false);
  const [seen, setSeen] = useState<T | null>(null);
  // Direkt beim Rendern statt in einem Effekt
  if (stored && stored !== seen) {
    setSeen(stored);
    if (!dirty) setDraft(stored);
  }
  const edit = (patch: Partial<T>) => {
    setDirty(true);
    setDraft((d) => ({ ...d, ...patch }));
  };
  return { draft, dirty, edit, setDirty };
}
