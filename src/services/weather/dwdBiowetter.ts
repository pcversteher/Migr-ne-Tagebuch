import { format } from 'date-fns';

// DWD Open Data „Gefahrenindizes für Wetterfühlige“ (Biowetter).
// Quelle: https://opendata.dwd.de/climate_environment/health/alerts/biowetter.json
// Aufbau laut DWD-Beschreibung (Stand 2019): zone[].{today_afternoon, tomorrow_morning,
// tomorrow_afternoon, dayafter_to_morning, dayafter_to_afternoon}.effect[].subeffect[]
// Nur Vorhersage (heute bis übermorgen) – deshalb wird der Wert beim Eintrag gespeichert.

export const BIOWETTER_URL = 'https://opendata.dwd.de/climate_environment/health/alerts/biowetter.json';

export const DWD_ZONES: { id: string; name: string }[] = [
  { id: 'A', name: 'Schleswig-Holstein, Hamburg, nördl. Niedersachsen, Bremen' },
  { id: 'B', name: 'Mecklenburg-Vorpommern' },
  { id: 'C', name: 'Südwestliches Niedersachsen, Nordrhein-Westfalen' },
  { id: 'D', name: 'Östliches und südliches Niedersachsen' },
  { id: 'E', name: 'Berlin, Brandenburg, nördl. Sachsen-Anhalt' },
  { id: 'F', name: 'Hessen, Rheinland-Pfalz, Saarland' },
  { id: 'G', name: 'Südl. Sachsen-Anhalt, Thüringen, Sachsen' },
  { id: 'H', name: 'Baden' },
  { id: 'I', name: 'Württemberg, Franken ohne östl. Oberfranken' },
  { id: 'J', name: 'Niederbayern, Oberpfalz, östl. Oberfranken' },
  { id: 'K', name: 'Schwaben, Oberbayern' },
];

/** Vorschlag für die DWD-Zone anhand des Bundeslandes (bei geteilten Ländern bitte in den Einstellungen prüfen). */
export function suggestZone(bundesland: string | null | undefined): string | null {
  if (!bundesland) return null;
  const b = bundesland.toLowerCase();
  const map: [string, string][] = [
    ['schleswig', 'A'],
    ['hamburg', 'A'],
    ['bremen', 'A'],
    ['mecklenburg', 'B'],
    ['nordrhein', 'C'],
    // Das Betriebssystem liefert den Namen in der Gerätesprache, z. B. auf Englisch
    ['north rhine', 'C'],
    ['lower saxony', 'D'],
    ['saxony-anhalt', 'G'],
    ['hesse', 'F'],
    ['rhineland', 'F'],
    ['niedersachsen', 'D'],
    ['berlin', 'E'],
    ['brandenburg', 'E'],
    ['sachsen-anhalt', 'G'],
    ['hessen', 'F'],
    ['rheinland', 'F'],
    ['saarland', 'F'],
    ['thüringen', 'G'],
    ['thuringia', 'G'],
    ['sachsen', 'G'],
    ['saxony', 'G'],
    ['baden', 'I'],
    ['bayern', 'K'],
    ['bavaria', 'K'],
  ];
  return map.find(([k]) => b.includes(k))?.[1] ?? null;
}

const SPLIT_STATES = ['niedersachsen', 'lower saxony', 'sachsen-anhalt', 'saxony-anhalt', 'baden', 'bayern', 'bavaria'];

/** Verteilt sich das Bundesland auf mehrere DWD-Regionen (Vorschlag bitte prüfen)? */
export function isSplitState(bundesland: string | null | undefined): boolean {
  const b = bundesland?.toLowerCase() ?? '';
  return SPLIT_STATES.some((s) => b.includes(s));
}

interface DwdItem {
  name: string;
  value: string;
  subeffect?: DwdItem[];
}
interface DwdPeriod {
  date: string;
  name: string;
  value: string;
  effect?: DwdItem[] | string;
}
export interface DwdFile {
  last_update: string;
  zone: ({ id: string; name: string } & Record<string, DwdPeriod | string>)[];
}

export interface BioResult {
  level: number; // -1 positiv, 0 kein Einfluss, 1 gering, 2 hoch
  text: string;
  zone: string;
}

export function levelFromText(text: string): number {
  const t = text.toLowerCase();
  if (t.includes('hoh') || t.includes('hoch') || t.includes('stark')) return 2;
  if (t.includes('gering')) return 1;
  if (t.includes('positiv')) return -1;
  return 0;
}

export const BIO_LEVEL_LABEL: Record<string, string> = {
  '-1': 'positiver Einfluss',
  '0': 'kein Einfluss',
  '1': 'geringe Gefährdung',
  '2': 'hohe Gefährdung',
};

const MIGRAINE_KEY = 'kopfschmerz- bzw. migräneanfälligkeit';
const GENERAL_KEY = 'wettereinfluss auf das allgemeine befinden';

/**
 * Liefert die Migräne-/Kopfschmerzanfälligkeit für Zone und Zeitpunkt
 * (1. Tageshälfte < 12 Uhr, sonst 2. Tageshälfte). Fehlt die genaue Tageshälfte
 * (z. B. „heute vormittag“ wird nicht veröffentlicht), wird die andere Hälfte desselben Tages genommen.
 */
export function extractBio(file: DwdFile, zoneId: string, at: Date): BioResult | null {
  const zone = file.zone.find((z) => z.id === zoneId);
  if (!zone) return null;
  const date = format(at, 'yyyy-MM-dd');
  const wantMorning = at.getHours() < 12;
  const periods = Object.values(zone).filter(
    (v): v is DwdPeriod => typeof v === 'object' && v !== null && 'date' in v,
  );
  const sameDay = periods.filter((p) => p.date === date);
  if (sameDay.length === 0) return null;
  const exact = sameDay.find((p) => p.name.startsWith(wantMorning ? '1.' : '2.'));
  const period = exact ?? sameDay[0];
  if (!Array.isArray(period.effect)) return null;
  const general = period.effect.find((e) => e.name.toLowerCase() === GENERAL_KEY);
  const sub = general?.subeffect?.find((s) => s.name.toLowerCase() === MIGRAINE_KEY);
  const text = (sub?.value ?? general?.value ?? '').trim();
  if (!text) return null;
  return { level: levelFromText(text), text, zone: zoneId };
}

let cache: { at: number; file: DwdFile } | null = null;

export async function fetchBiowetter(zoneId: string, at: Date): Promise<BioResult | null> {
  if (!cache || Date.now() - cache.at > 60 * 60 * 1000) {
    const res = await fetch(BIOWETTER_URL);
    if (!res.ok) throw new Error(`DWD HTTP ${res.status}`);
    cache = { at: Date.now(), file: (await res.json()) as DwdFile };
  }
  return extractBio(cache.file, zoneId, at);
}
