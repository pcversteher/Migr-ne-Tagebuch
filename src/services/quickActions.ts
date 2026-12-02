import { Platform } from 'react-native';
import * as QuickActions from 'expo-quick-actions';

// App-Kurzbefehle: langes Drücken auf das App-Symbol (Android und iOS).
// Gerade während einer Attacke soll jeder Tipp gespart werden.

export type QuickActionId = 'attack' | 'medication' | 'diary';

const ios = (symbol: string) => (Platform.OS === 'ios' ? `symbol:${symbol}` : null);

/** Einmal beim Start setzen. Fehler (z. B. in Expo Go ohne das native Modul) werden ignoriert. */
export async function setupQuickActions() {
  try {
    if (!(await QuickActions.isSupported())) return;
    await QuickActions.setItems([
      { id: 'attack', title: 'Kopfschmerz eintragen', icon: ios('plus.circle'), params: { href: '/entry' } },
      { id: 'medication', title: 'Medikament genommen', icon: ios('pills'), params: { href: '/intake' } },
      { id: 'diary', title: 'Tagebuch ausfüllen', icon: ios('book'), params: { href: '/day/today' } },
    ]);
  } catch {
    // Kurzbefehle sind ein Komfort – ohne sie funktioniert die App genauso
  }
}

let initialHandled = false;

/**
 * Reagiert auf angetippte Kurzbefehle (auch den, mit dem die App gestartet wurde – nur einmal,
 * auch wenn das Layout z. B. nach dem Entsperren neu aufgebaut wird).
 */
export function listenQuickActions(handle: (id: QuickActionId, href: string | null) => void): () => void {
  const run = (a: QuickActions.Action | undefined) => {
    if (!a) return;
    const href = typeof a.params?.href === 'string' ? a.params.href : null;
    // Navigation erst nach dem Aufbau des Navigators
    setTimeout(() => handle(a.id as QuickActionId, href));
  };
  try {
    if (!initialHandled) {
      initialHandled = true;
      run(QuickActions.initial);
    }
    const sub = QuickActions.addListener(run);
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
