import { shouldRelock } from '../appLock';

jest.mock('expo-local-authentication', () => ({}));
jest.mock('@/db/repo', () => ({}));

describe('App-Sperre', () => {
  const on = { enabled: true, graceSeconds: 60 };
  it('sperrt erst nach Ablauf der Wartezeit', () => {
    expect(shouldRelock(on, 1_000, 30_000)).toBe(false);
    expect(shouldRelock(on, 1_000, 61_000)).toBe(true);
  });
  it('„sofort“ sperrt bei jeder Rückkehr', () => {
    expect(shouldRelock({ enabled: true, graceSeconds: 0 }, 1_000, 1_000)).toBe(true);
  });
  it('nicht, wenn ausgeschaltet oder nicht im Hintergrund', () => {
    expect(shouldRelock({ ...on, enabled: false }, 1_000, 999_999)).toBe(false);
    expect(shouldRelock(on, null, 999_999)).toBe(false);
  });
});
