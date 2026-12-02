import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import { getSetting, setSetting } from '@/db/repo';
import { darkColors, lightColors, type Palette } from './theme';

interface AppTheme {
  colors: Palette;
  dark: boolean;
  setDark: (dark: boolean) => Promise<void>;
}

const KEY = 'appearance';

const ThemeContext = createContext<AppTheme>({ colors: lightColors, dark: false, setDark: async () => {} });

export const useAppTheme = () => useContext(ThemeContext);

/** Stylesheet passend zur aktuellen Ansicht; wird nur bei Wechsel neu erzeugt. */
export function useStyles<T>(factory: (c: Palette) => T): T {
  const { colors } = useAppTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(colors), [colors]);
}

function navigationTheme(dark: boolean, c: Palette): Theme {
  const base = dark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.bg,
      card: c.card,
      text: c.text,
      border: c.border,
      notification: c.danger,
    },
  };
}

/**
 * Helle oder dunkle Ansicht – vom Nutzer in den Einstellungen gewählt.
 * Native Elemente (Dialoge, Datumswähler) folgen über Appearance.setColorScheme.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDarkState] = useState<boolean | null>(null);

  useEffect(() => {
    getSetting<{ dark: boolean }>(KEY, { dark: false })
      .then((s) => setDarkState(!!s.dark))
      .catch(() => setDarkState(false));
  }, []);

  useEffect(() => {
    if (dark != null) Appearance.setColorScheme(dark ? 'dark' : 'light');
  }, [dark]);

  const setDark = useCallback(async (value: boolean) => {
    setDarkState(value);
    await setSetting(KEY, { dark: value });
  }, []);

  const value = useMemo<AppTheme>(
    () => ({ colors: dark ? darkColors : lightColors, dark: !!dark, setDark }),
    [dark, setDark],
  );

  // Erst rendern, wenn die Einstellung geladen ist – sonst blitzt die helle Ansicht auf.
  if (dark == null) return null;

  return (
    <ThemeContext.Provider value={value}>
      <NavigationThemeProvider value={navigationTheme(dark, value.colors)}>{children}</NavigationThemeProvider>
    </ThemeContext.Provider>
  );
}
