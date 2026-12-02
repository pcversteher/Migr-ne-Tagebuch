export const colors = {
  bg: '#F5F6F8',
  card: '#FFFFFF',
  text: '#1D2433',
  muted: '#6B7385',
  border: '#E1E4EA',
  primary: '#4B4FC4',
  primarySoft: '#E7E8FA',
  danger: '#C2413A',
  warning: '#B7791F',
  warningSoft: '#FDF3E1',
  success: '#2F855A',
  // Schmerzstärke: schmerzfrei → stark
  pain: ['#E8F3EC', '#FCE9B8', '#F6C177', '#E9875B', '#C2413A'],
};

/** Farbe für eine Schmerzstärke 0–10. */
export function painColor(intensity: number): string {
  if (intensity <= 0) return colors.pain[0];
  if (intensity <= 3) return colors.pain[1];
  if (intensity <= 5) return colors.pain[2];
  if (intensity <= 7) return colors.pain[3];
  return colors.pain[4];
}

export function painTextColor(intensity: number): string {
  return intensity >= 6 ? '#FFFFFF' : colors.text;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
