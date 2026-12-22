import { extractBio, isSplitState, levelFromText, suggestZone, type DwdFile } from '../dwdBiowetter';
import { buildUrl, extractAt, type HourlyResponse } from '../openMeteo';
import { pressureClass, stimulusIndex } from '../weatherIndex';

function hourly(startDay: string, hours: number, pressure: (i: number) => number, temp: (i: number) => number): HourlyResponse {
  const time: string[] = [];
  const start = new Date(`${startDay}T00:00:00`);
  for (let i = 0; i < hours; i++) {
    const d = new Date(start.getTime() + i * 3600_000);
    const p = (n: number) => String(n).padStart(2, '0');
    time.push(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`);
  }
  return {
    hourly: {
      time,
      pressure_msl: time.map((_, i) => pressure(i)),
      temperature_2m: time.map((_, i) => temp(i)),
      relative_humidity_2m: time.map(() => 80),
      wind_speed_10m: time.map(() => 12),
      precipitation: time.map(() => 0),
    },
  };
}

describe('Open-Meteo', () => {
  it('berechnet Druck- und Temperaturänderung gegenüber 24 h vorher', () => {
    const data = hourly('2026-01-10', 48, (i) => 1020 - i * 0.3, (i) => 2 + i * 0.25);
    const w = extractAt(data, new Date(2026, 0, 11, 14, 37))!;
    expect(w.pressure).toBeCloseTo(1020 - 38 * 0.3, 1);
    expect(w.pressureDelta24h).toBeCloseTo(-7.2, 1);
    expect(w.temperatureDelta24h).toBeCloseTo(6, 1);
  });

  it('liefert null, wenn die Stunde fehlt', () => {
    const data = hourly('2026-01-10', 24, () => 1000, () => 0);
    expect(extractAt(data, new Date(2026, 0, 12, 10))).toBeNull();
  });

  it('nutzt die Archiv-API für alte Zeitpunkte', () => {
    const now = new Date(2026, 11, 1);
    expect(buildUrl(54.32, 10.13, new Date(2026, 10, 25), now)).toContain('api.open-meteo.com/v1/forecast');
    expect(buildUrl(54.32, 10.13, new Date(2026, 5, 1), now)).toContain('archive-api.open-meteo.com');
    expect(buildUrl(54.3219, 10.1349, new Date(2026, 10, 25), now)).toContain('latitude=54.32&longitude=10.13');
  });
});

describe('Wetterreiz-Index', () => {
  it('bewertet Druckabfall, Temperatursprung und Wind', () => {
    expect(stimulusIndex({ pressureDelta24h: 1, temperatureDelta24h: 1, wind: 10 })).toBe(0);
    expect(stimulusIndex({ pressureDelta24h: -6, temperatureDelta24h: 1, wind: 10 })).toBe(1);
    expect(stimulusIndex({ pressureDelta24h: -9, temperatureDelta24h: 7, wind: 50 })).toBe(3);
    expect(stimulusIndex({ pressureDelta24h: null, temperatureDelta24h: null, wind: 50 })).toBeNull();
  });

  it('teilt Druckänderungen in Klassen', () => {
    expect(pressureClass(-6)).toBe('strongFall');
    expect(pressureClass(-3)).toBe('fall');
    expect(pressureClass(0.5)).toBe('stable');
    expect(pressureClass(3)).toBe('rise');
    expect(pressureClass(7)).toBe('strongRise');
  });
});

describe('DWD-Biowetter', () => {
  const period = (date: string, name: string, migraine: string) => ({
    date,
    name,
    value: '3-1-00',
    effect: [
      {
        name: 'Wettereinfluss auf das allgemeine Befinden',
        value: 'geringe Gefährdung',
        subeffect: [
          { name: 'Schmerzempfindlichkeit', value: 'kein Einfluss' },
          { name: 'Kopfschmerz- bzw. Migräneanfälligkeit', value: migraine },
        ],
      },
    ],
    recomms: [],
  });
  const file = {
    last_update: '2026-12-01 11:00',
    zone: [
      {
        id: 'A',
        name: 'Schleswig-Holstein, Hamburg, nördl. Niedersachsen, Bremen',
        today_afternoon: period('2026-12-01', '2. Tageshälfte', 'geringe Gefährdung'),
        tomorrow_morning: period('2026-12-02', '1. Tageshälfte', 'hohe Gefährdung'),
        tomorrow_afternoon: period('2026-12-02', '2. Tageshälfte', 'kein Einfluss'),
      },
    ],
  } as unknown as DwdFile;

  it('liest die Migräneanfälligkeit der passenden Tageshälfte', () => {
    expect(extractBio(file, 'A', new Date(2026, 11, 2, 9))).toMatchObject({ level: 2, text: 'hohe Gefährdung' });
    expect(extractBio(file, 'A', new Date(2026, 11, 2, 15))).toMatchObject({ level: 0 });
  });

  it('nimmt die andere Tageshälfte, wenn „heute vormittag“ fehlt', () => {
    expect(extractBio(file, 'A', new Date(2026, 11, 1, 8))).toMatchObject({ level: 1 });
  });

  it('liefert null für unbekannte Tage oder Zonen', () => {
    expect(extractBio(file, 'A', new Date(2026, 10, 20, 8))).toBeNull();
    expect(extractBio(file, 'Z', new Date(2026, 11, 1, 15))).toBeNull();
  });

  it('ordnet Texte Stufen zu und schlägt Zonen vor', () => {
    expect(levelFromText('positiver Einfluss')).toBe(-1);
    expect(levelFromText('kein Einfluss')).toBe(0);
    expect(suggestZone('Schleswig-Holstein')).toBe('A');
    expect(suggestZone('Niedersachsen')).toBe('D');
    expect(suggestZone('Sachsen-Anhalt')).toBe('G');
    expect(suggestZone('Sachsen')).toBe('G');
    expect(suggestZone('Bayern')).toBe('K');
    expect(suggestZone(null)).toBeNull();
  });

  it('kennt auch die englischen Namen (Handy auf Englisch)', () => {
    const en: [string, string][] = [
      ['Lower Saxony', 'D'], ['Saxony', 'G'], ['Saxony-Anhalt', 'G'], ['North Rhine-Westphalia', 'C'], ['Hesse', 'F'],
      ['Rhineland-Palatinate', 'F'], ['Bavaria', 'K'], ['Thuringia', 'G'], ['Mecklenburg-Western Pomerania', 'B'],
      ['Baden-Württemberg', 'I'],
    ];
    expect(en.map(([n]) => [n, suggestZone(n)])).toEqual(en);
    expect(isSplitState('Lower Saxony')).toBe(true);
    expect(isSplitState('Sachsen')).toBe(false);
  });
});
