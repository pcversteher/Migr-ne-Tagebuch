import type { Medication } from '@/domain/types';
import { checkIntake, doseLimit, intakeCheckLines, monthLimits } from '../medicationLimits';
import { at, intake } from './fixtures';

const suma: Medication = {
  id: 1,
  name: 'Sumatriptan',
  medClass: 'triptan',
  defaultDose: '50 mg',
  active: true,
  maxPerDay: 2,
};
const ibu: Medication = {
  id: 2,
  name: 'Ibuprofen',
  medClass: 'nsaid',
  defaultDose: '400 mg',
  active: true,
  maxPerDay: null,
};

const triptanDays = (n: number) =>
  Array.from({ length: n }, (_, i) => intake(at(2026, 3, i + 1), 'triptan', 1, 'Sumatriptan'));

describe('monthLimits', () => {
  it('zählt die geplante Einnahme als neuen Tag mit', () => {
    const [m] = monthLimits(triptanDays(6), ['triptan'], new Date(at(2026, 3, 20)));
    expect(m).toMatchObject({ group: 'Triptane', days: 7, threshold: 10, level: 'ok', newDay: true });
  });

  it('warnt zwei Tage vor der 10-Tage-Grenze', () => {
    const [m] = monthLimits(triptanDays(7), ['triptan'], new Date(at(2026, 3, 20)));
    expect(m).toMatchObject({ days: 8, level: 'near' });
  });

  it('meldet erreicht und überschritten', () => {
    expect(monthLimits(triptanDays(9), ['triptan'], new Date(at(2026, 3, 20)))[0].level).toBe('reached');
    expect(monthLimits(triptanDays(10), ['triptan'], new Date(at(2026, 3, 20)))[0].level).toBe('over');
  });

  it('zählt einen Tag mit schon vorhandener Einnahme nicht doppelt', () => {
    const [m] = monthLimits(triptanDays(9), ['triptan'], new Date(at(2026, 3, 5, 18)));
    expect(m).toMatchObject({ days: 9, newDay: false, level: 'near' });
  });

  it('ignoriert Einnahmen aus anderen Monaten', () => {
    const [m] = monthLimits(triptanDays(9), ['triptan'], new Date(at(2026, 4, 2)));
    expect(m.days).toBe(1);
  });

  it('nutzt für einfache Schmerzmittel die 15-Tage-Grenze', () => {
    const list = Array.from({ length: 13 }, (_, i) => intake(at(2026, 3, i + 1), 'nsaid', 2, 'Ibuprofen'));
    const [m] = monthLimits(list, ['simpleAnalgesic'], new Date(at(2026, 3, 20)));
    expect(m).toMatchObject({ group: 'Einfache Schmerzmittel / NSAR', days: 14, threshold: 15, level: 'near' });
  });

  it('prüft verschiedene Akutmedikamente zusammen', () => {
    const list = [...triptanDays(4), ...Array.from({ length: 5 }, (_, i) => intake(at(2026, 3, 10 + i), 'nsaid', 2))];
    const limits = monthLimits(list, ['nsaid'], new Date(at(2026, 3, 20)));
    expect(limits.find((l) => l.group === 'Akutmedikamente zusammen')).toMatchObject({ days: 10, level: 'reached' });
  });

  it('liefert nichts für Mittel ohne Übergebrauchsgrenze', () => {
    expect(monthLimits([], ['antiemetic'], new Date(at(2026, 3, 1)))).toEqual([]);
  });
});

describe('doseLimit', () => {
  it('zählt nur Einnahmen desselben Medikaments in den letzten 24 Stunden', () => {
    const list = [
      intake(at(2026, 3, 1, 8), 'triptan', 1),
      intake(at(2026, 3, 2, 7), 'triptan', 1),
      intake(at(2026, 3, 2, 9), 'nsaid', 2),
    ];
    expect(doseLimit(list, suma, new Date(at(2026, 3, 2, 10)))).toMatchObject({ count: 2, max: 2, level: 'reached' });
  });

  it('meldet Überschreitung', () => {
    const list = [intake(at(2026, 3, 2, 6), 'triptan', 1), intake(at(2026, 3, 2, 8), 'triptan', 1)];
    expect(doseLimit(list, suma, new Date(at(2026, 3, 2, 10)))?.level).toBe('over');
  });

  it('prüft nichts ohne hinterlegte Höchstmenge', () => {
    expect(doseLimit([], ibu, new Date())).toBeNull();
  });
});

describe('checkIntake', () => {
  it('fasst die schlimmste Stufe zusammen und erzeugt Hinweise', () => {
    const list = [...triptanDays(5), intake(at(2026, 3, 20, 8), 'triptan', 1, 'Sumatriptan')];
    const c = checkIntake(list, [suma], new Date(at(2026, 3, 20, 10)));
    expect(c.level).toBe('reached');
    const lines = intakeCheckLines(c);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('2. Einnahme in 24 Stunden');
  });

  it('bleibt ruhig, wenn alles im Rahmen ist', () => {
    const c = checkIntake([], [suma, ibu], new Date(at(2026, 3, 20)));
    expect(c.level).toBe('ok');
    expect(intakeCheckLines(c)).toEqual([]);
  });
});
