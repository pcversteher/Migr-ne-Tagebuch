import { attackActive, darkColors, effectiveDark, lightColors, painColor, painTextColor, parseThemeMode } from '../theme';

describe('parseThemeMode', () => {
  it('liest die drei Ansichten', () => {
    expect(parseThemeMode({ mode: 'light' })).toBe('light');
    expect(parseThemeMode({ mode: 'dark' })).toBe('dark');
    expect(parseThemeMode({ mode: 'system' })).toBe('system');
  });

  it('übernimmt die alte Ein/Aus-Einstellung', () => {
    expect(parseThemeMode({ dark: true })).toBe('dark');
    expect(parseThemeMode({ dark: false })).toBe('light');
  });

  it('fällt bei fehlender oder kaputter Einstellung auf hell zurück', () => {
    expect(parseThemeMode(null)).toBe('light');
    expect(parseThemeMode(undefined)).toBe('light');
    expect(parseThemeMode({})).toBe('light');
    expect(parseThemeMode({ mode: 'blau' as never })).toBe('light');
  });
});

describe('Schmerzfarben', () => {
  it('sind in beiden Ansichten ab Stufe 1 gleich', () => {
    for (const i of [1, 4, 6, 9]) expect(painColor(i, darkColors)).toBe(painColor(i, lightColors));
  });

  it('nutzen auf hellen Stufen dunkle Schrift, auch in der dunklen Ansicht', () => {
    expect(painTextColor(3, darkColors)).toBe(lightColors.text);
    expect(painTextColor(8, darkColors)).toBe('#FFFFFF');
    expect(painTextColor(0, darkColors)).toBe(darkColors.text);
  });
});

describe('Dunkel bei Attacke', () => {
  const now = new Date('2026-03-10T12:00:00Z');

  it('zählt nur offene Attacken der letzten 72 Stunden', () => {
    expect(attackActive(null, now)).toBe(false);
    expect(attackActive('2026-03-10T08:00:00Z', now)).toBe(true);
    expect(attackActive('2026-03-07T13:00:00Z', now)).toBe(true);
    expect(attackActive('2026-03-07T11:00:00Z', now)).toBe(false);
    expect(attackActive('2026-03-11T08:00:00Z', now)).toBe(false);
  });

  it('erzwingt dunkel nur mit eingeschalteter Option', () => {
    expect(effectiveDark('light', false, true, true)).toBe(true);
    expect(effectiveDark('light', false, false, true)).toBe(false);
    expect(effectiveDark('light', false, true, false)).toBe(false);
    expect(effectiveDark('system', true, false, false)).toBe(true);
    expect(effectiveDark('dark', false, false, false)).toBe(true);
  });
});
