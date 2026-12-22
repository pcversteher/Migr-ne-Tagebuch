import { act } from 'react';
import { createRoot } from 'test-renderer';
import DayScreen from '@/app/day/[date]';
import EntryScreen from '@/app/entry';
import * as repo from '@/db/repo';

// Ganze Bildschirme mit gespielter Datenbank: Attacken nachtragen, Tagebuch bearbeiten.

let mockParams: Record<string, string> = {};
const mockFocus = new Set<() => void>();
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
    Stack: { Screen: () => null },
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (fn: () => void) =>
      React.useEffect(() => {
        mockFocus.add(fn);
        fn();
        return () => void mockFocus.delete(fn);
      }, [fn]),
  };
});
jest.mock('@/ui/ThemeProvider', () => {
  const { lightColors } = jest.requireActual('@/ui/theme');
  return { useAppTheme: () => ({ colors: lightColors, dark: false }), useStyles: (f: (c: unknown) => unknown) => f(lightColors) };
});
jest.mock('@/ui/Icon', () => ({ Icon: () => null }));
jest.mock('@/ui/DateTimeField', () => ({ DateTimeField: () => null }));
jest.mock('@/services/weather/weatherSync', () => ({ requestWeather: async () => {}, ensureDayWeather: async () => {} }));
jest.mock('@/services/intakes', () => ({ logIntake: jest.fn(async () => 1), rateIntake: jest.fn(), removeIntake: jest.fn() }));
jest.mock('expo-sqlite', () => ({}));
jest.mock('@/db/repo');

const db = jest.mocked(repo);
const now = new Date(2026, 11, 22, 10);
const iso = (day: number, h = 12) => new Date(2026, 11, day, h).toISOString();
const open = (day: number) => ({ id: 7, startAt: iso(day), endAt: null, headacheType: 'migraine' as const, notes: '' });

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] };
const text = (n: Node | string): string => (typeof n === 'string' ? n : n.children.map(text).join(''));
const all = (n: Node | string): Node[] => (typeof n === 'string' ? [] : [n, ...n.children.flatMap(all)]);

async function mount(el: React.ReactElement) {
  const root = createRoot({ textComponentTypes: ['Text', 'RCTText'] });
  await act(async () => root.render(el));
  const nodes = () => all(root.container as never);
  return {
    has: (s: string) => text(root.container as never).includes(s),
    press: (label: string) =>
      act(async () => {
        const hit = nodes().find((n) => n.props.onClick && (n.props.accessibilityLabel?.startsWith(label) || text(n) === label));
        if (!hit) throw new Error(`„${label}“ nicht gefunden`);
        await hit.props.onClick({ stopPropagation() {}, nativeEvent: {} });
      }),
    refocus: () => act(async () => [...mockFocus].forEach((f) => f())),
    unmount: () => act(async () => root.unmount()),
  };
}

beforeEach(() => {
  jest.useFakeTimers({ now, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.clearAllMocks();
  mockParams = {};
  db.listMedications.mockResolvedValue([]);
  db.getOpenEpisode.mockResolvedValue(null);
  db.getLastEntry.mockResolvedValue(null);
  db.createEpisode.mockResolvedValue(9);
  db.saveEntry.mockResolvedValue(1);
  db.listEntries.mockResolvedValue([]);
  db.listIntakes.mockResolvedValue([]);
  db.getWeather.mockResolvedValue(null);
});
afterEach(() => jest.useRealTimers());

it('legt eine nachgetragene Attacke als abgeschlossen an', async () => {
  mockParams = { date: '2026-12-10' };
  const s = await mount(<EntryScreen />);
  await s.press('Stärke 7');
  await s.press('Speichern');
  expect(db.createEpisode).toHaveBeenCalledWith(iso(10), 'unclear', iso(10));
  await s.unmount();
});

it('legt eine Attacke von jetzt als laufend an', async () => {
  const s = await mount(<EntryScreen />);
  await s.press('Stärke 7');
  await s.press('Speichern');
  expect(db.createEpisode).toHaveBeenCalledWith(now.toISOString(), 'unclear', null);
  await s.unmount();
});

it('ordnet einen neuen Eintrag der laufenden Attacke zu, auf Wunsch einer eigenen', async () => {
  db.getOpenEpisode.mockResolvedValue(open(21));
  let s = await mount(<EntryScreen />);
  await s.press('Stärke 7');
  await s.press('Speichern');
  expect(db.createEpisode).not.toHaveBeenCalled();
  expect(db.saveEntry.mock.calls[0][0].episodeId).toBe(7);
  await s.unmount();

  s = await mount(<EntryScreen />);
  await s.press('Stärke 7');
  await s.press('Eigene Attacke');
  expect(s.has('Die bisherige Attacke wird mit ihrem letzten Eintrag beendet.')).toBe(true);
  await s.press('Speichern');
  expect(db.createEpisode).toHaveBeenCalledTimes(1);
  expect(db.closeSupersededEpisodes).toHaveBeenCalled();
  await s.unmount();
});

it('zeigt neu angelegte Medikamente nach der Rückkehr', async () => {
  const s = await mount(<EntryScreen />);
  expect(s.has('Medikamente anlegen')).toBe(true);
  db.listMedications.mockResolvedValue([{ id: 1, name: 'Sumatriptan', medClass: 'triptan', defaultDose: '50 mg', active: true, maxPerDay: null }]);
  await s.refocus();
  expect(s.has('Sumatriptan 50 mg')).toBe(true);
  await s.unmount();
});

it('behält ungespeicherte Tagebuch-Eingaben beim Neuladen', async () => {
  mockParams = { date: '2026-12-21' };
  db.getDayLog.mockImplementation(async () => ({ date: '2026-12-21', triggers: [], menstruation: false, sleepHours: 7, stress: 1, note: '' }));
  const s = await mount(<DayScreen />);
  await s.press('Alkohol');
  await s.refocus();
  await s.press('Tagebuch speichern');
  expect(db.saveDayLog).toHaveBeenCalledWith(expect.objectContaining({ triggers: ['alcohol'], sleepHours: 7, stress: 1 }));
  await s.unmount();
});
