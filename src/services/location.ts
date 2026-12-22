import * as Location from 'expo-location';
import { getSetting, setSetting } from '@/db/repo';
import { suggestZone } from './weather/dwdBiowetter';

export interface HomeLocation {
  name: string;
  admin1: string | null;
  lat: number;
  lon: number;
  dwdZone: string | null;
}

const KEY = 'location';

/** Koordinaten werden auf 2 Nachkommastellen (~1 km) gerundet gespeichert. */
const round2 = (v: number) => Math.round(v * 100) / 100;

export function getHomeLocation(): Promise<HomeLocation | null> {
  return getSetting<HomeLocation | null>(KEY, null);
}

export async function saveHomeLocation(loc: Omit<HomeLocation, 'dwdZone'> & { dwdZone?: string | null }) {
  const value: HomeLocation = {
    name: loc.name,
    admin1: loc.admin1,
    lat: round2(loc.lat),
    lon: round2(loc.lon),
    dwdZone: loc.dwdZone ?? suggestZone(loc.admin1),
  };
  await setSetting(KEY, value);
  return value;
}

export async function setDwdZone(zone: string | null) {
  const cur = await getHomeLocation();
  if (cur) await setSetting(KEY, { ...cur, dwdZone: zone });
}

/** Ermittelt den ungefähren Standort des Handys (ohne Berechtigung für den genauen) und speichert ihn. */
export async function locateApprox(): Promise<HomeLocation> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') throw new Error('Standortberechtigung wurde nicht erteilt.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
  // Schon vor der Ortsnamen-Suche (Geocoder des Betriebssystems, Google/Apple) runden
  const lat = round2(pos.coords.latitude);
  const lon = round2(pos.coords.longitude);
  let name = 'Aktueller Standort';
  let admin1: string | null = null;
  try {
    const [addr] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    if (addr) {
      name = [addr.postalCode, addr.city ?? addr.subregion].filter(Boolean).join(' ') || name;
      admin1 = addr.region ?? null;
    }
  } catch {
    // Ortsname ist optional
  }
  return saveHomeLocation({ name, admin1, lat, lon });
}
