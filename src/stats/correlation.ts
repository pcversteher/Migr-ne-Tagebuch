import { TRIGGERS } from '@/domain/labels';
import type { Trigger } from '@/domain/types';
import { BIO_LEVEL_LABEL } from '@/services/weather/dwdBiowetter';
import { PRESSURE_CLASS_LABEL, pressureClass, STIMULUS_LABEL, type PressureClass } from '@/services/weather/weatherIndex';
import type { DaySummary } from './daily';

// Einfache Gegenüberstellungen „Kopfschmerzrate an Tagen mit X vs. ohne X“.
// Kein Kausalnachweis – bei wenigen Tagen (n < 5) sind die Zahlen kaum aussagekräftig.

export interface Bucket {
  key: string;
  label: string;
  days: number;
  headacheDays: number;
  rate: number | null;
}

const bucket = (key: string, label: string, list: DaySummary[]): Bucket => {
  const h = list.filter((d) => d.headache).length;
  return { key, label, days: list.length, headacheDays: h, rate: list.length ? h / list.length : null };
};

export interface TriggerRow {
  trigger: Trigger | 'menstruation';
  label: string;
  with: Bucket;
  without: Bucket;
  /** Kopfschmerz am selben oder am Folgetag */
  withNextDayRate: number | null;
}

export function triggerAnalysis(days: DaySummary[]): TriggerRow[] {
  const logged = days.filter((d) => d.hasLog);
  const byDate = new Map(days.map((d, i) => [d.date, i]));
  const nextDayRate = (list: DaySummary[]) => {
    if (!list.length) return null;
    const hits = list.filter((d) => {
      const i = byDate.get(d.date)!;
      return d.headache || days[i + 1]?.headache === true;
    }).length;
    return hits / list.length;
  };
  const rows: TriggerRow[] = [];
  const keys: { trigger: Trigger | 'menstruation'; label: string; has: (d: DaySummary) => boolean }[] = [
    ...TRIGGERS.map((t) => ({ trigger: t.value, label: t.label, has: (d: DaySummary) => d.triggers.includes(t.value) })),
    { trigger: 'menstruation', label: 'Menstruation', has: (d: DaySummary) => d.menstruation },
  ];
  for (const k of keys) {
    const w = logged.filter(k.has);
    if (w.length === 0) continue;
    const wo = logged.filter((d) => !k.has(d));
    rows.push({
      trigger: k.trigger,
      label: k.label,
      with: bucket('with', 'mit', w),
      without: bucket('without', 'ohne', wo),
      withNextDayRate: nextDayRate(w),
    });
  }
  return rows.sort((a, b) => (b.with.rate ?? 0) - (a.with.rate ?? 0));
}

export interface WeatherAnalysis {
  pressure: Bucket[];
  biowetter: Bucket[];
  stimulus: Bucket[];
  temperatureJump: Bucket[];
  daysWithWeather: number;
}

export function weatherAnalysis(days: DaySummary[]): WeatherAnalysis {
  const withW = days.filter((d) => d.weather);
  const order: PressureClass[] = ['strongFall', 'fall', 'stable', 'rise', 'strongRise'];
  const pressure = order.map((c) =>
    bucket(
      c,
      PRESSURE_CLASS_LABEL[c],
      withW.filter((d) => d.weather!.pressureDelta24h != null && pressureClass(d.weather!.pressureDelta24h) === c),
    ),
  );
  const biowetter = [-1, 0, 1, 2]
    .map((lvl) => bucket(String(lvl), BIO_LEVEL_LABEL[String(lvl)], withW.filter((d) => d.weather!.bioLevel === lvl)))
    .filter((b) => b.days > 0);
  const stimulus = [0, 1, 2, 3].map((lvl) =>
    bucket(String(lvl), `Wetterreiz ${STIMULUS_LABEL[lvl]}`, withW.filter((d) => d.weather!.stimulusIndex === lvl)),
  );
  const jump = (d: DaySummary) => Math.abs(d.weather!.temperatureDelta24h ?? 0) >= 6;
  const temperatureJump = [
    bucket('yes', 'Temperatursprung ≥ 6 °C', withW.filter((d) => d.weather!.temperatureDelta24h != null && jump(d))),
    bucket('no', 'Kein Temperatursprung', withW.filter((d) => d.weather!.temperatureDelta24h != null && !jump(d))),
  ];
  return { pressure, biowetter, stimulus, temperatureJump, daysWithWeather: withW.length };
}
