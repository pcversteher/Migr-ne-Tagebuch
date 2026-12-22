import { alignEpisode, closeSupersededEpisodes, createEpisode, deleteAllData, deleteEntry, getEpisode, getOpenEpisode, getSetting, getWeather, listPendingWeather, saveEntry, setSetting } from '../repo';
import { requestWeather, syncPendingWeather } from '@/services/weather/weatherSync';
import { entry } from '@/stats/__tests__/fixtures';

// Echtes SQLite im Speicher statt expo-sqlite, damit die SQL-Anweisungen wirklich laufen
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const db = new (require('node:sqlite').DatabaseSync)(':memory:');
    return {
      execAsync: async (sql: string) => db.exec(sql),
      runAsync: async (sql: string, ...p: unknown[]) => {
        const r = db.prepare(sql).run(...p);
        return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
      },
      getFirstAsync: async (sql: string, ...p: unknown[]) => db.prepare(sql).get(...p) ?? null,
      getAllAsync: async (sql: string, ...p: unknown[]) => db.prepare(sql).all(...p),
      withTransactionAsync: async (fn: () => Promise<void>) => fn(),
    };
  },
}));
jest.mock('expo-location', () => ({}));

const iso = (day: number, h = 12) => new Date(2026, 11, day, h).toISOString();
const mockFetch = jest.fn();

beforeAll(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 22, 14), doNotFake: ['nextTick', 'setImmediate'] });
  globalThis.fetch = mockFetch as never;
  await setSetting('location', { name: 'Kiel', admin1: null, lat: 54.32, lon: 10.13, dwdZone: 'A' });
});
afterAll(() => jest.useRealTimers());

const hourly = (day: number) => {
  const time = [day - 1, day].flatMap((d) =>
    Array.from({ length: 24 }, (_, h) => `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00`),
  );
  const v = time.map(() => 5);
  return { hourly: { time, temperature_2m: v, relative_humidity_2m: v, pressure_msl: v, wind_speed_10m: v, precipitation: v } };
};
const dwd = (date: string) => ({
  zone: [{ id: 'A', name: 'x', p: { date, name: '2. Tageshälfte', effect: [{ name: 'Wettereinfluss auf das allgemeine Befinden', value: 'hohe Gefährdung' }] } }],
});
const online = (day: number) =>
  mockFetch.mockImplementation(async (url: string) => ({
    ok: true,
    json: async () => (url.includes('dwd') ? dwd('2026-12-22') : hourly(day)),
  }));

it('lässt nur die neueste Attacke laufen und beendet ältere mit ihrem letzten Eintrag', async () => {
  const old = await createEpisode(iso(1), 'migraine');
  await saveEntry({ ...entry({ id: old } as never, { recordedAt: iso(2) }), episodeId: old });
  const empty = await createEpisode(iso(5), 'unclear');
  const done = await createEpisode(iso(6), 'unclear', iso(6, 15));
  const current = await createEpisode(iso(21), 'migraine');
  expect(await closeSupersededEpisodes()).toBe(2);
  expect((await getEpisode(old))?.endAt).toBe(iso(2));
  expect((await getEpisode(empty))?.endAt).toBe(iso(5));
  expect((await getEpisode(done))?.endAt).toBe(iso(6, 15));
  expect((await getOpenEpisode())?.id).toBe(current);
  expect(await closeSupersededEpisodes()).toBe(0);
});

it('holt das Wetter auch nach vielen Versuchen ohne Netz noch nach', async () => {
  mockFetch.mockRejectedValue(new TypeError('Network request failed'));
  await requestWeather('entry', '100', iso(22, 13));
  for (let i = 0; i < 10; i++) await syncPendingWeather();
  expect((await getWeather('entry', '100'))?.status).toBe('pending');
  online(22);
  await syncPendingWeather();
  expect(await getWeather('entry', '100')).toMatchObject({ status: 'ok', bioLevel: 2 });
});

it('behält das Biowetter beim späteren Bearbeiten am selben Tag, nicht bei anderem Tag', async () => {
  jest.setSystemTime(new Date(2026, 11, 24, 14));
  mockFetch.mockClear();
  await requestWeather('entry', '100', iso(22, 13)); // nur Notiz geändert
  expect(mockFetch).not.toHaveBeenCalled();
  await requestWeather('entry', '100', iso(22, 10)); // Uhrzeit geändert
  expect(await getWeather('entry', '100')).toMatchObject({ status: 'ok', observedAt: iso(22, 10), bioLevel: 2 });
  online(20);
  await requestWeather('entry', '100', iso(20, 10));
  expect(await getWeather('entry', '100')).toMatchObject({ status: 'ok', bioLevel: null });
});

it('gibt nach fünf Ablehnungen auf, ohne andere Abrufe zu blockieren', async () => {
  mockFetch.mockResolvedValue({ ok: false, status: 400 });
  await requestWeather('entry', '200', iso(20));
  for (let i = 0; i < 4; i++) await syncPendingWeather();
  expect((await getWeather('entry', '200'))?.status).toBe('failed');
  expect(await listPendingWeather()).toHaveLength(0);
});

it('zieht Beginn und Ende nach, wenn Einträge verschoben oder gelöscht werden', async () => {
  const ep = await createEpisode(iso(10, 8), 'migraine', iso(10, 18));
  const add = (h: number) => saveEntry({ ...entry({ id: ep } as never, { recordedAt: iso(10, h) }), episodeId: ep });
  const times = async () => {
    const e = await getEpisode(ep);
    return [e?.startAt, e?.endAt];
  };
  const first = await add(8);
  await add(12);
  const last = await add(18);

  await saveEntry({ ...entry({ id: ep } as never, { recordedAt: iso(10, 10) }), episodeId: ep }, first);
  await alignEpisode(ep, iso(10, 8), iso(10, 10));
  expect(await times()).toEqual([iso(10, 10), iso(10, 18)]);

  await saveEntry({ ...entry({ id: ep } as never, { recordedAt: iso(10, 16) }), episodeId: ep }, last);
  await alignEpisode(ep, iso(10, 18), iso(10, 16));
  expect(await times()).toEqual([iso(10, 10), iso(10, 16)]);

  await deleteEntry(first);
  await alignEpisode(ep, iso(10, 10), null);
  expect(await times()).toEqual([iso(10, 12), iso(10, 16)]);
});

it('löscht auch Ort und Erinnerungen, behält aber Ansicht und App-Sperre', async () => {
  await setSetting('reminders', { diaryEnabled: true });
  await setSetting('appearance', { mode: 'dark' });
  await setSetting('appLock', { enabled: true });
  await deleteAllData();
  expect(await getOpenEpisode()).toBeNull();
  expect(await getSetting('location', null)).toBeNull();
  expect(await getSetting('reminders', null)).toBeNull();
  expect(await getSetting('appearance', null)).toEqual({ mode: 'dark' });
  expect(await getSetting('appLock', null)).toEqual({ enabled: true });
});
