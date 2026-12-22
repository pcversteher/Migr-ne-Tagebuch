import { StyleSheet, Text, View } from 'react-native';
import type { WeatherSnapshot } from '@/domain/types';
import { BIO_LEVEL_LABEL } from '@/services/weather/dwdBiowetter';
import { STIMULUS_LABEL } from '@/services/weather/weatherIndex';
import { Icon } from './Icon';
import type { Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

const signed = (v: number | null, unit: string) => (v == null ? '–' : `${v > 0 ? '+' : ''}${v.toFixed(1)} ${unit}`);

export interface WeatherValues {
  temperature: number | null;
  humidity?: number | null;
  pressure: number | null;
  pressureDelta24h: number | null;
  temperatureDelta24h?: number | null;
  bioLevel?: number | null;
  bioText?: string | null;
  stimulusIndex?: number | null;
}

/** Kompakte Wetterzeile für Einträge und Tage. */
export function WeatherLine({ snapshot }: { snapshot: WeatherSnapshot | null }) {
  const styles = useStyles(makeStyles);
  if (!snapshot) return null;
  if (snapshot.status === 'pending') return <Text style={styles.muted}>Wetter wird geladen …</Text>;
  if (snapshot.status === 'failed') return <Text style={styles.muted}>Wetter nicht verfügbar</Text>;
  return <WeatherSummary w={snapshot} compact />;
}

export function WeatherSummary({ w, compact }: { w: WeatherValues; compact?: boolean }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const parts = [
    w.temperature != null ? `${w.temperature.toFixed(0)} °C` : null,
    w.pressure != null ? `${w.pressure.toFixed(0)} hPa (${signed(w.pressureDelta24h, 'hPa/24 h')})` : null,
    !compact && w.humidity != null ? `${w.humidity.toFixed(0)} % Feuchte` : null,
  ].filter(Boolean);
  const bio =
    w.bioLevel != null
      ? `Biowetter Migräne: ${w.bioText ?? BIO_LEVEL_LABEL[String(w.bioLevel)]}`
      : w.stimulusIndex != null
        ? `Wetterreiz (Näherung): ${STIMULUS_LABEL[w.stimulusIndex]}`
        : null;
  return (
    <View style={{ gap: 2 }}>
      <View style={styles.line}>
        <Icon name="weather-partly-cloudy" size={compact ? 14 : 18} color={colors.muted} />
        <Text style={[compact ? styles.muted : styles.body, { flex: 1 }]}>{parts.join(' · ') || 'keine Daten'}</Text>
      </View>
      {bio ? (
        <Text style={[compact ? styles.muted : styles.body, (w.bioLevel ?? 0) >= 2 && { color: colors.danger }]}>{bio}</Text>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  muted: { fontSize: 13, color: colors.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { fontSize: 15, color: colors.text },
});
