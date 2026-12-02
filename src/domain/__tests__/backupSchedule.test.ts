import { backupDue, nextBackupReminder } from '../backupSchedule';

const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h);

describe('backupDue', () => {
  it('ist nie fällig, solange nichts erfasst ist', () => {
    expect(backupDue(null, null, d(2026, 5, 1))).toEqual({ due: false, daysSince: null });
  });

  it('erinnert eine Woche nach Beginn, wenn noch nie gesichert wurde', () => {
    expect(backupDue(null, '2026-05-01', d(2026, 5, 7)).due).toBe(false);
    expect(backupDue(null, '2026-05-01', d(2026, 5, 8)).due).toBe(true);
  });

  it('ist 30 Tage nach der letzten Sicherung fällig', () => {
    const last = d(2026, 5, 1).toISOString();
    expect(backupDue(last, '2026-01-01', d(2026, 5, 30))).toEqual({ due: false, daysSince: 29 });
    expect(backupDue(last, '2026-01-01', d(2026, 5, 31))).toEqual({ due: true, daysSince: 30 });
  });
});

describe('nextBackupReminder', () => {
  it('plant 30 Tage nach der letzten Sicherung um 19 Uhr', () => {
    const at = nextBackupReminder(d(2026, 5, 1, 9).toISOString(), '2026-01-01', d(2026, 5, 2));
    expect(at).toEqual(d(2026, 5, 31, 19));
  });

  it('wiederholt sich wöchentlich, solange die Sicherung überfällig ist', () => {
    const at = nextBackupReminder(d(2026, 5, 1, 9).toISOString(), '2026-01-01', d(2026, 6, 2));
    expect(at).toEqual(d(2026, 6, 7, 19));
  });

  it('erinnert ohne bisherige Sicherung eine Woche nach Beginn', () => {
    expect(nextBackupReminder(null, '2026-05-01', d(2026, 5, 3))).toEqual(d(2026, 5, 8, 19));
  });

  it('plant nichts ohne Daten', () => {
    expect(nextBackupReminder(null, null, d(2026, 5, 3))).toBeNull();
  });
});
