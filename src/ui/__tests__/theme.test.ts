import { darkColors, lightColors, painColor, painTextColor, parseThemeMode } from '../theme';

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
