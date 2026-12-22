import { buildDays } from '../daily';
import { effectiveness, overuseWarnings } from '../medication';
import { episodeFeatures } from '../migraineCriteria';
import { computeSummary } from '../summary';
import { triggerAnalysis } from '../correlation';
import { buildCsv } from '@/export/csv';
import { at, emptyDataset, entry, episode, intake } from './fixtures';

describe('Kopfschmerztage', () => {
  it('zählt eine Attacke über Mitternacht an beiden Tagen', () => {
    const ds = emptyDataset();
    const ep = episode({ startAt: at(2026, 3, 1, 22), endAt: at(2026, 3, 2, 6), headacheType: 'migraine' });
    ds.episodes.push(ep);
    ds.entries.push(entry(ep, { recordedAt: at(2026, 3, 1, 22), intensity: 6 }));
    ds.entries.push(entry(ep, { recordedAt: at(2026, 3, 2, 2), intensity: 8 }));
    const days = buildDays(ds, '2026-03-01', '2026-03-03');
    expect(days.map((d) => d.headache)).toEqual([true, true, false]);
    expect(days[1].maxIntensity).toBe(8);
    expect(days[0].migraine).toBe(true);
  });

  it('mehrere Einträge am selben Tag ergeben einen Kopfschmerztag mit Tagesmaximum', () => {
    const ds = emptyDataset();
    const ep = episode({ startAt: at(2026, 3, 5, 8), endAt: at(2026, 3, 5, 20) });
    ds.episodes.push(ep);
    for (const [h, i] of [[8, 3], [12, 7], [16, 4], [20, 0]] as const) {
      ds.entries.push(entry(ep, { recordedAt: at(2026, 3, 5, h), intensity: i }));
    }
    const s = computeSummary(ds, '2026-03-01', '2026-03-31');
    expect(s.headacheDays).toBe(1);
    expect(s.attacks).toBe(1);
    expect(s.maxIntensity).toBe(7);
    expect(s.avgDurationMin).toBe(12 * 60);
    expect(s.days.find((d) => d.date === '2026-03-05')?.entryCount).toBe(4);
  });

  it('Episode nur mit „schmerzfrei“-Einträgen zählt nicht', () => {
    const ds = emptyDataset();
    const ep = episode({ startAt: at(2026, 3, 5, 8) });
    ds.episodes.push(ep);
    ds.entries.push(entry(ep, { recordedAt: at(2026, 3, 5, 8), intensity: 0 }));
    expect(computeSummary(ds, '2026-03-01', '2026-03-31').headacheDays).toBe(0);
  });
});

describe('Weitere Begleiterscheinungen', () => {
  it('zählt Halluzinationen, Untermenü-Angaben und AIWS/Allodynie je Attacke', () => {
    const ds = emptyDataset();
    const ep1 = episode({ startAt: at(2026, 7, 1, 8), endAt: at(2026, 7, 1, 12) });
    const ep2 = episode({ startAt: at(2026, 7, 3, 8), endAt: at(2026, 7, 3, 12) });
    ds.episodes.push(ep1, ep2);
    ds.entries.push(
      entry(ep1, {
        recordedAt: at(2026, 7, 1, 8),
        visualHallucination: true,
        visualDetails: ['flashes', 'zigzag'],
        extraSymptoms: ['aiws', 'allodynia'],
      }),
      entry(ep1, { recordedAt: at(2026, 7, 1, 10), visualHallucination: true, visualDetails: ['flashes'] }),
      entry(ep2, {
        recordedAt: at(2026, 7, 3, 8),
        acousticHallucination: true,
        acousticDetails: ['tinnitus'],
        extraSymptoms: ['allodynia'],
      }),
    );
    const s = computeSummary(ds, '2026-07-01', '2026-07-31');
    const acc = Object.fromEntries(s.accompanying.map((r) => [r.key, r.count]));
    expect(acc).toMatchObject({ visualHallucination: 1, acousticHallucination: 1, aiws: 1, allodynia: 2 });
    expect(s.visualDetails.find((r) => r.key === 'flashes')).toMatchObject({ count: 1, share: 0.5 });
    expect(s.acousticDetails.map((r) => r.key)).toEqual(['tinnitus']);
  });

  it('ignoriert Untermenü-Angaben, wenn das Symptom abgewählt ist', () => {
    const ds = emptyDataset();
    const ep = episode({ startAt: at(2026, 7, 1, 8) });
    ds.episodes.push(ep);
    ds.entries.push(entry(ep, { recordedAt: at(2026, 7, 1, 8), visualHallucination: false, visualDetails: ['people'] }));
    const s = computeSummary(ds, '2026-07-01', '2026-07-31');
    expect(s.visualDetails).toHaveLength(0);
  });
});

