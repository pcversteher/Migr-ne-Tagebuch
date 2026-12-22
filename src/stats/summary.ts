import {
  ACCOMPANYING,
  ACOUSTIC_HALLUCINATIONS,
  AURA_TYPES,
  EXTRA_SYMPTOMS,
  LOCATIONS,
  QUALITIES,
  VISUAL_HALLUCINATIONS,
  type Option,
} from '@/domain/labels';
import type { Dataset, IntakeWithMed, SymptomEntry } from '@/domain/types';
import { dayKey, monthKey } from '@/lib/dates';
import { triggerAnalysis, weatherAnalysis, type TriggerRow, type WeatherAnalysis } from './correlation';
import { buildDays, type DaySummary } from './daily';
import {
  ACUTE_CLASSES,
  effectiveness,
  medicationByMonth,
  overuseWarnings,
  type MedEffectiveness,
  type MonthMedication,
  type OveruseWarning,
} from './medication';
import { episodeFeatures } from './migraineCriteria';
import { patternAnalysis, type PatternAnalysis } from './patterns';

export interface CountRow {
  key: string;
  label: string;
  count: number;
  share: number; // Anteil an Attacken
}

export interface MonthRow {
  month: string;
  days: number;
  headacheDays: number;
  migraineDays: number;
  acuteMedDays: number;
}

export interface Summary {
  fromDay: string;
  toDay: string;
  days: DaySummary[];
  totalDays: number;
  headacheDays: number;
  migraineDays: number;
  migraineLikeDays: number;
  attacks: number;
  avgIntensity: number | null;
  maxIntensity: number;
  avgDurationMin: number | null;
  maxDurationMin: number | null;
  activityWorseShare: number | null;
  migraineFeatureAttacks: number;
  locations: CountRow[];
  qualities: CountRow[];
  accompanying: CountRow[];
  aura: CountRow[];
  visualDetails: CountRow[];
  acousticDetails: CountRow[];
  impairmentDays: { limited: number; bedridden: number };
  acuteMedDays: number;
  months: MonthRow[];
  medicationMonths: MonthMedication[];
  overuse: OveruseWarning[];
  effectiveness: MedEffectiveness[];
  triggers: TriggerRow[];
  weather: WeatherAnalysis;
  patterns: PatternAnalysis;
}

