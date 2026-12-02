import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import { getSetting, setSetting } from '@/db/repo';
import { darkColors, lightColors, parseThemeMode, type Palette, type StoredAppearance, type ThemeMode } from './theme';

export type { ThemeMode } from './theme';

interface AppTheme {
  colors: Palette;
  /** Tatsächlich angezeigte Ansicht (bei „system“ die des Handys). */
  dark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
}

const KEY = 'appearance';

const ThemeContext = createContext<AppTheme>({
  colors: lightColors,
  dark: false,
  mode: 'light',
  setMode: async () => {},
});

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
 * Helle, dunkle oder automatische Ansicht – vom Nutzer in den Einstellungen gewählt.
 * Native Elemente (Dialoge, Datumswähler) folgen über Appearance.setColorScheme;
 * bei „system“ wird die Vorgabe aufgehoben, sodass das Handy entscheidet.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode | null>(null);
  const systemScheme = useColorScheme();

  useEffect(() => {
    getSetting<StoredAppearance>(KEY, { mode: 'light' })
      .then((s) => setModeState(parseThemeMode(s)))
      .catch(() => setModeState('light'));
  }, []);

  useEffect(() => {
    if (mode != null) Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
  }, [mode]);

  const setMode = useCallback(async (value: ThemeMode) => {
    setModeState(value);
    await setSetting(KEY, { mode: value });
  }, []);

  const dark = mode === 'system' ? systemScheme === 'dark' : mode === 'dark';

  const value = useMemo<AppTheme>(
    () => ({
      colors: dark ? darkColors : lightColors,
      dark,
      mode: mode ?? 'light',
      setMode,
    }),
    [dark, mode, setMode],
  );

  // Erst rendern, wenn die Einstellung geladen ist – sonst blitzt die helle Ansicht auf.
  if (mode == null) return null;

  return (
    <ThemeContext.Provider value={value}>
      <NavigationThemeProvider value={navigationTheme(dark, value.colors)}>{children}</NavigationThemeProvider>
    </ThemeContext.Provider>
  );
}
