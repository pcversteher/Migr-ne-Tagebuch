import { intensityLabel } from '@/domain/labels';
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
    expect(painTextColor(8, darkColors)).toBe(lightColors.text);
    expect(painTextColor(9, darkColors)).toBe('#FFFFFF');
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

describe('Lesbarkeit (WCAG AA, mindestens 4,5 : 1)', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each([
    ['hell', lightColors],
    ['dunkel', darkColors],
  ])('Texte in der Ansicht „%s“', (_name, c) => {
    const pairs: [string, string, string][] = [
      ['Text/Karte', c.text, c.card],
      ['Nebentext/Hintergrund', c.muted, c.bg],
      ['Nebentext/Karte', c.muted, c.card],
      ['Nebentext/hervorgehoben', c.muted, c.primarySoft],
      ['Hauptknopf', c.onPrimary, c.primary],
      ['Zweitknopf', c.primary, c.primarySoft],
      ['Textknopf', c.primary, c.card],
      ['Textknopf/Hintergrund', c.primary, c.bg],
      ['Löschen-Knopf', c.onPrimary, c.danger],
      ['Warntext', c.danger, c.card],
      ['Erfolg', c.success, c.card],
      ['Hinweis', c.text, c.warningSoft],
      ...Array.from({ length: 11 }, (_, i): [string, string, string] => [`Stärke ${i}`, painTextColor(i, c), painColor(i, c)]),
    ];
    const weak = pairs.map(([n, a, b]) => [n, Number(contrast(a, b).toFixed(2))] as const).filter(([, r]) => r < 4.5);
    expect(weak).toEqual([]);
  });
});

it('nutzt für Text und Farbe dieselben Stufen', () => {
  const steps = Array.from({ length: 11 }, (_, i) => [intensityLabel(i), painColor(i, lightColors)]);
  expect(new Set(steps.map((s) => s.join())).size).toBe(5);
  expect(steps.map((s) => s[0])).toEqual([
    'schmerzfrei', 'leicht', 'leicht', 'leicht', 'mittel', 'mittel', 'mittel', 'stark', 'stark', 'sehr stark', 'sehr stark',
  ]);
});
