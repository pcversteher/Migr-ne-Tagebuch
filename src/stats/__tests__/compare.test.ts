import { canCompare, compareSummaries, formatCompare, lastDays, periodLength, previousPeriod } from '../compare';
import { computeSummary } from '../summary';
import { at, emptyDataset, entry, episode } from './fixtures';

describe('Zeiträume', () => {
  it('berechnet die letzten Tage einschließlich heute', () => {
    expect(lastDays(30, new Date(2026, 2, 31))).toEqual({ fromDay: '2026-03-02', toDay: '2026-03-31' });
  });

  it('liefert den gleich langen Zeitraum davor', () => {
    const p = { fromDay: '2026-03-01', toDay: '2026-03-31' };
    expect(periodLength(p)).toBe(31);
    expect(previousPeriod(p)).toEqual({ fromDay: '2026-01-29', toDay: '2026-02-28' });
  });

  it('vergleicht nur, wenn der Vorzeitraum ganz aufgezeichnet ist', () => {
    const p = { fromDay: '2026-03-01', toDay: '2026-03-31' };
    expect(canCompare(p, null)).toBe(false);
    expect(canCompare(p, '2026-02-10')).toBe(false);
    expect(canCompare(p, '2026-01-29')).toBe(true);
  });
});

describe('compareSummaries', () => {
  it('stellt Kennzahlen gegenüber', () => {
    const ds = emptyDataset();
    for (const d of [2, 5, 9, 12]) {
      const ep = episode({ startAt: at(2026, 2, d, 8), endAt: at(2026, 2, d, 14) });
      ds.episodes.push(ep);
      ds.entries.push(entry(ep, { recordedAt: at(2026, 2, d, 9), intensity: 6 }));
    }
    for (const d of [3, 20]) {
      const ep = episode({ startAt: at(2026, 3, d, 8), endAt: at(2026, 3, d, 14) });
      ds.episodes.push(ep);
      ds.entries.push(entry(ep, { recordedAt: at(2026, 3, d, 9), intensity: 4 }));
    }
    const now = computeSummary(ds, '2026-03-01', '2026-03-28');
    const before = computeSummary(ds, '2026-02-01', '2026-02-28');
    const rows = compareSummaries(now, before);
    const headache = rows.find((r) => r.label === 'Kopfschmerztage')!;
    expect(headache).toMatchObject({ now: 2, before: 4, change: -50 });
    expect(formatCompare(headache)).toBe('4 → 2 (−50 %)');
    expect(formatCompare(rows.find((r) => r.label === 'Ø max. Stärke')!)).toBe('6,0 → 4,0 (−33 %)');
    expect(formatCompare(rows.find((r) => r.label === 'Migränetage')!)).toBe('0 → 0');
  });
});
