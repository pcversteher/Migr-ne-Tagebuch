import { addDays, format } from 'date-fns';
import type { Prophylaxis } from '@/domain/types';
import { parseDayKey } from '@/lib/dates';
import type { DaySummary } from '../daily';
import { evaluateProphylaxis, neededFrom } from '../prophylaxis';

const k = (start: string, offset: number) => format(addDays(parseDayKey(start), offset), 'yyyy-MM-dd');

function day(date: string, headache: boolean, migraine = headache): DaySummary {
  return {
    date,
    headache,
    maxIntensity: headache ? 6 : 0,
    migraine,
    migraineLike: migraine,
    episodeIds: [],
    entryCount: 0,
    impairment: 'none',
    medNames: [],
    medClasses: headache ? ['triptan'] : [],
    effects: [],
    hasLog: false,
    triggers: [],
    menstruation: false,
    weather: null,
  };
}

/** Tage von start-90 bis start+150; vor Beginn jeder 3. Tag Migräne, danach jeder 10. */
function series(start: string, before: number, after: number): DaySummary[] {
  const out: DaySummary[] = [];
  for (let i = -90; i <= 150; i++) {
    const every = i < 0 ? before : after;
    out.push(day(k(start, i), i % every === 0));
  }
  return out;
}

const p = (startDate: string, endDate: string | null = null): Prophylaxis => ({
  id: 1,
  name: 'Metoprolol',
  drugClass: 'betablocker',
  dose: '50 mg',
  startDate,
  endDate,
  stopReason: null,
  sideEffects: '',
  note: '',
});

describe('Prophylaxe-Bewertung', () => {
  const start = '2026-06-01';

  it('erkennt einen Responder (≥ 50 % weniger Migränetage)', () => {
    const r = evaluateProphylaxis(p(start), series(start, 3, 10), null, k(start, 150));
    expect(r.status).toBe('ok');
    expect(r.baseline!.days).toBe(90);
    expect(r.baseline!.perMonth.migraine).toBeCloseTo(10, 0);
    expect(r.treatment!.days).toBe(90);
    expect(r.treatment!.from).toBe(k(start, 61));
    expect(r.treatment!.perMonth.migraine).toBeCloseTo(3, 0);
    expect(r.migraineReduction!).toBeGreaterThan(60);
    expect(r.responder).toBe(true);
  });

  it('kein Responder bei geringem Rückgang', () => {
    const r = evaluateProphylaxis(p(start), series(start, 3, 4), null, k(start, 150));
    expect(r.responder).toBe(false);
  });

  it('zu früh innerhalb der Einstellphase', () => {
    const r = evaluateProphylaxis(p(start), series(start, 3, 3), null, k(start, 40));
    expect(r.status).toBe('tooEarly');
    expect(r.evaluableFrom).toBe(k(start, 55));
  });

  it('keine Ausgangslage, wenn die Aufzeichnung erst kurz vor Beginn startete', () => {
    const first = k(start, -10);
    const r = evaluateProphylaxis(p(start), series(start, 3, 10), first, k(start, 150));
    expect(r.status).toBe('noBaseline');
    expect(neededFrom(p(start), first)).toBe(first);
  });

  it('bewertet beendete Therapie nur bis zum Enddatum', () => {
    const r = evaluateProphylaxis(p(start, k(start, 70)), series(start, 3, 10), null, k(start, 150));
    expect(r.treatment!.to).toBe(k(start, 70));
    expect(r.treatment!.days).toBe(43);
  });
});
