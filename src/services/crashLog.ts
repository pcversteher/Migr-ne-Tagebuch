import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';

// Absturzprotokoll: Ein unerwarteter JavaScript-Fehler beendet die Release-App sofort, ohne dass
// man erfährt, warum. Der Fehler wird deshalb synchron in eine lokale Datei geschrieben und beim
// nächsten Start angezeigt (mit der Möglichkeit, ihn zu teilen). Er verlässt das Handy nur, wenn
// die Nutzerin oder der Nutzer ihn selbst teilt. Enthält keine Tagebuchdaten, nur Fehlermeldung und Ort.

const FILE_NAME = 'letzter-absturz.txt';
const MAX_LENGTH = 4000;

const file = () => new File(Paths.document, FILE_NAME);

export function describeError(error: unknown, where: string, now = new Date()): string {
  const e = error instanceof Error ? error : new Error(String(error));
  const version = Constants.expoConfig?.version ?? '?';
  const lines = [
    `Zeit: ${now.toISOString()}`,
    `App: ${version} · ${Platform.OS} ${String(Platform.Version)}`,
    `Ort: ${where}`,
    `${e.name}: ${e.message}`,
    (e.stack ?? '').split('\n').slice(0, 15).join('\n'),
  ];
  return lines.join('\n').slice(0, MAX_LENGTH);
}

export function recordCrash(error: unknown, where: string) {
  try {
    file().writeSync(describeError(error, where));
  } catch {
    // Protokoll darf selbst nie einen Fehler auslösen
  }
}

/** Liest und entfernt das Protokoll des letzten Absturzes (oder null). */
export function takeLastCrash(): string | null {
  try {
    const f = file();
    if (!f.exists) return null;
    const text = f.textSync();
    f.delete();
    return text || null;
  } catch {
    return null;
  }
}

let installed = false;

/** Fängt schwere JS-Fehler ab, schreibt sie ins Protokoll und reicht sie dann weiter. */
export function installCrashHandler() {
  if (installed) return;
  installed = true;
  const eu = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!eu?.setGlobalHandler) return;
  const previous = eu.getGlobalHandler?.();
  eu.setGlobalHandler((error, isFatal) => {
    if (isFatal) recordCrash(error, 'Globaler Fehler (App beendet)');
    previous?.(error, isFatal);
  });
}

interface ErrorUtilsLike {
  setGlobalHandler: (h: (error: unknown, isFatal?: boolean) => void) => void;
  getGlobalHandler?: () => (error: unknown, isFatal?: boolean) => void;
}
