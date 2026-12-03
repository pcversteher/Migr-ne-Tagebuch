import { attackHref, widgetStatusLine } from '../widgetStatus';

const now = new Date(2026, 11, 3, 15, 0);
const base = { locked: false, openSince: null, recordedToday: false };

describe('Widget-Status', () => {
  it('zeigt bei App-Sperre keinen Status', () => {
    expect(widgetStatusLine({ ...base, locked: true, openSince: new Date(2026, 11, 3, 9).toISOString() }, now)).toBeNull();
  });
  it('laufende Attacke von heute, gestern und früher', () => {
    expect(widgetStatusLine({ ...base, openSince: new Date(2026, 11, 3, 14, 20).toISOString() }, now)).toBe(
      'Attacke läuft seit 14:20',
    );
    expect(widgetStatusLine({ ...base, openSince: new Date(2026, 11, 2, 22, 5).toISOString() }, now)).toBe(
      'Attacke läuft seit gestern 22:05',
    );
    expect(widgetStatusLine({ ...base, openSince: new Date(2026, 10, 30, 8, 0).toISOString() }, now)).toBe(
      'Attacke läuft seit 30.11. 08:00',
    );
  });
  it('ohne Attacke: ob heute schon etwas eingetragen ist', () => {
    expect(widgetStatusLine(base, now)).toBe('Heute noch nichts eingetragen');
    expect(widgetStatusLine({ ...base, recordedToday: true }, now)).toBe('Heute schon eingetragen');
  });
  it('ungültiges Datum führt nicht zum Fehler', () => {
    expect(widgetStatusLine({ ...base, openSince: 'kaputt' }, now)).toBe('Attacke läuft');
  });
  it('Knopf „Kopfschmerz“ führt bei laufender Attacke zur Startseite', () => {
    expect(attackHref(null)).toBe('/entry');
    expect(attackHref('2026-12-03T09:00:00.000Z')).toBe('/');
  });
});
