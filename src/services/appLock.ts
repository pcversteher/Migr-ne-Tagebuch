import * as LocalAuthentication from 'expo-local-authentication';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { Platform } from 'react-native';
import { getSetting, setSetting } from '@/db/repo';

// App-Sperre über die Entsperrung des Geräts: Face ID / Touch ID / Fingerabdruck,
// ersatzweise Geräte-PIN bzw. -Code. Die App speichert dafür kein eigenes Geheimnis.

export interface LockSettings {
  enabled: boolean;
  /** Nach wie vielen Sekunden im Hintergrund wieder gesperrt wird (0 = sofort). */
  graceSeconds: number;
}

export const DEFAULT_LOCK: LockSettings = { enabled: false, graceSeconds: 60 };
const KEY = 'appLock';

export function getLockSettings() {
  return getSetting<LockSettings>(KEY, DEFAULT_LOCK);
}

export async function saveLockSettings(s: LockSettings) {
  await setSetting(KEY, s);
}

/**
 * Android zeigt in der Übersicht der letzten Apps ein Bild der App, bevor sie sich verdecken kann.
 * Bei eingeschalteter Sperre wird das (samt Bildschirmfotos) unterbunden. Auf dem iPhone genügt die Abdeckung.
 */
export async function protectScreen(enabled: boolean) {
  if (Platform.OS !== 'android') return;
  try {
    await (enabled ? preventScreenCaptureAsync('appLock') : allowScreenCaptureAsync('appLock'));
  } catch {
    // Zusatzschutz – die Sperre selbst funktioniert auch ohne
  }
}

/** Kann das Gerät überhaupt entsperren (Biometrie oder Geräte-Code eingerichtet)? */
export async function lockAvailable(): Promise<{ ok: boolean; biometric: boolean }> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return {
    ok: level !== LocalAuthentication.SecurityLevel.NONE,
    biometric: level === LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK || level === LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG,
  };
}

export async function authenticate(reason = 'Migräne-Tagebuch entsperren'): Promise<{ ok: boolean; message?: string }> {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel: 'Abbrechen',
    fallbackLabel: 'Code eingeben',
    disableDeviceFallback: false,
  });
  if (r.success) return { ok: true };
  const messages: Partial<Record<string, string>> = {
    not_enrolled: 'Auf dem Gerät ist keine Displaysperre eingerichtet.',
    passcode_not_set: 'Auf dem Gerät ist keine Displaysperre eingerichtet.',
    lockout: 'Zu viele Fehlversuche. Bitte das Gerät einmal mit dem Code entsperren und erneut versuchen.',
    not_available: 'Entsperren ist auf diesem Gerät nicht verfügbar.',
  };
  return { ok: false, message: messages[r.error] };
}

/** Reine Hilfsfunktion: muss nach der Rückkehr aus dem Hintergrund gesperrt werden? */
export function shouldRelock(s: LockSettings, backgroundSince: number | null, now = Date.now()): boolean {
  if (!s.enabled || backgroundSince == null) return false;
  return now - backgroundSince >= s.graceSeconds * 1000;
}