function countBy<T extends string>(
  options: Option<T>[],
  attackEntries: SymptomEntry[][],
  pick: (e: SymptomEntry) => T[],
): CountRow[] {
  const n = attackEntries.length;
  return options
    .map((o) => {
      const count = attackEntries.filter((es) => es.some((e) => pick(e).includes(o.value))).length;
      return { key: o.value, label: o.label, count, share: n ? count / n : 0 };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * Auswertung für [fromDay, toDay]. Der Übergebrauch gilt je Kalendermonat – `monthIntakes` sollte
 * deshalb die Einnahmen der ganzen Monate enthalten, die der Zeitraum berührt.
 */
export function computeSummary(
  ds: Dataset,
  fromDay: string,
  toDay: string,
  monthIntakes: IntakeWithMed[] = ds.intakes,
): Summary {
  // Der Datensatz enthält vorne etwas Puffer; gezählt werden nur Einnahmen im Zeitraum
  const intakes = ds.intakes.filter((i) => {
    const k = dayKey(i.takenAt);
    return k >= fromDay && k <= toDay;
  });
  const wholeMonths = monthIntakes.filter((i) => {
    const m = monthKey(dayKey(i.takenAt));
    return m >= monthKey(fromDay) && m <= monthKey(toDay);
  });
  const days = buildDays(ds, fromDay, toDay);

  // Attacken = Episoden mit Schmerz, die im Zeitraum beginnen
  const attacks = ds.episodes.filter((ep) => {
    const k = dayKey(ep.startAt);
    return k >= fromDay && k <= toDay;
  });
  const features = attacks.map((ep) => ({ ep, f: episodeFeatures(ep, ds.entries) })).filter((x) => x.f.maxIntensity > 0);
  const attackEntries = features.map(({ ep }) => ds.entries.filter((e) => e.episodeId === ep.id));
  const durations = features.map((x) => x.f.durationMin).filter((d): d is number => d != null);

  const share = (count: number) => (attackEntries.length ? count / attackEntries.length : 0);
  const anyEntry = (f: (e: SymptomEntry) => boolean) => attackEntries.filter((es) => es.some(f)).length;
  const accompanying: CountRow[] = [
    ...ACCOMPANYING.map(({ key, label }) => ({ key, label, count: anyEntry((e) => e[key]) })),
    ...EXTRA_SYMPTOMS.map((o) => ({ key: o.value, label: o.label, count: anyEntry((e) => e.extraSymptoms.includes(o.value)) })),
    { key: 'visualHallucination', label: 'Visuelle Halluzinationen', count: anyEntry((e) => e.visualHallucination) },
    { key: 'acousticHallucination', label: 'Akustische Halluzinationen', count: anyEntry((e) => e.acousticHallucination) },
  ]
    .map((r) => ({ ...r, share: share(r.count) }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  const months = new Map<string, MonthRow>();
  for (const d of days) {
    const m = monthKey(d.date);
    if (!months.has(m)) months.set(m, { month: m, days: 0, headacheDays: 0, migraineDays: 0, acuteMedDays: 0 });
    const row = months.get(m)!;
    row.days += 1;
    if (d.headache) row.headacheDays += 1;
    if (d.migraine) row.migraineDays += 1;
    if (d.medClasses.some((c) => ACUTE_CLASSES.includes(c))) row.acuteMedDays += 1;
  }

  const withActivityInfo = attackEntries.length;
  const activityWorse = attackEntries.filter((es) => es.some((e) => e.worseWithActivity)).length;

  return {
    fromDay,
    toDay,
    days,
    totalDays: days.length,
    headacheDays: days.filter((d) => d.headache).length,
    migraineDays: days.filter((d) => d.migraine).length,
    migraineLikeDays: days.filter((d) => d.migraineLike).length,
    attacks: features.length,
    avgIntensity: mean(features.map((x) => x.f.maxIntensity)),
    maxIntensity: features.reduce((m, x) => Math.max(m, x.f.maxIntensity), 0),
    avgDurationMin: mean(durations),
    maxDurationMin: durations.length ? Math.max(...durations) : null,
    activityWorseShare: withActivityInfo ? activityWorse / withActivityInfo : null,
    migraineFeatureAttacks: features.filter((x) => x.f.meetsMigraineFeatures).length,
    locations: countBy(LOCATIONS, attackEntries, (e) => e.locations),
    qualities: countBy(QUALITIES, attackEntries, (e) => e.qualities),
    accompanying,
    aura: countBy(AURA_TYPES, attackEntries, (e) => e.aura),
    visualDetails: countBy(VISUAL_HALLUCINATIONS, attackEntries, (e) => (e.visualHallucination ? e.visualDetails : [])),
    acousticDetails: countBy(ACOUSTIC_HALLUCINATIONS, attackEntries, (e) => (e.acousticHallucination ? e.acousticDetails : [])),
    impairmentDays: {
      limited: days.filter((d) => d.impairment === 'limited').length,
      bedridden: days.filter((d) => d.impairment === 'bedridden').length,
    },
    acuteMedDays: days.filter((d) => d.medClasses.some((c) => ACUTE_CLASSES.includes(c))).length,
    months: [...months.values()],
    medicationMonths: medicationByMonth(intakes),
    overuse: overuseWarnings(wholeMonths),
    effectiveness: effectiveness(intakes),
    triggers: triggerAnalysis(days),
    weather: weatherAnalysis(days),
    patterns: patternAnalysis(ds, days, fromDay, toDay),
  };
}
