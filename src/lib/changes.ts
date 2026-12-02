// Einfaches Änderungssignal: Teile der App, die nicht über einen Screen-Fokus neu laden
// (z. B. die Darstellung), erfahren so, dass sich Attacken geändert haben.

type Listener = () => void;
const listeners = new Set<Listener>();

export function onEpisodesChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitEpisodesChanged() {
  for (const l of [...listeners]) {
    try {
      l();
    } catch {
      // Ein fehlerhafter Empfänger darf das Speichern nicht stören
    }
  }
}