describe('Migräne-Merkmale (ICHD-3 C+D)', () => {
  it('erkennt einseitig + pulsierend + Übelkeit', () => {
    const ep = episode({ startAt: at(2026, 4, 1, 8), endAt: at(2026, 4, 1, 16) });
    const e = entry(ep, { recordedAt: at(2026, 4, 1, 8), intensity: 3, locations: ['left'], qualities: ['pulsating'], nausea: true });
    const f = episodeFeatures(ep, [e]);
    expect(f.meetsMigraineFeatures).toBe(true);
    expect(f.durationMin).toBe(480);
  });

  it('ohne Begleitsymptom nicht erfüllt', () => {
    const ep = episode({ startAt: at(2026, 4, 1, 8) });
    const e = entry(ep, { recordedAt: at(2026, 4, 1, 8), intensity: 7, locations: ['left'], qualities: ['pulsating'] });
    expect(episodeFeatures(ep, [e]).meetsMigraineFeatures).toBe(false);
  });

  it('Licht- UND Lärmempfindlichkeit reicht als D-Kriterium, auch über mehrere Einträge', () => {
    const ep = episode({ startAt: at(2026, 4, 1, 8) });
    const e1 = entry(ep, { recordedAt: at(2026, 4, 1, 8), intensity: 6, worseWithActivity: true, photophobia: true });
    const e2 = entry(ep, { recordedAt: at(2026, 4, 1, 10), intensity: 6, phonophobia: true });
    expect(episodeFeatures(ep, [e1, e2]).meetsMigraineFeatures).toBe(true);
  });
});

describe('Medikamentenübergebrauch', () => {
  const daysIn = (n: number, cls: Parameters<typeof intake>[1], twicePerDay = false) =>
    Array.from({ length: n }, (_, i) => [
      intake(at(2026, 5, i + 1, 9), cls),
      ...(twicePerDay ? [intake(at(2026, 5, i + 1, 18), cls)] : []),
    ]).flat();

  it('Triptan an 9 Tagen: kein Hinweis, an 10 Tagen: Hinweis', () => {
    expect(overuseWarnings(daysIn(9, 'triptan', true))).toHaveLength(0);
    const w = overuseWarnings(daysIn(10, 'triptan'));
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ month: '2026-05', kind: 'tenDay', days: 10 });
  });

  it('einfache Schmerzmittel: Grenze 15 Tage', () => {
    expect(overuseWarnings(daysIn(14, 'simpleAnalgesic'))).toHaveLength(0);
    expect(overuseWarnings(daysIn(15, 'nsaid'))[0]).toMatchObject({ kind: 'fifteenDay', days: 15 });
  });

  it('Kombination verschiedener Klassen an ≥ 10 Tagen', () => {
    const list = [
      ...Array.from({ length: 5 }, (_, i) => intake(at(2026, 5, i + 1), 'triptan')),
      ...Array.from({ length: 5 }, (_, i) => intake(at(2026, 5, i + 10), 'simpleAnalgesic', 2)),
    ];
    expect(overuseWarnings(list)[0]).toMatchObject({ kind: 'combined', days: 10 });
  });

  it('Antiemetika zählen nicht', () => {
    expect(overuseWarnings(daysIn(20, 'antiemetic'))).toHaveLength(0);
  });

  it('Wirksamkeit je Medikament', () => {
    const a = intake(at(2026, 5, 1), 'triptan', 7, 'Sumatriptan');
    const b = { ...intake(at(2026, 5, 2), 'triptan', 7, 'Sumatriptan'), effect: 'good' as const };
    expect(effectiveness([a, b])[0]).toMatchObject({ name: 'Sumatriptan', count: 2, good: 1, unrated: 1 });
  });
});

