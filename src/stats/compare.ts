import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { parseDayKey } from '@/lib/dates';
import type { Summary } from './summary';

// Auswertungszeitraum und Vergleich mit dem gleich langen Zeitraum direkt davor.

export interface Period {
  fromDay: string;
  toDay: string;
}

const key = (d: Date) => format(d, 'yyyy-MM-dd');

/** Die letzten `days` Tage einschließlich heute. */
export function lastDays(days: number, today = new Date()): Period {
  return { fromDay: key(addDays(today, -(days - 1))), toDay: key(today) };
}

export function periodLength(p: Period): number {
  return differenceInCalendarDays(parseDayKey(p.toDay), parseDayKey(p.fromDay)) + 1;
}

/** Gleich langer Zeitraum unmittelbar vor `p`. */
export function previousPeriod(p: Period): Period {
  const n = periodLength(p);
  const to = addDays(parseDayKey(p.fromDay), -1);
  return { fromDay: key(addDays(to, -(n - 1))), toDay: key(to) };
}

/** Vergleich ist nur sinnvoll, wenn der Vorzeitraum vollständig nach Beginn der Aufzeichnung liegt. */
export function canCompare(p: Period, firstRecordedDay: string | null): boolean {
  return !!firstRecordedDay && firstRecordedDay <= previousPeriod(p).fromDay;
}

export interface CompareRow {
  label: string;
  now: number | null;
  before: number | null;
  /** Veränderung in Prozent (positiv = mehr), null wenn nicht berechenbar */
  change: number | null;
  /** Bei diesen Werten ist weniger besser */
  lowerIsBetter: boolean;
  decimals: number;
}

const change = (now: number | null, before: number | null) =>
  now == null || before == null || before === 0 ? null : ((now - before) / before) * 100;

export function compareSummaries(now: Summary, before: Summary): CompareRow[] {
  const row = (label: string, a: number | null, b: number | null, decimals = 0): CompareRow => ({
    label,
    now: a,
    before: b,
    change: change(a, b),
    lowerIsBetter: true,
    decimals,
  });
  return [
    row('Kopfschmerztage', now.headacheDays, before.headacheDays),
    row('Migränetage', now.migraineDays, before.migraineDays),
    row('Attacken', now.attacks, before.attacks),
    row('Tage mit Akutmedikation', now.acuteMedDays, before.acuteMedDays),
    row(
      'Tage beeinträchtigt',
      now.impairmentDays.limited + now.impairmentDays.bedridden,
      before.impairmentDays.limited + before.impairmentDays.bedridden,
    ),
    row('Ø max. Stärke', now.avgIntensity, before.avgIntensity, 1),
  ];
}

/** „12 → 8 (−33 %)“ */
export function formatCompare(r: CompareRow): string {
  const f = (v: number | null) => (v == null ? '–' : v.toFixed(r.decimals).replace('.', ','));
  const pct = r.change == null ? '' : ` (${r.change > 0 ? '+' : r.change < 0 ? '−' : '±'}${Math.abs(Math.round(r.change))} %)`;
  return `${f(r.before)} → ${f(r.now)}${pct}`;
}
