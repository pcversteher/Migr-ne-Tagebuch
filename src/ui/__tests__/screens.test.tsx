import { act } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { createRoot } from 'test-renderer';
import TodayScreen from '@/app/(tabs)/index';
import DayScreen from '@/app/day/[date]';
import EntryScreen from '@/app/entry';
import MedicationsScreen from '@/app/medications';
import * as repo from '@/db/repo';
import { entry } from '@/stats/__tests__/fixtures';

// Ganze Bildschirme mit gespielter Datenbank: Attacken nachtragen, Tagebuch bearbeiten.

let mockParams: Record<string, string> = {};
const mockGuard = jest.fn();
const mockFocus = new Set<() => void>();
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismiss: jest.fn() },
    usePreventRemove: (on: boolean) => {
      mockGuard(on);
      return () => mockGuard(false);
    },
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
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-notifications', () => ({ addNotificationReceivedListener: () => ({ remove() {} }) }));
jest.mock('@/services/reminders', () => ({ getLastBackupAt: async () => null }));
jest.mock('@/ui/ThemeProvider', () => {
  const { lightColors } = jest.requireActual('@/ui/theme');
  return { useAppTheme: () => ({ colors: lightColors, dark: false }), useStyles: (f: (c: unknown) => unknown) => f(lightColors) };
});
jest.mock('@/ui/Icon', () => ({ Icon: () => null }));
jest.mock('@/ui/DateTimeField', () => ({ DateTimeField: () => null }));
jest.mock('@/services/weather/weatherSync', () => ({ requestWeather: async () => {}, ensureDayWeather: async () => {}, currentConditions: async () => null }));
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
  db.listIntakesAwaitingEffect.mockResolvedValue([]);
  db.getDayLog.mockResolvedValue(null);
  db.firstRecordedDay.mockResolvedValue(null);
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

/** Drückt einen Knopf im zuletzt gezeigten Dialog. */
const answer = (spy: jest.SpyInstance, label: string) =>
  act(async () => {
    const buttons = spy.mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
    await buttons.find((b) => b.text === label)?.onPress?.();
  });

it('schützt ungespeicherte Eingaben und gibt nach dem Speichern frei', async () => {
  const s = await mount(<EntryScreen />);
  expect(mockGuard).toHaveBeenLastCalledWith(false);
  await s.press('Stärke 7');
  expect(mockGuard).toHaveBeenLastCalledWith(true);
  await s.press('Speichern');
  expect(mockGuard).toHaveBeenLastCalledWith(false);
  await s.unmount();
});

it('löscht mit dem einzigen Eintrag die ganze Attacke', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const only = entry(open(21), { recordedAt: iso(21) });
  mockParams = { entryId: String(only.id) };
  db.getEntry.mockResolvedValue(only);
  db.listEntriesForEpisode.mockResolvedValue([only]);
  const s = await mount(<EntryScreen />);
  await s.press('Eintrag löschen');
  expect(alert.mock.calls[0][0]).toBe('Ganze Attacke löschen?');
  await answer(alert, 'Löschen');
  expect(db.deleteEpisode).toHaveBeenCalledWith(7);
  expect(router.dismiss).toHaveBeenCalledWith(2);
  await s.unmount();
});

it('beendet eine Attacke von der Startseite – bei vergessenem Beenden mit dem letzten Eintrag', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.getOpenEpisode.mockResolvedValue(open(22));
  db.getLastEntry.mockResolvedValue(entry(open(22), { recordedAt: iso(22, 8) }));
  let s = await mount(<TodayScreen />);
  await s.press('Attacke beenden');
  await answer(alert, 'Beenden');
  expect(db.updateEpisode).toHaveBeenLastCalledWith(7, { endAt: now.toISOString() });
  await s.unmount();

  db.getOpenEpisode.mockResolvedValue(open(10));
  db.getLastEntry.mockResolvedValue(entry(open(10), { recordedAt: iso(11) }));
  s = await mount(<TodayScreen />);
  await s.press('Attacke beenden');
  await answer(alert, 'Beenden');
  expect(db.updateEpisode).toHaveBeenLastCalledWith(7, { endAt: iso(11) });
  await s.unmount();
});

it('bearbeitet ein vorhandenes Medikament', async () => {
  db.listMedications.mockResolvedValue([{ id: 1, name: 'Suma', medClass: 'nsaid', defaultDose: '50 mg', active: true, maxPerDay: null }]);
  const s = await mount(<MedicationsScreen />);
  await s.press('Suma bearbeiten');
  await s.press('Triptan');
  await s.press('Änderungen speichern');
  expect(db.saveMedication).toHaveBeenCalledWith(expect.objectContaining({ name: 'Suma', medClass: 'triptan', defaultDose: '50 mg' }), 1);
  await s.unmount();
});
