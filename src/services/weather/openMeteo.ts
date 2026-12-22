import { addDays, differenceInCalendarDays, format } from 'date-fns';

// Open-Meteo: kostenlos, ohne API-Schlüssel. Die Forecast-API liefert auch
// vergangene Tage (ca. 3 Monate), ältere Daten kommen aus der Archiv-API.

const HOURLY = 'temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,precipitation';

export interface HourlyResponse {
  hourly: {
    time: string[]; // lokale Zeit "yyyy-MM-ddTHH:mm"
    temperature_2m: (number | null)[];
    relative_humidity_2m: (number | null)[];
    pressure_msl: (number | null)[];
    wind_speed_10m: (number | null)[];
    precipitation: (number | null)[];
  };
}

export interface WeatherAtTime {
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  pressureDelta24h: number | null;
  temperatureDelta24h: number | null;
  wind: number | null;
  precipitation: number | null;
}

export function buildUrl(lat: number, lon: number, at: Date, now = new Date()): string {
  const start = format(addDays(at, -1), 'yyyy-MM-dd');
  const end = format(at, 'yyyy-MM-dd');
  const age = differenceInCalendarDays(now, at);
  const base = age > 85 ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
  return `${base}?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&hourly=${HOURLY}&timezone=auto&start_date=${start}&end_date=${end}&wind_speed_unit=kmh`;
}

const round1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);

/** Wert zur vollen Stunde des Zeitpunkts plus Änderung gegenüber 24 h vorher. */
export function extractAt(data: HourlyResponse, at: Date): WeatherAtTime | null {
  const key = format(at, "yyyy-MM-dd'T'HH:00");
  const h = data.hourly;
  const i = h.time.indexOf(key);
  if (i < 0) return null;
  const val = (arr: (number | null)[], idx: number) => (idx >= 0 && idx < arr.length ? arr[idx] ?? null : null);
  const delta = (arr: (number | null)[]) => {
    const now = val(arr, i);
    const before = val(arr, i - 24);
    return now == null || before == null ? null : round1(now - before);
  };
  return {
    temperature: round1(val(h.temperature_2m, i)),
    humidity: round1(val(h.relative_humidity_2m, i)),
    pressure: round1(val(h.pressure_msl, i)),
    pressureDelta24h: delta(h.pressure_msl),
    temperatureDelta24h: delta(h.temperature_2m),
    wind: round1(val(h.wind_speed_10m, i)),
    precipitation: round1(val(h.precipitation, i)),
  };
}

/** Der Wetterdienst hat geantwortet, aber mit einem Fehler (anders als bei fehlendem Netz). */
export class WeatherHttpError extends Error {
  constructor(readonly status: number) {
    super(`Open-Meteo HTTP ${status}`);
  }
  /** Die Anfrage selbst wird abgelehnt – ein erneuter Versuch hilft kaum (429 = nur zu viele Anfragen). */
  get rejected() {
    return this.status >= 400 && this.status < 500 && this.status !== 429 && this.status !== 408;
  }
}

/** Stündliche Werte für den Vortag und den Tag von `at` (auch für Vorhersagetage). */
export async function fetchHourly(lat: number, lon: number, at: Date): Promise<HourlyResponse> {
  const res = await fetch(buildUrl(lat, lon, at));
  if (!res.ok) throw new WeatherHttpError(res.status);
  return (await res.json()) as HourlyResponse;
}

export async function fetchWeatherAt(lat: number, lon: number, at: Date): Promise<WeatherAtTime | null> {
  return extractAt(await fetchHourly(lat, lon, at), at);
}

export interface Place {
  name: string;
  admin1: string | null; // Bundesland
  lat: number;
  lon: number;
}

/** Ortssuche (Open-Meteo Geocoding), z. B. für manuelle Standortwahl. */
export async function searchPlaces(query: string): Promise<Place[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=de&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
  const data = (await res.json()) as { results?: any[] };
  return (data.results ?? []).map((r) => ({
    name: [r.name, r.postcodes?.[0]].filter(Boolean).join(' '),
    admin1: r.admin1 ?? null,
    lat: r.latitude,
    lon: r.longitude,
  }));
}
