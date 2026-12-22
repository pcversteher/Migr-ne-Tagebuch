import { StyleSheet, Text, View } from 'react-native';
import { painColor, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

// Schlanke Diagramme ohne zusätzliche Bibliothek (nur Views).

export interface BarItem {
  label: string;
  value: number;
  /** Text rechts neben dem Balken, Standard: value */
  display?: string;
  color?: string;
}

/** Horizontale Balken, z. B. für Verteilungen und Kopfschmerzraten. */
export function HBarList({ items, max }: { items: BarItem[]; max?: number }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0) return <Text style={styles.empty}>Noch keine Daten</Text>;
  return (
    <View style={{ gap: 8 }}>
      {items.map((it) => (
        <View key={it.label} style={{ gap: 3 }} accessible accessibilityLabel={`${it.label}: ${it.display ?? it.value}`}>
          <View style={styles.hHeader}>
            <Text style={styles.hLabel} numberOfLines={2}>
              {it.label}
            </Text>
            <Text style={styles.hValue}>{it.display ?? String(it.value)}</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.max(2, (it.value / top) * 100)}%`, backgroundColor: it.color ?? colors.primary },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Vertikale Säulen, z. B. Kopfschmerztage pro Monat. */
export function VBarChart({ items, height = 140 }: { items: BarItem[]; height?: number }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <View style={[styles.vWrap, { height: height + 36 }]}>
      {items.map((it) => (
        <View key={it.label} style={styles.vCol} accessible accessibilityLabel={`${it.label}: ${it.display ?? it.value}`}>
          <Text style={styles.vValue}>{it.display ?? it.value}</Text>
          <View style={[styles.vBar, { height: (it.value / top) * height, backgroundColor: it.color ?? colors.primary }]} />
          <Text style={styles.vLabel} numberOfLines={1}>
            {it.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Verlauf über die Zeit: Schmerzstärke je Tag als Säule, Luftdruck als Punktlinie darüber.
 */
export function PainPressureStrip({
  days,
  height = 120,
}: {
  days: { date: string; intensity: number; pressure: number | null }[];
  height?: number;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const pressures = days.map((d) => d.pressure).filter((p): p is number => p != null);
  const pMin = pressures.length ? Math.min(...pressures) : 0;
  const pMax = pressures.length ? Math.max(...pressures) : 1;
  const span = Math.max(1, pMax - pMin);
  return (
    <View style={{ gap: 6 }}>
      <View
        style={[styles.strip, { height }]}
        accessible
        accessibilityLabel={`Verlauf über ${days.length} Tage, davon ${days.filter((d) => d.intensity > 0).length} mit Kopfschmerz`}
      >
        {days.map((d) => (
          <View key={d.date} style={styles.stripCol}>
            {d.pressure != null ? (
              <View style={[styles.dot, { bottom: ((d.pressure - pMin) / span) * (height - 8) }]} />
            ) : null}
            <View
              style={{
                height: (d.intensity / 10) * height,
                backgroundColor: painColor(d.intensity, colors),
                borderTopLeftRadius: 2,
                borderTopRightRadius: 2,
              }}
            />
          </View>
        ))}
      </View>
      <Text style={styles.legend}>
        Säulen: max. Schmerzstärke je Tag · Punkte: Luftdruck
        {pressures.length ? ` (${Math.round(pMin)}–${Math.round(pMax)} hPa)` : ''}
      </Text>
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  empty: { color: colors.muted, fontSize: 14 },
  hHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  hLabel: { flex: 1, fontSize: 14, color: colors.text },
  hValue: { fontSize: 14, color: colors.muted, fontVariant: ['tabular-nums'] },
  track: { height: 8, backgroundColor: colors.bg, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  vWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  vCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  vBar: { width: '70%', borderTopLeftRadius: 4, borderTopRightRadius: 4, minHeight: 2 },
  vValue: { fontSize: 12, color: colors.muted },
  vLabel: { fontSize: 11, color: colors.muted },
  strip: { flexDirection: 'row', alignItems: 'flex-end', gap: 1, borderBottomWidth: 1, borderColor: colors.border },
  stripCol: { flex: 1, justifyContent: 'flex-end', height: '100%' },
  dot: { position: 'absolute', left: '50%', marginLeft: -2, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
  legend: { fontSize: 12, color: colors.muted },
});
