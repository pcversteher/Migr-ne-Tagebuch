import { addDays, differenceInCalendarDays } from 'date-fns';
import { parseDayKey } from '@/lib/dates';

// Wann an eine Datensicherung erinnert wird. Alle Daten liegen nur auf dem Gerät –
// ohne Sicherung wäre ein verlorenes oder defektes Handy ein Totalverlust.

/** Nach so vielen Tagen gilt die letzte Sicherung als veraltet. */
export const BACKUP_INTERVAL_DAYS = 30;
/** Ohne bisherige Sicherung: erster Hinweis nach so vielen Tagen Nutzung. */
export const FIRST_BACKUP_AFTER_DAYS = 7;
/** Überfällige Sicherung: Benachrichtigung wiederholt sich in diesem Abstand. */
export const REPEAT_DAYS = 7;
export const REMINDER_HOUR = 19;

export interface BackupDue {
  due: boolean;
  /** Tage seit der letzten Sicherung; null = noch nie gesichert */
  daysSince: number | null;
}

/**
 * @param lastBackupAt Zeitpunkt der letzten Sicherung (ISO) oder null
 * @param firstRecordedDay erster Tag mit Daten ("yyyy-MM-dd") oder null, wenn noch nichts erfasst ist
 */
export function backupDue(lastBackupAt: string | null, firstRecordedDay: string | null, now = new Date()): BackupDue {
  if (!firstRecordedDay) return { due: false, daysSince: null };
  if (lastBackupAt) {
    const daysSince = differenceInCalendarDays(now, new Date(lastBackupAt));
    return { due: daysSince >= BACKUP_INTERVAL_DAYS, daysSince };
  }
  return { due: differenceInCalendarDays(now, parseDayKey(firstRecordedDay)) >= FIRST_BACKUP_AFTER_DAYS, daysSince: null };
}

/** Nächster Zeitpunkt für die Erinnerung (immer in der Zukunft) oder null, wenn es nichts zu sichern gibt. */
export function nextBackupReminder(
  lastBackupAt: string | null,
  firstRecordedDay: string | null,
  now = new Date(),
): Date | null {
  if (!firstRecordedDay) return null;
  const base = lastBackupAt ? new Date(lastBackupAt) : parseDayKey(firstRecordedDay);
  let at = addDays(base, lastBackupAt ? BACKUP_INTERVAL_DAYS : FIRST_BACKUP_AFTER_DAYS);
  at.setHours(REMINDER_HOUR, 0, 0, 0);
  while (at <= now) at = addDays(at, REPEAT_DAYS);
  return at;
}
