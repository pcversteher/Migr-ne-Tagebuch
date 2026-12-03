import { isDue, QUESTIONNAIRE_ENABLED, scoreHit6, scoreMidas, type QuestionnaireResult } from '../questionnaires';

describe('MIDAS', () => {
  it('summiert Fragen 1–5, Zusatzfragen A/B zählen nicht', () => {
    expect(scoreMidas([2, 1, 1, 1, 0, 30, 7])).toMatchObject({ score: 5, grade: 'I' });
  });

  it('Gradgrenzen 5/6, 10/11, 20/21', () => {
    expect(scoreMidas([6, 0, 0, 0, 0]).grade).toBe('II');
    expect(scoreMidas([10, 0, 0, 0, 0]).grade).toBe('II');
    expect(scoreMidas([11, 0, 0, 0, 0]).grade).toBe('III');
    expect(scoreMidas([20, 0, 0, 0, 0]).grade).toBe('III');
    expect(scoreMidas([21, 0, 0, 0, 0])).toMatchObject({ grade: 'IV', label: 'schwere Beeinträchtigung' });
  });

  it('begrenzt Werte auf 0–90 Tage', () => {
    expect(scoreMidas([200, -3, 0, 0, 0]).score).toBe(90);
  });
});

describe('HIT-6', () => {
  it('Minimum 36, Maximum 78', () => {
    expect(scoreHit6([6, 6, 6, 6, 6, 6])).toMatchObject({ score: 36, grade: '≤ 49' });
    expect(scoreHit6([13, 13, 13, 13, 13, 13])).toMatchObject({ score: 78, grade: '≥ 60' });
  });

  it('Gradgrenzen 49/50, 55/56, 59/60', () => {
    expect(scoreHit6([8, 8, 8, 8, 8, 8])).toMatchObject({ score: 48, grade: '≤ 49' });
    expect(scoreHit6([10, 8, 8, 8, 8, 8])).toMatchObject({ score: 50, grade: '50–55' });
    expect(scoreHit6([11, 10, 10, 8, 8, 8])).toMatchObject({ score: 55, grade: '50–55' });
    expect(scoreHit6([10, 10, 10, 10, 8, 8])).toMatchObject({ score: 56, grade: '56–59' });
    expect(scoreHit6([11, 11, 11, 11, 8, 8])).toMatchObject({ score: 60, grade: '≥ 60' });
  });

  it('lehnt ungültige Antworten ab', () => {
    expect(() => scoreHit6([6, 6, 6])).toThrow();
    expect(() => scoreHit6([6, 6, 6, 6, 6, 7])).toThrow();
  });
});

describe('Fälligkeit', () => {
  const q = (daysAgo: number): QuestionnaireResult => ({
    id: 1,
    type: 'hit6',
    completedAt: new Date(Date.now() - daysAgo * 86400_000).toISOString(),
    answers: [],
    score: 50,
    grade: '50–55',
  });
  it('HIT-6 nach 28 Tagen wieder fällig', () => {
    expect(isDue('hit6', null)).toBe(true);
    expect(isDue('hit6', q(10))).toBe(false);
    expect(isDue('hit6', q(29))).toBe(true);
  });
});

describe('Freigabe der Fragebögen', () => {
  it('HIT-6 ist bis zur Klärung der Lizenz abgeschaltet, MIDAS verfügbar', () => {
    expect(QUESTIONNAIRE_ENABLED.hit6).toBe(false);
    expect(QUESTIONNAIRE_ENABLED.midas).toBe(true);
  });
});
