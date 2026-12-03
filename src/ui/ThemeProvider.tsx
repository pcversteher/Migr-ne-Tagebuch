import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Appearance, AppState, useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import { getOpenEpisode, getSetting, setSetting } from '@/db/repo';
import { onEpisodesChanged } from '@/lib/changes';
import {
  attackActive,
  darkColors,
  effectiveDark,
  lightColors,
  parseThemeMode,
  type Palette,
  type StoredAppearance,
  type ThemeMode,
} from './theme';

export type { ThemeMode } from './theme';

interface AppTheme {
  colors: Palette;
  /** Tatsächlich angezeigte Ansicht (bei „system“ die des Handys, bei laufender Attacke ggf. dunkel). */
  dark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
  darkDuringAttack: boolean;
  setDarkDuringAttack: (value: boolean) => Promise<void>;
  /** Die dunkle Ansicht ist gerade wegen einer laufenden Attacke aktiv. */
  attackDark: boolean;
}

const KEY = 'appearance';

interface Prefs {
  mode: ThemeMode;
  darkDuringAttack: boolean;
}

const ThemeContext = createContext<AppTheme>({
  colors: lightColors,
  dark: false,
  mode: 'light',
  setMode: async () => {},
  darkDuringAttack: false,
  setDarkDuringAttack: async () => {},
  attackDark: false,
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

/** Beobachtet, ob gerade eine Attacke läuft (nur nötig, wenn die Option aktiv ist). */
function useAttackRunning(enabled: boolean): boolean {
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const check = () => {
      getOpenEpisode()
        .then((ep) => alive && setRunning(attackActive(ep?.startAt ?? null)))
        .catch(() => {});
    };
    check();
    const off = onEpisodesChanged(check);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      alive = false;
      off();
      sub.remove();
    };
  }, [enabled]);
  return enabled && running;
}

/**
 * Helle, dunkle oder automatische Ansicht – vom Nutzer in den Einstellungen gewählt.
 * Optional wird während einer laufenden Attacke automatisch die dunkle Ansicht genutzt.
 * Native Elemente (Dialoge, Datumswähler) folgen über Appearance.setColorScheme;
 * bei „system“ wird die Vorgabe aufgehoben, sodass das Handy entscheidet.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const prefsRef = useRef<Prefs>({ mode: 'light', darkDuringAttack: false });
  const systemScheme = useColorScheme();
  const attack = useAttackRunning(!!prefs?.darkDuringAttack);

  useEffect(() => {
    getSetting<StoredAppearance>(KEY, { mode: 'light' })
      .then((s) => {
        prefsRef.current = { mode: parseThemeMode(s), darkDuringAttack: !!s?.darkDuringAttack };
        setPrefs(prefsRef.current);
      })
      .catch(() => setPrefs(prefsRef.current));
  }, []);

  const attackDark = !!prefs?.darkDuringAttack && attack;

  useEffect(() => {
    if (prefs == null) return;
    Appearance.setColorScheme(attackDark ? 'dark' : prefs.mode === 'system' ? 'auto' : prefs.mode);
  }, [prefs, attackDark]);

  const update = useCallback(async (patch: Partial<Prefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    await setSetting(KEY, next);
  }, []);

  const setMode = useCallback((mode: ThemeMode) => update({ mode }), [update]);
  const setDarkDuringAttack = useCallback((value: boolean) => update({ darkDuringAttack: value }), [update]);

  const mode = prefs?.mode ?? 'light';
  const dark = effectiveDark(mode, systemScheme === 'dark', !!prefs?.darkDuringAttack, attack);

  const value = useMemo<AppTheme>(
    () => ({
      colors: dark ? darkColors : lightColors,
      dark,
      mode,
      setMode,
      darkDuringAttack: !!prefs?.darkDuringAttack,
      setDarkDuringAttack,
      attackDark,
    }),
    [dark, mode, setMode, prefs?.darkDuringAttack, setDarkDuringAttack, attackDark],
  );

  const navTheme = useMemo(() => navigationTheme(dark, dark ? darkColors : lightColors), [dark]);

  // Erst rendern, wenn die Einstellung geladen ist – sonst blitzt die helle Ansicht auf.
  if (prefs == null) return null;

  return (
    <ThemeContext.Provider value={value}>
      <NavigationThemeProvider value={navTheme}>{children}</NavigationThemeProvider>
    </ThemeContext.Provider>
  );
}
