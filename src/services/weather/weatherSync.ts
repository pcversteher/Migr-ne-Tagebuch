import { differenceInCalendarDays } from 'date-fns';
import {
  completeWeather,
  getWeather,
  listPendingWeather,
  markWeatherAttempt,
  queueWeather,
} from '@/db/repo';
import type { WeatherSnapshot, WeatherTargetType } from '@/domain/types';
import { dayKey } from '@/lib/dates';
import { getHomeLocation } from '../location';
import { fetchBiowetter, type BioResult } from './dwdBiowetter';
import { fetchWeatherAt, WeatherHttpError } from './openMeteo';
import { stimulusIndex } from './weatherIndex';

/**
 * Merkt einen Wetter-Snapshot für einen Eintrag oder Tag vor und versucht sofort,
 * ihn zu laden. Ohne Netz bleibt er „pending“ und wird bei syncPendingWeather() nachgeholt.
 */
export async function requestWeather(targetType: WeatherTargetType, targetRef: string, observedAt: string) {
  const loc = await getHomeLocation();
  if (!loc) return; // kein Standort eingerichtet
  const existing = await getWeather(targetType, targetRef);
  // Zeitpunkt unverändert (z. B. nur die Notiz bearbeitet): vorhandenes Wetter behalten
  if (existing?.status === 'ok' && existing.observedAt === observedAt) return;
  const sameDay = !!existing && dayKey(existing.observedAt) === dayKey(observedAt);
  await queueWeather(targetType, targetRef, observedAt, loc.lat, loc.lon, sameDay);
  await syncPendingWeather();
}

/** Tages-Snapshot (12 Uhr bzw. jetzt) einmal pro Tag. */
export async function ensureDayWeather(day = dayKey(new Date())) {
  const existing = await getWeather('day', day);
  if (existing && existing.status !== 'failed') return;
  const noon = new Date(`${day}T12:00:00`);
  const at = noon > new Date() ? new Date() : noon;
  await requestWeather('day', day, at.toISOString());
}

let running: Promise<void> | null = null;

export function syncPendingWeather(): Promise<void> {
  if (!running) {
    running = doSync().finally(() => {
      running = null;
    });
  }
  return running;
}

async function doSync() {
  const pending = await listPendingWeather();
  if (pending.length === 0) return;
  const loc = await getHomeLocation();
  for (const snap of pending) {
    try {
      await loadSnapshot(snap, loc?.dwdZone ?? null);
    } catch (e) {
      if (e instanceof WeatherHttpError && e.rejected) {
        // Anfrage abgelehnt: Versuch zählen (nach 5 aufgeben) und mit dem nächsten weitermachen
        await markWeatherAttempt(snap.id, false);
        continue;
      }
      // Kein Netz oder Dienst gestört: nicht mitzählen, beim nächsten Öffnen erneut versuchen
      break;
    }
  }
}

async function loadSnapshot(snap: WeatherSnapshot, zone: string | null) {
  const at = new Date(snap.observedAt);
  const w = await fetchWeatherAt(snap.lat, snap.lon, at);
  if (!w) {
    // Zeitpunkt (noch) nicht verfügbar, z. B. in der Zukunft oder Archivverzögerung
    await markWeatherAttempt(snap.id, differenceInCalendarDays(new Date(), at) > 120);
    return;
  }
  let bio: BioResult | null = null;
  // Biowetter gibt es nur als Vorhersage ab heute – für ältere Einträge nicht abrufbar.
  if (zone && differenceInCalendarDays(new Date(), at) <= 0) {
    try {
      bio = await fetchBiowetter(zone, at);
    } catch {
      bio = null;
    }
  }
  await completeWeather(snap.id, {
    ...w,
    // Ein schon gespeichertes Biowetter nie durch „nicht verfügbar“ ersetzen
    bioLevel: bio ? bio.level : snap.bioLevel,
    bioText: bio ? bio.text : snap.bioText,
    bioZone: bio ? bio.zone : snap.bioZone,
    stimulusIndex: stimulusIndex(w),
  });
}

/** Aktuelles Wetter für die Startseite (ohne Speichern). */
export async function currentConditions() {
  const loc = await getHomeLocation();
  if (!loc) return null;
  const now = new Date();
  const w = await fetchWeatherAt(loc.lat, loc.lon, now);
  let bio: BioResult | null = null;
  if (loc.dwdZone) {
    try {
      bio = await fetchBiowetter(loc.dwdZone, now);
    } catch {
      bio = null;
    }
  }
  return { location: loc, weather: w, bio, stimulus: w ? stimulusIndex(w) : null };
}
