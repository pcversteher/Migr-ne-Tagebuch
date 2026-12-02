import type { HourlyResponse } from '../openMeteo';
import { forecastStimulus, planWarning, riskLevel, riskReasons, shouldWarn } from '../forecastRisk';

/** Zwei Tage stündlich; f(Stunde 0–47) liefert Druck, Temperatur, Wind. */
function hourly(f: (i: number) => { p: number; t: number; w: number }): HourlyResponse {
  const time: string[] = [];
  const p: number[] = [];
  const t: number[] = [];
  const w: number[] = [];
  for (let i = 0; i < 48; i++) {
    const day = i < 24 ? '2026-03-10' : '2026-03-11';
    time.push(`${day}T${String(i % 24).padStart(2, '0')}:00`);
    const v = f(i);
    p.push(v.p);
    t.push(v.t);
    w.push(v.w);
  }
  return {
    hourly: {
      time,
      temperature_2m: t,
      relative_humidity_2m: t.map(() => 70),
      pressure_msl: p,
      wind_speed_10m: w,
      precipitation: t.map(() => 0),
    },
  };
}

describe('forecastStimulus', () => {
  it('findet einen starken Druckabfall gegenüber heute', () => {
    const data = hourly((i) => ({ p: i < 24 ? 1020 : 1020 - (i - 24) * 0.5, t: 10, w: 10 }));
    const s = forecastStimulus(data, '2026-03-11');
    expect(s.pressureDelta).toBe(-11); // 22 Uhr: 1020 − 22 × 0,5 = 1009
    expect(s.index).toBe(2);
  });

  it('bewertet ruhiges Wetter als gering', () => {
    const s = forecastStimulus(hourly(() => ({ p: 1015, t: 12, w: 15 })), '2026-03-11');
    expect(s).toMatchObject({ pressureDelta: 0, temperatureDelta: 0, maxWind: 15, index: 0 });
  });

  it('zählt Temperatursprung und Sturm', () => {
    const s = forecastStimulus(hourly((i) => ({ p: 1015, t: i < 24 ? 5 : 13, w: i === 40 ? 55 : 10 })), '2026-03-11');
    expect(s.index).toBe(2);
    expect(riskReasons(s, null)).toEqual(['Temperatur steigt um 8 °C', 'Wind bis 55 km/h']);
  });
});

describe('riskLevel', () => {
  it('ordnet Wetterreiz und Biowetter ein', () => {
    expect(riskLevel(0, -1)).toBe('low');
    expect(riskLevel(1, null)).toBe('moderate');
    expect(riskLevel(0, 1)).toBe('moderate');
    expect(riskLevel(2, 0)).toBe('high');
    expect(riskLevel(null, 2)).toBe('high');
  });

  it('warnt je nach Schwelle', () => {
    expect(shouldWarn('moderate', 'high')).toBe(false);
    expect(shouldWarn('moderate', 'moderate')).toBe(true);
    expect(shouldWarn('low', 'moderate')).toBe(false);
  });
});

describe('planWarning', () => {
  const at = (h: number, m = 0) => new Date(2026, 2, 10, h, m);

  it('plant für heute zur gewählten Stunde', () => {
    expect(planWarning(at(9), 19, null)).toEqual({ forDay: '2026-03-11', notifyAt: at(19) });
  });

  it('warnt sofort, wenn die Stunde schon vorbei ist, aber nicht mehr nach 22 Uhr', () => {
    expect(planWarning(at(20, 30), 19, null)?.notifyAt).toEqual(new Date(at(20, 30).getTime() + 60_000));
    expect(planWarning(at(22, 5), 19, null)).toBeNull();
  });

  it('warnt für denselben Tag nur einmal', () => {
    expect(planWarning(at(20), 19, '2026-03-11')).toBeNull();
    expect(planWarning(at(20), 19, '2026-03-10')).not.toBeNull();
  });
});
