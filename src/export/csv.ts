import {
  ACCOMPANYING,
  AURA_TYPES,
  EXTRA_SYMPTOMS,
  hallucinationLines,
  HEADACHE_TYPES,
  IMPAIRMENTS,
  labelOf,
  labelsOf,
  LOCATIONS,
  MED_CLASSES,
  MED_EFFECTS,
  OTHER_SYMPTOMS,
  QUALITIES,
  TRIGGERS,
} from '@/domain/labels';
import type { Dataset } from '@/domain/types';
import { dayKey, fmt } from '@/lib/dates';

// CSV mit Semikolon und Dezimalkomma (öffnet direkt in deutschem Excel), UTF-8 mit BOM.

const cell = (v: unknown): string => {
  if (v == null) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const HEADER = [
  'Typ', 'Datum', 'Uhrzeit', 'Attacke-ID', 'Kopfschmerzart', 'Stärke (0-10)', 'Ort', 'Schmerzart',
  'Stärker bei Aktivität', 'Begleiterscheinungen', 'Aura', 'Weitere Symptome', 'Beeinträchtigung',
  'Medikament', 'Klasse', 'Dosis', 'Wirkung', 'Auslöser', 'Menstruation', 'Schlaf (h)', 'Stress (0-3)',
  'Temperatur (°C)', 'Luftdruck (hPa)', 'Druckänderung 24h (hPa)', 'Biowetter Migräne', 'Wetterreiz-Index', 'Notiz',
];

/** Rohdaten als CSV; mit `period` nur Zeilen im Zeitraum (der Datensatz enthält vorne etwas Puffer). */
export function buildCsv(ds: Dataset, period?: { fromDay: string; toDay: string }): string {
  const inPeriod = (day: string) => !period || (day >= period.fromDay && day <= period.toDay);
  const rows: unknown[][] = [];
  const epById = new Map(ds.episodes.map((e) => [e.id, e]));

  for (const e of ds.entries) {
    if (!inPeriod(dayKey(e.recordedAt))) continue;
    const ep = epById.get(e.episodeId);
    const w = ds.weather.find((x) => x.targetType === 'entry' && x.targetRef === String(e.id) && x.status === 'ok');
    rows.push([
      'Verlaufseintrag', fmt.date(e.recordedAt), fmt.time(e.recordedAt), e.episodeId,
      ep ? labelOf(HEADACHE_TYPES, ep.headacheType) : '', e.intensity,
      labelsOf(LOCATIONS, e.locations), labelsOf(QUALITIES, e.qualities), e.worseWithActivity ? 'ja' : 'nein',
      [
        [...ACCOMPANYING.filter((a) => e[a.key]).map((a) => a.label), ...e.extraSymptoms.map((s) => labelOf(EXTRA_SYMPTOMS, s))].join(', '),
        ...hallucinationLines(e),
      ]
        .filter(Boolean)
        .join('; '),
      labelsOf(AURA_TYPES, e.aura), labelsOf(OTHER_SYMPTOMS, e.otherSymptoms), labelOf(IMPAIRMENTS, e.impairment),
      '', '', '', '', '', '', '', '',
      w?.temperature, w?.pressure, w?.pressureDelta24h, w?.bioText, w?.stimulusIndex, e.note,
    ]);
  }
  for (const i of ds.intakes) {
    if (!inPeriod(dayKey(i.takenAt))) continue;
    rows.push([
      'Medikament', fmt.date(i.takenAt), fmt.time(i.takenAt), i.episodeId ?? '', '', '', '', '', '', '', '', '', '',
      i.medName, labelOf(MED_CLASSES, i.medClass), i.dose, i.effect ? labelOf(MED_EFFECTS, i.effect) : '',
      '', '', '', '', '', '', '', '', '', '',
    ]);
  }
  for (const d of ds.dayLogs) {
    if (!inPeriod(d.date)) continue;
    const w = ds.weather.find((x) => x.targetType === 'day' && x.targetRef === d.date && x.status === 'ok');
    rows.push([
      'Tagebuch', fmt.date(new Date(`${d.date}T12:00:00`)), '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      labelsOf(TRIGGERS, d.triggers), d.menstruation ? 'ja' : 'nein', d.sleepHours, d.stress,
      w?.temperature, w?.pressure, w?.pressureDelta24h, w?.bioText, w?.stimulusIndex, d.note,
    ]);
  }
  rows.sort((a, b) => {
    const key = (r: unknown[]) => String(r[1]).split('.').reverse().join('') + String(r[2]);
    return key(a).localeCompare(key(b));
  });
  return '﻿' + [HEADER, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}
