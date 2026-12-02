import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { firstRecordedDay, getSetting, listIntakes, setSetting } from '@/db/repo';
import { nextBackupReminder } from '@/domain/backupSchedule';
import {
  EFFECT_DELAY_MS,
  effectReminderDate,
  effectReminderId,
  isEffectReminderId,
  planEffectReminders,
} from '@/domain/effectReminders';

// Lokale Erinnerungen (funktionieren auch in Expo Go, kein Server nötig):
// – täglich zur gewählten Uhrzeit: Tagebuch ausfüllen
// – 2 Stunden nach einer Medikamenteneinnahme: Wirkung bewerten
// – wenn die letzte Datensicherung älter als 30 Tage ist (danach wöchentlich)

export interface ReminderSettings {
  diaryEnabled: boolean;
  diaryHour: number;
  diaryMinute: number;
  effectEnabled: boolean;
  backupEnabled: boolean;
  /** Vorwarnung am Vorabend bei Wetterreiz */
  weatherEnabled: boolean;
  weatherHour: number;
  /** Ab welcher Stufe gewarnt wird */
  weatherThreshold: 'moderate' | 'high';
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  diaryEnabled: false,
  diaryHour: 20,
  diaryMinute: 0,
  effectEnabled: false,
  backupEnabled: false,
  weatherEnabled: false,
  weatherHour: 19,
  weatherThreshold: 'high',
};

const KEY = 'reminders';
const DIARY_ID = 'diary-daily';
const BACKUP_ID = 'backup-due';
const BACKUP_KEY = 'backupStatus';
const CHANNEL = 'reminders';
export const REMINDER_CHANNEL = CHANNEL;

export async function getReminderSettings(): Promise<ReminderSettings> {
  // Ältere Versionen kannten nicht alle Schalter
  return { ...DEFAULT_REMINDERS, ...(await getSetting<Partial<ReminderSettings>>(KEY, {})) };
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
  if ((next.diaryEnabled || next.effectEnabled || next.backupEnabled || next.weatherEnabled) && !(await ensurePermission())) {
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
  await syncEffectReminders(next).catch(() => {});
  await scheduleBackupReminder(next);
  return next;
}

// ---------- Datensicherung ----------

export async function getLastBackupAt(): Promise<string | null> {
  const s = await getSetting<{ lastBackupAt?: string | null }>(BACKUP_KEY, {});
  return s.lastBackupAt ?? null;
}

/** Nach einer Sicherung (oder Wiederherstellung) merken und die Erinnerung neu planen. */
export async function markBackupDone(at = new Date().toISOString()) {
  await setSetting(BACKUP_KEY, { lastBackupAt: at });
  await scheduleBackupReminder().catch(() => {});
}

/** Plant die Erinnerung an die nächste fällige Sicherung (oder entfernt sie). */
export async function scheduleBackupReminder(settings?: ReminderSettings) {
  const s = settings ?? (await getReminderSettings());
  await Notifications.cancelScheduledNotificationAsync(BACKUP_ID).catch(() => {});
  if (!s.backupEnabled) return;
  const [last, first] = await Promise.all([getLastBackupAt(), firstRecordedDay()]);
  const date = nextBackupReminder(last, first);
  if (!date) return;
  await Notifications.scheduleNotificationAsync({
    identifier: BACKUP_ID,
    content: {
      title: 'Datensicherung',
      body: last
        ? 'Deine letzte Sicherung ist über einen Monat alt. Sichere deine Einträge, damit sie bei Verlust des Handys nicht weg sind.'
        : 'Deine Einträge liegen nur auf diesem Handy. Erstelle eine verschlüsselte Sicherung.',
      data: { url: '/backup' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
  });
}

// ---------- Wirkungsabfrage ----------

/**
 * Android 12+: Ohne die Erlaubnis für genaue Wecker verschiebt das System geplante
 * Benachrichtigungen beliebig (im Energiesparmodus um Stunden). Ab Android 14 ist sie
 * bei neu installierten Apps standardmäßig aus. Liefert true, wenn genaue Zeiten möglich sind.
 */
export async function exactAlarmsAllowed(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return true;
  }
}

/** Öffnet die Systemeinstellung „Wecker und Erinnerungen“; liefert, ob danach erlaubt. */
export async function requestExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

async function scheduleEffect(id: string, medName: string, date: Date) {
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: {
      title: 'Wie hat das Medikament gewirkt?',
      body: `${medName}: Bitte bewerte die Wirkung (gut / mäßig / keine).`,
      data: { url: '/' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
  });
}

/** Plant die Wirkungsabfrage 2 Stunden nach der Einnahme (falls aktiviert und noch in der Zukunft). */
export async function scheduleEffectReminder(id: number, medName: string, takenAt: string) {
  try {
    const settings = await getReminderSettings();
    if (!settings.effectEnabled) return;
    const date = effectReminderDate(takenAt, new Date());
    if (!date) return;
    await scheduleEffect(effectReminderId(id), medName, date);
  } catch {
    // Erinnerung ist ein Komfort – Speichern der Einnahme darf daran nicht scheitern.
  }
}

export async function cancelEffectReminder(id: number) {
  await Notifications.cancelScheduledNotificationAsync(effectReminderId(id)).catch(() => {});
}

/**
 * Gleicht die geplanten Wirkungsabfragen mit der Datenbank ab: plant fehlende nach
 * (z. B. nach dem Einschalten oder einer Wiederherstellung) und entfernt die für gelöschte
 * oder schon bewertete Einnahmen (z. B. wenn eine ganze Attacke gelöscht wurde).
 */
export async function syncEffectReminders(settings?: ReminderSettings, now = new Date()) {
  const s = settings ?? (await getReminderSettings());
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  const intakes = s.effectEnabled
    ? await listIntakes(new Date(now.getTime() - EFFECT_DELAY_MS).toISOString(), now.toISOString())
    : [];
  const plan = planEffectReminders(s.effectEnabled, intakes, scheduled.filter(isEffectReminderId), now);
  await Promise.all(plan.cancel.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  for (const r of plan.schedule) await scheduleEffect(r.id, r.medName, r.date).catch(() => {});
}
