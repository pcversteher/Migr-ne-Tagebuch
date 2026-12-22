import { Directory, File, Paths } from 'expo-file-system';

// Berichte, Exporte und Sicherungen liegen nach dem Teilen noch im Zwischenspeicher der App.
// PDF und CSV sind unverschlüsselt und sollen dort nicht dauerhaft bleiben.

const PREFIX = 'migraene-';
/** Hier legen expo-print und expo-document-picker ihre Dateien ab. */
const FOLDERS = ['Print', 'DocumentPicker'];
export const KEEP_MS = 24 * 3600_000;

/**
 * Entfernt geteilte Dateien aus dem Zwischenspeicher. Beim App-Start nur ältere, weil eine
 * andere App (z. B. ein E-Mail-Programm) die zuletzt geteilte Datei noch lesen könnte.
 */
export function clearSharedFiles(olderThanMs = 0, now = Date.now()) {
  const remove = (f: File) => {
    try {
      if (olderThanMs === 0 || now - (f.modificationTime ?? 0) > olderThanMs) f.delete();
    } catch {
      // nächstes Mal erneut versuchen
    }
  };
  try {
    for (const item of Paths.cache.list()) {
      if (item instanceof Directory) {
        if (FOLDERS.includes(item.name)) {
          for (const f of item.list()) if (f instanceof File) remove(f);
        }
      } else if (item.name.startsWith(PREFIX)) remove(item);
    }
  } catch {
    // Zwischenspeicher nicht lesbar – kein Grund, den Start zu stören
  }
}
