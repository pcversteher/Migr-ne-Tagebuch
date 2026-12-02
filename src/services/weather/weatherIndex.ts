// Eigener „Wetterreiz-Index“ 0–3 als Näherung, wenn kein DWD-Biowetter verfügbar ist
// (z. B. bei nachgetragenen Einträgen). Grundlage: schnelle Luftdruck- und
// Temperaturänderungen sowie starker Wind gelten als typische Wetterreize.
// Ausdrücklich keine medizinische Bewertung.

export interface StimulusInput {
  pressureDelta24h: number | null;
  temperatureDelta24h: number | null;
  wind: number | null; // km/h
}

export function stimulusIndex({ pressureDelta24h, temperatureDelta24h, wind }: StimulusInput): number | null {
  if (pressureDelta24h == null && temperatureDelta24h == null) return null;
  let score = 0;
  const dp = Math.abs(pressureDelta24h ?? 0);
  if (dp >= 8) score += 2;
  else if (dp >= 5) score += 1;
  if (Math.abs(temperatureDelta24h ?? 0) >= 6) score += 1;
  if ((wind ?? 0) >= 40) score += 1;
  return Math.min(3, score);
}

export const STIMULUS_LABEL = ['gering', 'leicht', 'mäßig', 'stark'] as const;

export type PressureClass = 'strongFall' | 'fall' | 'stable' | 'rise' | 'strongRise';

export function pressureClass(delta: number): PressureClass {
  if (delta <= -5) return 'strongFall';
  if (delta <= -2) return 'fall';
  if (delta < 2) return 'stable';
  if (delta < 5) return 'rise';
  return 'strongRise';
}

export const PRESSURE_CLASS_LABEL: Record<PressureClass, string> = {
  strongFall: 'Starker Abfall (≤ −5 hPa)',
  fall: 'Abfall (−5 bis −2 hPa)',
  stable: 'Stabil (±2 hPa)',
  rise: 'Anstieg (2 bis 5 hPa)',
  strongRise: 'Starker Anstieg (≥ 5 hPa)',
};
