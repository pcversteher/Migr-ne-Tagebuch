import { isStale, probablyOver, relationToOpen, suggestedEnd } from '../attackTime';

const now = new Date(2026, 11, 22, 10, 0);
const d = (day: number, h = 12) => new Date(2026, 11, day, h);

describe('Zeitliche Einordnung von Attacken', () => {
  it('nachgetragene Attacken gelten als vorbei, frische nicht', () => {
    expect(probablyOver(d(10), now)).toBe(true);
    expect(probablyOver(d(21, 23), now)).toBe(false); // seit gestern Abend
    expect(probablyOver(d(21), now, '2026-12-21')).toBe(true); // ausdrücklich für gestern nachgetragen
    expect(probablyOver(d(22, 9), now, '2026-12-22')).toBe(false);
  });
  it('schlägt bei vergessenem Beenden den letzten Eintrag statt „jetzt“ vor', () => {
    expect(isStale(d(10).toISOString(), now)).toBe(true);
    expect(suggestedEnd(d(10).toISOString(), now)).toEqual(d(10));
    expect(suggestedEnd(d(22, 8).toISOString(), now)).toEqual(now);
  });
  it('ordnet neue Einträge der laufenden Attacke zu', () => {
    const open = { startAt: d(20).toISOString(), lastAt: d(21).toISOString() };
    expect(relationToOpen(null, now)).toBe('none');
    expect(relationToOpen(open, d(19))).toBe('before');
    expect(relationToOpen(open, now)).toBe('likely');
    expect(relationToOpen({ ...open, lastAt: open.startAt }, now)).toBe('possible');
  });
});