describe('Auslöser', () => {
  it('vergleicht Kopfschmerzrate mit/ohne Auslöser nur an protokollierten Tagen', () => {
    const ds = emptyDataset();
    const ep = episode({ startAt: at(2026, 6, 2, 10), endAt: at(2026, 6, 2, 14) });
    ds.episodes.push(ep);
    ds.entries.push(entry(ep, { recordedAt: at(2026, 6, 2, 10), intensity: 6 }));
    const log = (date: string, triggers: any[]) => ({ date, triggers, menstruation: false, sleepHours: null, stress: null, note: '' });
    ds.dayLogs.push(log('2026-06-01', ['littleSleep']), log('2026-06-02', ['littleSleep']), log('2026-06-03', []), log('2026-06-04', []));
    const rows = triggerAnalysis(buildDays(ds, '2026-06-01', '2026-06-05'));
    const sleep = rows.find((r) => r.trigger === 'littleSleep')!;
    expect(sleep.with).toMatchObject({ days: 2, headacheDays: 1, rate: 0.5 });
    expect(sleep.without).toMatchObject({ days: 2, headacheDays: 0, rate: 0 });
    expect(sleep.withNextDayRate).toBe(1);
  });
});

describe('Zeitraum und Kalendermonat', () => {
  const triptans = Array.from({ length: 12 }, (_, i) => intake(at(2026, 11, i + 1), 'triptan'));

  it('erkennt Übergebrauch auch, wenn der Zeitraum mitten im Monat beginnt', () => {
    const ds = { ...emptyDataset(), intakes: triptans.slice(7) };
    const s = computeSummary(ds, '2026-11-08', '2026-12-08', triptans);
    expect(s.overuse).toMatchObject([{ month: '2026-11', days: 12 }]);
    expect(s.effectiveness[0].count).toBe(5);
  });

  it('zählt Einnahmen aus dem Puffer vor dem Zeitraum nicht mit', () => {
    const ds = { ...emptyDataset(), intakes: [intake(at(2026, 11, 29), 'triptan'), intake(at(2026, 12, 2), 'triptan')] };
    expect(computeSummary(ds, '2026-12-01', '2026-12-20').effectiveness[0].count).toBe(1);
  });

  it('wertet Ende = Beginn als unbekannte Dauer', () => {
    const ep = episode({ startAt: at(2026, 12, 1), endAt: at(2026, 12, 1) });
    const s = computeSummary({ ...emptyDataset(), episodes: [ep], entries: [entry(ep, { recordedAt: ep.startAt })] }, '2026-12-01', '2026-12-20');
    expect(s).toMatchObject({ headacheDays: 1, avgDurationMin: null });
  });
});

it('zählt schmerzfreie Tage einer Migräne weder als Kopfschmerz- noch als Migränetag', () => {
  const ep = episode({ startAt: at(2026, 12, 1), endAt: at(2026, 12, 2), headacheType: 'migraine' });
  const ds = {
    ...emptyDataset(),
    episodes: [ep],
    entries: [entry(ep, { recordedAt: at(2026, 12, 1), intensity: 7 }), entry(ep, { recordedAt: at(2026, 12, 2), intensity: 0 })],
  };
  expect(computeSummary(ds, '2026-12-01', '2026-12-03')).toMatchObject({ headacheDays: 1, migraineDays: 1 });
});

it('exportiert nur Zeilen im gewählten Zeitraum', () => {
  const ds = { ...emptyDataset(), intakes: [intake(at(2026, 11, 29), 'triptan', 1, 'Alt'), intake(at(2026, 12, 2), 'triptan', 1, 'Neu')] };
  const csv = buildCsv(ds, { fromDay: '2026-12-01', toDay: '2026-12-20' });
  expect(csv).toContain('Neu');
  expect(csv).not.toContain('Alt');
});
