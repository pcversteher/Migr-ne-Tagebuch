import { act } from 'react';
import { BackHandler, Text } from 'react-native';
import { createRoot } from 'test-renderer';
import { LockGate } from '../LockGate';

const mockAuth = jest.fn();
const mockProtect = jest.fn();
jest.mock('@/services/appLock', () => ({
  getLockSettings: async () => ({ enabled: true, graceSeconds: 60 }),
  authenticate: () => mockAuth(),
  protectScreen: (on: boolean) => mockProtect(on),
  shouldRelock: () => false,
}));
jest.mock('react-native-screens', () => ({ FullWindowOverlay: ({ children }: { children: unknown }) => children }));
jest.mock('@/ui/Icon', () => ({ Icon: () => null }));
jest.mock('@/ui/ThemeProvider', () => {
  const { lightColors } = jest.requireActual('@/ui/theme');
  return { useAppTheme: () => ({ colors: lightColors, dark: false }), useStyles: (f: (c: unknown) => unknown) => f(lightColors) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));

it('verbirgt den Inhalt gesperrt auch vor Screenreadern und fängt die Zurück-Taste ab', async () => {
  const back = jest.spyOn(BackHandler, 'addEventListener');
  mockAuth.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true });
  const root = createRoot({ textComponentTypes: ['Text', 'RCTText'] });
  await act(async () => root.render(<LockGate><Text>Geheim</Text></LockGate>));
  const hiddenNodes = () => root.container.queryAll((n) => n.props.importantForAccessibility === 'no-hide-descendants');
  const texts = () => JSON.stringify(root.container.toJSON());

  expect(mockProtect).toHaveBeenCalledWith(true);
  expect(texts()).toContain('Die App ist gesperrt.');
  expect(JSON.stringify(hiddenNodes().map((n) => n.toJSON()))).toContain('Geheim');
  expect(back.mock.calls.at(-1)?.[1]({} as never)).toBe(true);

  const button = root.container.queryAll((n) => n.props.accessibilityLabel === 'Entsperren' && !!n.props.onClick)[0];
  await act(async () => button.props.onClick({ stopPropagation() {}, nativeEvent: {} }));
  expect(texts()).not.toContain('Die App ist gesperrt.');
  expect(hiddenNodes()).toHaveLength(0);
  await act(async () => root.unmount());
});
