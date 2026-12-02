import { addDays, format } from 'date-fns';
import type { HourlyResponse } from './openMeteo';
import { stimulusIndex } from './weatherIndex';

// Vorwarnung für morgen: Wetterreiz aus der Open-Meteo-Vorhersage (Luftdruck- und
// Temperatursprung gegenüber heute, Wind) und DWD-Biowetter für morgen.
// Reine Funktionen – Abruf und Benachrichtigung siehe services/weatherWarning.ts.

export interface ForecastStimulus {
  /** Größte Luftdruckänderung gegenüber derselben Stunde heute (hPa, mit Vorzeichen) */
  pressureDelta: number | null;
  /** Größter Temperatursprung gegenüber derselben Stunde heute (°C, mit Vorzeichen) */
  temperatureDelta: number | null;
  maxWind: number | null;
  /** Wetterreiz-Index 0–3 */
  index: number | null;
}

const largestAbs = (xs: number[]) => (xs.length ? xs.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m)) : null);

/** Wetterreiz für den Tag `day` ("yyyy-MM-dd"); die Daten müssen den Vortag enthalten. */
export function forecastStimulus(data: HourlyResponse, day: string): ForecastStimulus {
  const h = data.hourly;
  const dp: number[] = [];
  const dt: number[] = [];
  const wind: number[] = [];
  h.time.forEach((t, i) => {
    if (!t.startsWith(day)) return;
    const hour = Number(t.slice(11, 13));
    if (hour < 6 || hour > 22) return; // nachts zählt wenig, Werte am Tag sind entscheidend
    const p = h.pressure_msl[i];
    const p0 = i >= 24 ? h.pressure_msl[i - 24] : null;
    if (p != null && p0 != null) dp.push(p - p0);
    const tt = h.temperature_2m[i];
    const t0 = i >= 24 ? h.temperature_2m[i - 24] : null;
    if (tt != null && t0 != null) dt.push(tt - t0);
    const w = h.wind_speed_10m[i];
    if (w != null) wind.push(w);
  });
  const pressureDelta = largestAbs(dp);
  const temperatureDelta = largestAbs(dt);
  const maxWind = wind.length ? Math.max(...wind) : null;
  const round = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);
  return {
    pressureDelta: round(pressureDelta),
    temperatureDelta: round(temperatureDelta),
    maxWind: round(maxWind),
    index: stimulusIndex({ pressureDelta24h: pressureDelta, temperatureDelta24h: temperatureDelta, wind: maxWind }),
  };
}

export type RiskLevel = 'low' | 'moderate' | 'high';

/** Einordnung aus Wetterreiz-Index (0–3) und DWD-Biowetter (-1 … 2). */
export function riskLevel(stimulus: number | null, bioLevel: number | null): RiskLevel {
  if ((bioLevel ?? -9) >= 2 || (stimulus ?? 0) >= 2) return 'high';
  if ((bioLevel ?? -9) === 1 || (stimulus ?? 0) === 1) return 'moderate';
  return 'low';
}

export function shouldWarn(level: RiskLevel, threshold: 'moderate' | 'high'): boolean {
  return threshold === 'moderate' ? level !== 'low' : level === 'high';
}

/** Gründe in Worten, z. B. „Luftdruck fällt um 8 hPa · DWD-Biowetter: hohe Gefährdung“. */
export function riskReasons(s: ForecastStimulus, bioText: string | null): string[] {
  const out: string[] = [];
  if (s.pressureDelta != null && Math.abs(s.pressureDelta) >= 5) {
    out.push(`Luftdruck ${s.pressureDelta < 0 ? 'fällt' : 'steigt'} um ${Math.round(Math.abs(s.pressureDelta))} hPa`);
  }
  if (s.temperatureDelta != null && Math.abs(s.temperatureDelta) >= 6) {
    out.push(`Temperatur ${s.temperatureDelta < 0 ? 'fällt' : 'steigt'} um ${Math.round(Math.abs(s.temperatureDelta))} °C`);
  }
  if (s.maxWind != null && s.maxWind >= 40) out.push(`Wind bis ${Math.round(s.maxWind)} km/h`);
  if (bioText) out.push(`DWD-Biowetter: ${bioText}`);
  return out;
}

export interface WarningPlan {
  /** Tag, für den gewarnt wird ("yyyy-MM-dd") */
  forDay: string;
  /** Zeitpunkt der Benachrichtigung */
  notifyAt: Date;
}

/** Spätester Zeitpunkt, zu dem eine Warnung für morgen noch sinnvoll ist. */
export const LATEST_WARNING_HOUR = 22;

/**
 * Wann die Warnung für morgen kommen soll: heute zur gewählten Stunde. Ist die Stunde schon vorbei,
 * sofort (bis 22 Uhr) – außer für morgen wurde bereits gewarnt.
 */
export function planWarning(now: Date, hour: number, alreadyNotifiedFor: string | null): WarningPlan | null {
  const forDay = format(addDays(now, 1), 'yyyy-MM-dd');
  if (alreadyNotifiedFor === forDay) return null;
  const at = new Date(now);
  at.setHours(hour, 0, 0, 0);
  if (at > now) return { forDay, notifyAt: at };
  if (now.getHours() >= LATEST_WARNING_HOUR) return null;
  return { forDay, notifyAt: new Date(now.getTime() + 60_000) };
}
