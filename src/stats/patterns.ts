import { getDay } from 'date-fns';
import type { Dataset } from '@/domain/types';
import { dayKey } from '@/lib/dates';
import type { DaySummary } from './daily';
import { episodeFeatures } from './migraineCriteria';

// Muster: Wochentag und Tageszeit des Attackenbeginns, Häufung um die Menstruation.
// Menstruationsfenster nach ICHD-3 (A1.1.1): Tag −2 bis +3, Tag 1 = erster Blutungstag, es gibt keinen Tag 0.
// Nur Hinweise für das Arztgespräch – keine Diagnose.

export interface PatternRow {
  label: string;
  count: number;
  share: number;
}

export interface MenstrualPattern {
  /** Erkannte Zyklusbeginne im Zeitraum */
  cycles: number;
  /** Zyklen mit mindestens einem Kopfschmerztag im Fenster −2 … +3 */
  cyclesWithAttack: number;
  windowDays: number;
  /** Anteil Kopfschmerztage im Fenster bzw. außerhalb */
  windowRate: number | null;
  otherRate: number | null;
}

export interface PatternAnalysis {
  attacks: number;
  weekdays: PatternRow[];
  timeOfDay: PatternRow[];
  menstrual: MenstrualPattern | null;
  /** Auffälligkeiten in Worten */
  hints: string[];
}

export const WEEKDAY_LABELS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const TIME_LABELS = ['Nachts (0–6 Uhr)', 'Morgens (6–12 Uhr)', 'Nachmittags (12–18 Uhr)', 'Abends (18–24 Uhr)'];

/** Mindestanzahl Attacken, ab der Wochentag/Tageszeit bewertet werden. */
export const MIN_ATTACKS = 6;
/** Mindestanzahl Zyklen für einen Hinweis auf menstruelle Migräne. */
export const MIN_CYCLES = 2;

const rows = (labels: string[], counts: number[], total: number): PatternRow[] =>
  labels.map((label, i) => ({ label, count: counts[i], share: total ? counts[i] / total : 0 }));

function menstrualPattern(days: DaySummary[]): MenstrualPattern | null {
  // Zyklusbeginn: Menstruationstag, dessen Vortag (im Zeitraum) keiner war
  const starts: number[] = [];
  for (let i = 1; i < days.length; i++) {
    if (days[i].menstruation && !days[i - 1].menstruation) starts.push(i);
  }
  if (starts.length === 0) return null;
  const inWindow = new Set<number>();
  let cyclesWithAttack = 0;
  for (const s of starts) {
    let hit = false;
    for (let off = -2; off <= 2; off++) {
      const i = s + off;
      if (i < 0 || i >= days.length) continue;
      inWindow.add(i);
      if (days[i].headache) hit = true;
    }
    if (hit) cyclesWithAttack += 1;
  }
  let inHead = 0;
  let outHead = 0;
  days.forEach((d, i) => {
    if (!d.headache) return;
    if (inWindow.has(i)) inHead += 1;
    else outHead += 1;
  });
  const outDays = days.length - inWindow.size;
  return {
    cycles: starts.length,
    cyclesWithAttack,
    windowDays: inWindow.size,
    windowRate: inWindow.size ? inHead / inWindow.size : null,
    otherRate: outDays ? outHead / outDays : null,
  };
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

export function patternAnalysis(ds: Dataset, days: DaySummary[], fromDay: string, toDay: string): PatternAnalysis {
  const attacks = ds.episodes.filter((ep) => {
    const k = dayKey(ep.startAt);
    return k >= fromDay && k <= toDay && episodeFeatures(ep, ds.entries).maxIntensity > 0;
  });
  const wd = Array(7).fill(0);
  const tod = Array(4).fill(0);
  for (const ep of attacks) {
    const d = new Date(ep.startAt);
    wd[(getDay(d) + 6) % 7] += 1; // Montag = 0
    tod[Math.floor(d.getHours() / 6)] += 1;
  }
  const n = attacks.length;
  const weekdays = rows(WEEKDAY_LABELS, wd, n);
  const timeOfDay = rows(TIME_LABELS, tod, n);
  const menstrual = menstrualPattern(days);

  const hints: string[] = [];
  if (n >= MIN_ATTACKS) {
    const topDay = weekdays.reduce((a, b) => (b.count > a.count ? b : a));
    // Doppelt so häufig wie bei Gleichverteilung (1/7) und mindestens 3 Attacken
    if (topDay.count >= 3 && topDay.share >= 2 / 7) {
      hints.push(`Auffällig viele Attacken beginnen am ${topDay.label} (${pct(topDay.share)}).`);
    }
    const weekend = (wd[5] + wd[6]) / n;
    if (weekend >= 0.5 && topDay.label !== 'Samstag' && topDay.label !== 'Sonntag') {
      hints.push(`Die Hälfte der Attacken beginnt am Wochenende (${pct(weekend)}) – möglicher Auslöser: Entspannung nach Stress, verändertes Schlafen oder Koffein.`);
    }
    const topTime = timeOfDay.reduce((a, b) => (b.count > a.count ? b : a));
    if (topTime.share >= 0.5) hints.push(`Die meisten Attacken beginnen ${topTime.label.split(' ')[0].toLowerCase()} (${pct(topTime.share)}).`);
  }
  if (
    menstrual &&
    menstrual.cycles >= MIN_CYCLES &&
    menstrual.cyclesWithAttack / menstrual.cycles >= 2 / 3 &&
    menstrual.windowRate != null &&
    (menstrual.otherRate == null || menstrual.windowRate >= 1.5 * menstrual.otherRate)
  ) {
    hints.push(
      `Kopfschmerzen häufen sich um die Menstruation (in ${menstrual.cyclesWithAttack} von ${menstrual.cycles} Zyklen zwischen Tag −2 und +3). Das kann auf eine menstruelle Migräne hindeuten – sprich es beim Arzttermin an.`,
    );
  }
  return { attacks: n, weekdays, timeOfDay, menstrual, hints };
}
