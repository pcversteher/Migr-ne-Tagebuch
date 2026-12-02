export const lightColors = {
  bg: '#F5F6F8',
  card: '#FFFFFF',
  input: '#FFFFFF',
  text: '#1D2433',
  muted: '#6B7385',
  border: '#E1E4EA',
  primary: '#4B4FC4',
  onPrimary: '#FFFFFF',
  primarySoft: '#E7E8FA',
  danger: '#C2413A',
  warning: '#B7791F',
  warningSoft: '#FDF3E1',
  warningBorder: '#F3D9A4',
  success: '#2F855A',
  // Schmerzstärke: schmerzfrei → stark
  pain: ['#E8F3EC', '#FCE9B8', '#F6C177', '#E9875B', '#C2413A'],
};

export type Palette = typeof lightColors;

export const darkColors: Palette = {
  bg: '#111318',
  card: '#1B1E26',
  input: '#151820',
  text: '#E6E8EE',
  muted: '#9AA1B2',
  border: '#2E333E',
  primary: '#7C80EC',
  onPrimary: '#FFFFFF',
  primarySoft: '#2A2D52',
  danger: '#E5675F',
  warning: '#E0A84A',
  warningSoft: '#33291A',
  warningBorder: '#5C4A22',
  success: '#55B685',
  // Stufen 1–10 bleiben gleich (gut unterscheidbar), „schmerzfrei“ wird dunkel
  pain: ['#1F3A2B', '#FCE9B8', '#F6C177', '#E9875B', '#C2413A'],
};

/** Farbe für eine Schmerzstärke 0–10. */
export function painColor(intensity: number, c: Palette): string {
  if (intensity <= 0) return c.pain[0];
  if (intensity <= 3) return c.pain[1];
  if (intensity <= 5) return c.pain[2];
  if (intensity <= 7) return c.pain[3];
  return c.pain[4];
}

/** Schriftfarbe auf painColor(): Stufen 1–5 sind in beiden Ansichten hell hinterlegt. */
export function painTextColor(intensity: number, c: Palette): string {
  if (intensity >= 6) return '#FFFFFF';
  if (intensity >= 1) return lightColors.text;
  return c.text;
}

/** Vom Nutzer gewählte Ansicht; „system“ folgt der Einstellung des Handys. */
export type ThemeMode = 'light' | 'dark' | 'system';

/** Gespeicherte Einstellung; ältere Versionen kannten nur { dark: boolean }. */
export interface StoredAppearance {
  mode?: ThemeMode;
  dark?: boolean;
  /** Während einer laufenden Attacke automatisch dunkel (Lichtempfindlichkeit) */
  darkDuringAttack?: boolean;
}

/** Eine offene Attacke gilt für die Darstellung nur so lange als laufend (vergessenes Beenden). */
export const ATTACK_DARK_MAX_HOURS = 72;

/** Läuft gerade eine Attacke, die die dunkle Ansicht auslösen soll? */
export function attackActive(openStartAt: string | null, now = new Date()): boolean {
  if (!openStartAt) return false;
  const age = now.getTime() - new Date(openStartAt).getTime();
  return age >= 0 && age <= ATTACK_DARK_MAX_HOURS * 3600_000;
}

/** Tatsächlich angezeigte Ansicht. */
export function effectiveDark(mode: ThemeMode, systemDark: boolean, darkDuringAttack: boolean, attack: boolean): boolean {
  if (darkDuringAttack && attack) return true;
  return mode === 'system' ? systemDark : mode === 'dark';
}

export function parseThemeMode(s: StoredAppearance | null | undefined): ThemeMode {
  if (s?.mode === 'light' || s?.mode === 'dark' || s?.mode === 'system') return s.mode;
  if (typeof s?.dark === 'boolean') return s.dark ? 'dark' : 'light';
  return 'light';
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
