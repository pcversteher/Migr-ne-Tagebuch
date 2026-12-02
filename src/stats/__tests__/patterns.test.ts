import { buildDays } from '../daily';
import { patternAnalysis } from '../patterns';
import { at, emptyDataset, entry, episode } from './fixtures';

function attackOn(ds: ReturnType<typeof emptyDataset>, y: number, m: number, d: number, h = 8) {
  const ep = episode({ startAt: at(y, m, d, h), endAt: at(y, m, d, h + 3) });
  ds.episodes.push(ep);
  ds.entries.push(entry(ep, { recordedAt: at(y, m, d, h + 1), intensity: 6 }));
}

describe('patternAnalysis', () => {
  it('zählt Wochentage und Tageszeiten und erkennt einen Lieblings-Wochentag', () => {
    const ds = emptyDataset();
    // März 2026: 7., 14., 21., 28. sind Samstage
    for (const d of [7, 14, 21, 28]) attackOn(ds, 2026, 3, d, 7);
    attackOn(ds, 2026, 3, 3, 15); // Dienstag
    attackOn(ds, 2026, 3, 11, 20); // Mittwoch
    const days = buildDays(ds, '2026-03-01', '2026-03-31');
    const p = patternAnalysis(ds, days, '2026-03-01', '2026-03-31');
    expect(p.attacks).toBe(6);
    expect(p.weekdays.find((r) => r.label === 'Samstag')?.count).toBe(4);
    expect(p.timeOfDay.map((r) => r.count)).toEqual([0, 4, 1, 1]);
    expect(p.hints[0]).toContain('Samstag');
    expect(p.hints.some((h) => h.includes('morgens'))).toBe(true);
  });

  it('gibt bei wenigen Attacken keine Wochentag-Hinweise', () => {
    const ds = emptyDataset();
    for (const d of [7, 14]) attackOn(ds, 2026, 3, d);
    const p = patternAnalysis(ds, buildDays(ds, '2026-03-01', '2026-03-31'), '2026-03-01', '2026-03-31');
    expect(p.hints).toEqual([]);
  });

  it('erkennt eine Häufung um die Menstruation', () => {
    const ds = emptyDataset();
    // Zyklen beginnen am 5.1., 2.2., 2.3. (je 4 Tage), Attacken am Tag 1 bzw. 2
    for (const [m, d] of [
      [1, 5],
      [2, 2],
      [3, 2],
    ]) {
      for (let i = 0; i < 4; i++) {
        ds.dayLogs.push({ date: `2026-0${m}-0${d + i}`, triggers: [], menstruation: true, sleepHours: null, stress: null, note: '' });
      }
      attackOn(ds, 2026, m, d + 1);
    }
    attackOn(ds, 2026, 1, 20); // eine Attacke außerhalb
    const days = buildDays(ds, '2026-01-01', '2026-03-31');
    const p = patternAnalysis(ds, days, '2026-01-01', '2026-03-31');
    expect(p.menstrual).toMatchObject({ cycles: 3, cyclesWithAttack: 3, windowDays: 15 });
    expect(p.hints.some((h) => h.includes('menstruelle Migräne'))).toBe(true);
  });

  it('meldet nichts zur Menstruation ohne erfasste Zyklen', () => {
    const ds = emptyDataset();
    attackOn(ds, 2026, 3, 3);
    expect(patternAnalysis(ds, buildDays(ds, '2026-03-01', '2026-03-31'), '2026-03-01', '2026-03-31').menstrual).toBeNull();
  });
});
