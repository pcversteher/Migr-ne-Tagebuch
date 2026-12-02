import { addDays, format } from 'date-fns';
import type { MedicationClass, Trigger } from '@/domain/types';
import { pressureClass, stimulusIndex } from '@/services/weather/weatherIndex';
import { getDb } from './database';
import { addIntake, createEpisode, listMedications, saveDayLog, saveEntry, saveMedication, updateEpisode } from './repo';

// Testdaten für Entwicklung und Vorführung: 90 Tage mit Attacken, Medikamenten,
// Tagebuch und synthetischem Wetter. Deterministisch (fester Zufallsstartwert).

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const DEFAULT_MEDS: { name: string; medClass: MedicationClass; defaultDose: string }[] = [
  { name: 'Sumatriptan', medClass: 'triptan', defaultDose: '50 mg' },
  { name: 'Ibuprofen', medClass: 'nsaid', defaultDose: '400 mg' },
  { name: 'Paracetamol', medClass: 'simpleAnalgesic', defaultDose: '500 mg' },
  { name: 'Metoclopramid', medClass: 'antiemetic', defaultDose: '10 mg' },
];

export async function seedDemoData(days = 90) {
  const r = rng(42);
  const db = await getDb();
  let meds = await listMedications();
  if (meds.length === 0) {
    for (const m of DEFAULT_MEDS) await saveMedication({ ...m, active: true });
    meds = await listMedications();
  }
  const med = (cls: MedicationClass) => meds.find((m) => m.medClass === cls) ?? meds[0];

  let pressure = 1015;
  let temp = 8;
  const start = addDays(new Date(), -days);
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i);
    const key = format(day, 'yyyy-MM-dd');
    const dp = (r() - 0.5) * 12;
    const dt = (r() - 0.5) * 10;
    pressure = Math.min(1040, Math.max(985, pressure + dp));
    temp = Math.min(25, Math.max(-5, temp + dt));

    // Tagebuch
    const triggers: Trigger[] = [];
    if (r() < 0.25) triggers.push('stress');
    if (r() < 0.15) triggers.push('littleSleep');
    if (r() < 0.08) triggers.push('alcohol');
    if (r() < 0.1) triggers.push('skippedMeal');
    const menstruation = i % 28 < 4;
    await saveDayLog({
      date: key,
      triggers,
      menstruation,
      sleepHours: triggers.includes('littleSleep') ? 5 : 7 + Math.round(r()),
      stress: triggers.includes('stress') ? 3 : Math.floor(r() * 2),
      note: '',
    });

    // Wetter (Tages-Snapshot 12 Uhr)
    const noon = new Date(`${key}T12:00:00`);
    await db.runAsync(
      `INSERT OR REPLACE INTO weather_snapshots (target_type, target_ref, observed_at, lat, lon, status, temperature,
        humidity, pressure, pressure_delta_24h, temperature_delta_24h, wind, precipitation, stimulus_index)
       VALUES ('day', ?, ?, 54.32, 10.13, 'ok', ?, ?, ?, ?, ?, ?, 0, ?)`,
      key,
      noon.toISOString(),
      Math.round(temp * 10) / 10,
      70 + Math.round(r() * 25),
      Math.round(pressure * 10) / 10,
      Math.round(dp * 10) / 10,
      Math.round(dt * 10) / 10,
      Math.round(r() * 45),
      stimulusIndex({ pressureDelta24h: dp, temperatureDelta24h: dt, wind: 10 }),
    );

    // Attacke? Wahrscheinlicher bei Druckabfall, Stress, wenig Schlaf, Menstruation
    let p = 0.12;
    const pc = pressureClass(dp);
    if (pc === 'strongFall') p += 0.25;
    if (pc === 'fall') p += 0.1;
    if (triggers.includes('stress')) p += 0.12;
    if (triggers.includes('littleSleep')) p += 0.15;
    if (menstruation) p += 0.2;
    if (r() > p) continue;

    const migraine = r() < 0.7;
    const startHour = 6 + Math.floor(r() * 10);
    const startAt = new Date(`${key}T${String(startHour).padStart(2, '0')}:${r() < 0.5 ? '00' : '30'}:00`);
    const epId = await createEpisode(startAt.toISOString(), migraine ? 'migraine' : 'tension');
    const steps = 2 + Math.floor(r() * 3);
    const peak = migraine ? 6 + Math.floor(r() * 4) : 3 + Math.floor(r() * 3);
    let t = startAt.getTime();
    for (let s = 0; s < steps; s++) {
      const intensity = s === steps - 1 ? Math.max(0, peak - 5) : Math.max(1, peak - Math.abs(1 - s) * 2);
      await saveEntry({
        episodeId: epId,
        recordedAt: new Date(t).toISOString(),
        intensity,
        locations: migraine ? [r() < 0.5 ? 'left' : 'right', 'temple'] : ['bilateral', 'forehead'],
        qualities: migraine ? ['pulsating'] : ['pressing'],
        worseWithActivity: migraine && r() < 0.8,
        nausea: migraine && r() < 0.6,
        vomiting: migraine && r() < 0.15,
        photophobia: migraine && r() < 0.8,
        phonophobia: migraine && r() < 0.6,
        osmophobia: migraine && r() < 0.3,
        aura: migraine && s === 0 && r() < 0.2 ? ['visual'] : [],
        extraSymptoms: migraine && r() < 0.3 ? [r() < 0.5 ? 'allodynia' : 'irritability'] : [],
        visualHallucination: migraine && s === 0 && r() < 0.08,
        visualDetails: ['flashes'],
        visualNote: '',
        acousticHallucination: migraine && r() < 0.05,
        acousticDetails: ['tinnitus'],
        acousticNote: '',
        otherSymptoms: r() < 0.3 ? ['neckStiffness'] : [],
        impairment: intensity >= 8 ? 'bedridden' : intensity >= 5 ? 'limited' : 'none',
        note: '',
      });
      if (s === 0 && r() < 0.85) {
        const m = migraine ? med('triptan') : med(r() < 0.5 ? 'nsaid' : 'simpleAnalgesic');
        const effects = ['good', 'good', 'moderate', 'none'] as const;
        await addIntake({
          episodeId: epId,
          medicationId: m.id,
          takenAt: new Date(t + 15 * 60_000).toISOString(),
          dose: m.defaultDose,
          effect: effects[Math.floor(r() * effects.length)],
        });
      }
      t += (1 + r() * 4) * 3600_000;
    }
    await updateEpisode(epId, { endAt: new Date(Math.min(t, Date.now())).toISOString() });
  }
}

export async function seedDefaultMedications() {
  const meds = await listMedications(true);
  if (meds.length) return;
  for (const m of DEFAULT_MEDS) await saveMedication({ ...m, active: true });
}
