import type {
  Dataset,
  Episode,
  Impairment,
  MedicationClass,
  MedicationEffect,
  SymptomEntry,
  Trigger,
  WeatherSnapshot,
} from '@/domain/types';
import { dayKey, eachDayKey } from '@/lib/dates';
import { episodeFeatures } from './migraineCriteria';

export interface DayWeather {
  pressure: number | null;
  pressureDelta24h: number | null;
  temperature: number | null;
  temperatureDelta24h: number | null;
  bioLevel: number | null;
  stimulusIndex: number | null;
}

export interface DaySummary {
  date: string;
  headache: boolean;
  maxIntensity: number;
  /** Episode als Migräne eingeordnet */
  migraine: boolean;
  /** Episode erfüllt Migräne-Merkmale (ICHD-3 C+D), unabhängig von der Einordnung */
  migraineLike: boolean;
  episodeIds: number[];
  entryCount: number;
  impairment: Impairment;
  medNames: string[];
  medClasses: MedicationClass[];
  effects: MedicationEffect[];
  hasLog: boolean;
  triggers: Trigger[];
  menstruation: boolean;
  weather: DayWeather | null;
}

const IMPAIRMENT_RANK: Record<Impairment, number> = { none: 0, limited: 1, bedridden: 2 };

/** Letzter bekannter Zeitpunkt einer Episode (Ende, sonst letzter Eintrag, sonst Beginn). */
export function episodeLastIso(ep: Episode, entries: SymptomEntry[]): string {
  if (ep.endAt) return ep.endAt;
  const own = entries.filter((e) => e.episodeId === ep.id).map((e) => e.recordedAt);
  return own.reduce((m, v) => (v > m ? v : m), ep.startAt);
}

/** Alle Kalendertage, die eine Episode berührt (z. B. über Mitternacht). */
export function episodeDays(ep: Episode, entries: SymptomEntry[]): string[] {
  return eachDayKey(dayKey(ep.startAt), dayKey(episodeLastIso(ep, entries)));
}

function pickWeather(date: string, dayEntries: SymptomEntry[], weather: WeatherSnapshot[]): DayWeather | null {
  const ok = weather.filter((w) => w.status === 'ok');
  const ids = new Set(dayEntries.map((e) => String(e.id)));
  const w =
    ok.find((x) => x.targetType === 'day' && x.targetRef === date) ??
    ok.find((x) => x.targetType === 'entry' && ids.has(x.targetRef));
  if (!w) return null;
  return {
    pressure: w.pressure,
    pressureDelta24h: w.pressureDelta24h,
    temperature: w.temperature,
    temperatureDelta24h: w.temperatureDelta24h,
    bioLevel: w.bioLevel,
    stimulusIndex: w.stimulusIndex,
  };
}

export function buildDays(ds: Dataset, fromDay: string, toDay: string): DaySummary[] {
  const days = new Map<string, DaySummary>();
  for (const date of eachDayKey(fromDay, toDay)) {
    days.set(date, {
      date,
      headache: false,
      maxIntensity: 0,
      migraine: false,
      migraineLike: false,
      episodeIds: [],
      entryCount: 0,
      impairment: 'none',
      medNames: [],
      medClasses: [],
      effects: [],
      hasLog: false,
      triggers: [],
      menstruation: false,
      weather: null,
    });
  }

  const entriesByDay = new Map<string, SymptomEntry[]>();
  for (const e of ds.entries) {
    const k = dayKey(e.recordedAt);
    if (!entriesByDay.has(k)) entriesByDay.set(k, []);
    entriesByDay.get(k)!.push(e);
  }

  for (const ep of ds.episodes) {
    const f = episodeFeatures(ep, ds.entries);
    if (f.maxIntensity <= 0) continue;
    for (const date of episodeDays(ep, ds.entries)) {
      const d = days.get(date);
      if (!d) continue;
      const own = (entriesByDay.get(date) ?? []).filter((e) => e.episodeId === ep.id);
      const dayMax = own.length ? Math.max(...own.map((e) => e.intensity)) : f.maxIntensity;
      d.maxIntensity = Math.max(d.maxIntensity, dayMax);
      // Migränetage sind immer auch Kopfschmerztage: Tage nur mit Stärke 0 zählen bei beiden nicht
      if (dayMax > 0) {
        d.headache = true;
        d.migraine = d.migraine || ep.headacheType === 'migraine';
        d.migraineLike = d.migraineLike || f.meetsMigraineFeatures;
      }
      d.episodeIds.push(ep.id);
    }
  }

  for (const [date, list] of entriesByDay) {
    const d = days.get(date);
    if (!d) continue;
    d.entryCount = list.length;
    for (const e of list) {
      if (IMPAIRMENT_RANK[e.impairment] > IMPAIRMENT_RANK[d.impairment]) d.impairment = e.impairment;
    }
  }

  for (const i of ds.intakes) {
    const d = days.get(dayKey(i.takenAt));
    if (!d) continue;
    if (!d.medNames.includes(i.medName)) d.medNames.push(i.medName);
    if (!d.medClasses.includes(i.medClass)) d.medClasses.push(i.medClass);
    if (i.effect) d.effects.push(i.effect);
  }

  for (const log of ds.dayLogs) {
    const d = days.get(log.date);
    if (!d) continue;
    d.hasLog = true;
    d.triggers = log.triggers;
    d.menstruation = log.menstruation;
  }

  for (const d of days.values()) {
    d.weather = pickWeather(d.date, entriesByDay.get(d.date) ?? [], ds.weather);
  }

  return [...days.values()];
}
