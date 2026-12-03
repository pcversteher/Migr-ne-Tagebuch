import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Lädt Daten jedes Mal, wenn der Screen in den Vordergrund kommt,
 * und bietet reload() nach Änderungen. `deps` (einfache Werte wie IDs oder Datum)
 * lösen bei einer Änderung ein erneutes Laden aus.
 */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  // Vor dem Laden unten ausgeführt (Effekte laufen in Reihenfolge), daher immer der aktuelle Loader
  useEffect(() => {
    loaderRef.current = loader;
  });
  const depsKey = JSON.stringify(deps);

  const reload = useCallback(async () => {
    try {
      const v = await loaderRef.current();
      setData(v);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    // depsKey steht für den Inhalt von deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, error, reload };
}
