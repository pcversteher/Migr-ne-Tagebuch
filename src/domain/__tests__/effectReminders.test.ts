import { effectReminderDate, nextEffectDue, planEffectReminders, type PendingIntake } from '../effectReminders';

const now = new Date('2026-12-02T10:00:00Z');
const intake = (id: number, minutesAgo: number, effect: string | null = null): PendingIntake => ({
  id,
  takenAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
  effect,
  medName: `Med ${id}`,
});

describe('effectReminderDate', () => {
  it('liegt 2 Stunden nach der Einnahme', () => {
    expect(effectReminderDate(intake(1, 30).takenAt, now)?.toISOString()).toBe('2026-12-02T11:30:00.000Z');
  });
  it('plant nichts, wenn die Abfrage schon fällig oder vorbei ist', () => {
    expect(effectReminderDate(intake(1, 120).takenAt, now)).toBeNull();
    expect(effectReminderDate(intake(1, 119.5).takenAt, now)).toBeNull();
    expect(effectReminderDate(intake(1, 300).takenAt, now)).toBeNull();
  });
  it('ignoriert ungültige Zeiten', () => {
    expect(effectReminderDate('kaputt', now)).toBeNull();
  });
});

describe('planEffectReminders', () => {
  it('plant fehlende Erinnerungen nach, z. B. nach dem Einschalten', () => {
    const plan = planEffectReminders(true, [intake(1, 10), intake(2, 60)], [], now);
    expect(plan.schedule.map((s) => s.id)).toEqual(['intake-1', 'intake-2']);
    expect(plan.cancel).toEqual([]);
  });
  it('lässt bestehende Erinnerungen stehen', () => {
    const plan = planEffectReminders(true, [intake(1, 10)], ['intake-1'], now);
    expect(plan).toEqual({ schedule: [], cancel: [] });
  });
  it('entfernt Erinnerungen für gelöschte oder bewertete Einnahmen', () => {
    const plan = planEffectReminders(true, [intake(2, 10, 'good')], ['intake-1', 'intake-2', 'diary-daily'], now);
    expect(plan.schedule).toEqual([]);
    expect(plan.cancel).toEqual(['intake-1', 'intake-2']);
  });
  it('entfernt alle Wirkungs-Erinnerungen, wenn die Option aus ist', () => {
    const plan = planEffectReminders(false, [intake(1, 10)], ['intake-1', 'backup-due'], now);
    expect(plan).toEqual({ schedule: [], cancel: ['intake-1'] });
  });
});

describe('nextEffectDue', () => {
  it('liefert die nächste fällige Abfrage', () => {
    expect(nextEffectDue([intake(1, 10), intake(2, 100), intake(3, 200)], now)?.toISOString()).toBe(
      '2026-12-02T10:20:00.000Z',
    );
  });
  it('ignoriert bewertete Einnahmen', () => {
    expect(nextEffectDue([intake(1, 10, 'none')], now)).toBeNull();
  });
});
