import { listenNotificationTaps } from '../notificationRouting';

const mockListeners: ((r: unknown) => void)[] = [];
let mockLast: unknown = null;
const mockClear = jest.fn(() => {
  mockLast = null;
});

jest.mock('expo-notifications', () => ({
  getLastNotificationResponse: () => mockLast,
  clearLastNotificationResponse: () => mockClear(),
  addNotificationResponseReceivedListener: (fn: (r: unknown) => void) => {
    mockListeners.push(fn);
    return { remove: () => mockListeners.splice(mockListeners.indexOf(fn), 1) };
  },
}));

const response = (url: unknown) => ({ notification: { request: { content: { data: { url } } } } });

beforeEach(() => {
  jest.useFakeTimers();
  mockListeners.length = 0;
  mockLast = null;
  mockClear.mockClear();
});
afterEach(() => jest.useRealTimers());

it('navigiert beim Start über eine Benachrichtigung erst nach dem Aufbau, nicht sofort', () => {
  mockLast = response('/backup');
  const open = jest.fn();
  listenNotificationTaps(open);
  // Sofortige Navigation würde vor dem Navigator passieren und die App abstürzen lassen
  expect(open).not.toHaveBeenCalled();
  expect(mockClear).toHaveBeenCalledTimes(1);
  jest.runAllTimers();
  expect(open).toHaveBeenCalledWith('/backup');
});

it('behandelt die Start-Benachrichtigung nur einmal', () => {
  mockLast = response('/');
  const open = jest.fn();
  listenNotificationTaps(open)();
  listenNotificationTaps(open);
  jest.runAllTimers();
  expect(open).toHaveBeenCalledTimes(1);
});

it('reagiert auf später angetippte Benachrichtigungen', () => {
  const open = jest.fn();
  listenNotificationTaps(open);
  mockListeners[0](response('/day/today'));
  jest.runAllTimers();
  expect(open).toHaveBeenCalledWith('/day/today');
});

it('ignoriert fehlende oder fremde Ziele und Navigationsfehler', () => {
  const open = jest.fn(() => {
    throw new Error('Attempted to navigate before mounting the Root Layout component');
  });
  listenNotificationTaps(open);
  mockListeners[0](response(undefined));
  mockListeners[0](response('https://example.com'));
  jest.runAllTimers();
  expect(open).not.toHaveBeenCalled();
  mockListeners[0](response('/'));
  expect(() => jest.runAllTimers()).not.toThrow();
});
