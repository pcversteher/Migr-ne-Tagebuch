import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getSetting, setSetting } from '@/db/repo';

// Lokale Erinnerungen (funktionieren auch in Expo Go, kein Server nötig):
// – täglich zur gewählten Uhrzeit: Tagebuch ausfüllen
// – 2 Stunden nach einer Medikamenteneinnahme: Wirkung bewerten

export interface ReminderSettings {
  diaryEnabled: boolean;
  diaryHour: number;
  diaryMinute: number;
  effectEnabled: boolean;
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  diaryEnabled: false,
  diaryHour: 20,
  diaryMinute: 0,
  effectEnabled: false,
};

const KEY = 'reminders';
const DIARY_ID = 'diary-daily';
const CHANNEL = 'reminders';
const intakeId = (id: number) => `intake-${id}`;

export function getReminderSettings() {
  return getSetting<ReminderSettings>(KEY, DEFAULT_REMINDERS);
}

let configured = false;

/** Einmal beim App-Start: Anzeigeverhalten im Vordergrund und Android-Kanal. */
export async function configureNotifications() {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Erinnerungen',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Fragt die Berechtigung an; liefert true, wenn Benachrichtigungen erlaubt sind. */
export async function ensurePermission(): Promise<boolean> {
  await configureNotifications();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

/** Speichert die Einstellungen und plant die tägliche Erinnerung neu. */
export async function saveReminderSettings(next: ReminderSettings): Promise<ReminderSettings> {
  if ((next.diaryEnabled || next.effectEnabled) && !(await ensurePermission())) {
    throw new Error('Benachrichtigungen sind nicht erlaubt. Bitte in den Systemeinstellungen des Telefons freigeben.');
  }
  await setSetting(KEY, next);
  await Notifications.cancelScheduledNotificationAsync(DIARY_ID).catch(() => {});
  if (next.diaryEnabled) {
    await Notifications.scheduleNotificationAsync({
      identifier: DIARY_ID,
      content: {
        title: 'Migräne-Tagebuch',
        body: 'Wie war dein Tag? Trage Kopfschmerzen, Schlaf und mögliche Auslöser ein.',
        data: { url: '/day/today' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: next.diaryHour,
        minute: next.diaryMinute,
        channelId: CHANNEL,
      },
    });
  }
  if (!next.effectEnabled) await cancelAllIntakeReminders();
  return next;
}

/** Plant die Wirkungsabfrage 2 Stunden nach der Einnahme (falls aktiviert und noch in der Zukunft). */
export async function scheduleEffectReminder(id: number, medName: string, takenAt: string) {
  try {
    const settings = await getReminderSettings();
    if (!settings.effectEnabled) return;
    const date = new Date(new Date(takenAt).getTime() + 2 * 3600_000);
    if (date.getTime() <= Date.now() + 60_000) return;
    await Notifications.scheduleNotificationAsync({
      identifier: intakeId(id),
      content: {
        title: 'Wie hat das Medikament gewirkt?',
        body: `${medName}: Bitte bewerte die Wirkung (gut / mäßig / keine).`,
        data: { url: '/' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  } catch {
    // Erinnerung ist ein Komfort – Speichern der Einnahme darf daran nicht scheitern.
  }
}

export async function cancelEffectReminder(id: number) {
  await Notifications.cancelScheduledNotificationAsync(intakeId(id)).catch(() => {});
}

async function cancelAllIntakeReminders() {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => n.identifier.startsWith('intake-')).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}
