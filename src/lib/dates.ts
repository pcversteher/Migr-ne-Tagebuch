import { addDays, differenceInMinutes, format, parse } from 'date-fns';
import { de } from 'date-fns/locale';

/** Lokaler Kalendertag "yyyy-MM-dd" eines Zeitpunkts. */
export function dayKey(value: Date | string): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return format(d, 'yyyy-MM-dd');
}

export function parseDayKey(key: string): Date {
  return parse(key, 'yyyy-MM-dd', new Date());
}

/** Alle Tagesschlüssel von start bis end (jeweils inklusive). */
export function eachDayKey(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  let d = parseDayKey(startKey);
  const end = parseDayKey(endKey);
  while (d <= end) {
    out.push(dayKey(d));
    d = addDays(d, 1);
  }
  return out;
}

export function monthKey(dayKeyValue: string): string {
  return dayKeyValue.slice(0, 7);
}

export function minutesBetween(startIso: string, endIso: string): number {
  return Math.max(0, differenceInMinutes(new Date(endIso), new Date(startIso)));
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d} T ${rh} h` : `${d} T`;
}

export const fmt = {
  time: (iso: string) => format(new Date(iso), 'HH:mm'),
  date: (iso: string | Date) => format(typeof iso === 'string' ? new Date(iso) : iso, 'dd.MM.yyyy'),
  dateTime: (iso: string) => format(new Date(iso), 'dd.MM.yyyy HH:mm'),
  dayLong: (key: string) => format(parseDayKey(key), 'EEEE, d. MMMM yyyy', { locale: de }),
  dayShort: (key: string) => format(parseDayKey(key), 'EE dd.MM.', { locale: de }),
  month: (key: string) => format(parseDayKey(`${key.slice(0, 7)}-01`), 'MMMM yyyy', { locale: de }),
};
