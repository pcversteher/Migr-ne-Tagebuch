import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ACCOMPANYING,
  AURA_TYPES,
  EXTRA_SYMPTOMS,
  hallucinationLines,
  IMPAIRMENTS,
  intensityLabel,
  labelOf,
  labelsOf,
  LOCATIONS,
  OTHER_SYMPTOMS,
  QUALITIES,
} from '@/domain/labels';
import type { SymptomEntry, WeatherSnapshot } from '@/domain/types';
import { fmt } from '@/lib/dates';
import { painColor, painTextColor, radius, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';
import { WeatherLine } from './WeatherInfo';

export function symptomSummary(e: SymptomEntry): string[] {
  const lines: string[] = [];
  if (e.locations.length) lines.push(labelsOf(LOCATIONS, e.locations));
  if (e.qualities.length) lines.push(labelsOf(QUALITIES, e.qualities));
  if (e.worseWithActivity) lines.push('stärker bei körperlicher Aktivität');
  const acc = [
    ...ACCOMPANYING.filter((a) => e[a.key]).map((a) => a.label),
    ...e.extraSymptoms.map((s) => labelOf(EXTRA_SYMPTOMS, s)),
  ];
  if (acc.length) lines.push(acc.join(', '));
  lines.push(...hallucinationLines(e));
  if (e.aura.length) lines.push(`Aura: ${labelsOf(AURA_TYPES, e.aura)}`);
  if (e.otherSymptoms.length) lines.push(labelsOf(OTHER_SYMPTOMS, e.otherSymptoms));
  if (e.impairment !== 'none') lines.push(labelOf(IMPAIRMENTS, e.impairment));
  return lines;
}

export function IntensityBadge({ value, size = 40 }: { value: number; size?: number }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  return (
    <View style={[styles.badge, { width: size, height: size, backgroundColor: painColor(value, colors) }]}>
      <Text style={[styles.badgeText, { color: painTextColor(value, colors) }]}>{value}</Text>
    </View>
  );
}

export function EntryCard({
  entry,
  weather,
  onPress,
  showDate,
}: {
  entry: SymptomEntry;
  weather?: WeatherSnapshot | null;
  onPress?: () => void;
  showDate?: boolean;
}) {
  const styles = useStyles(makeStyles);
  const lines = symptomSummary(entry);
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[
        `${showDate ? fmt.dateTime(entry.recordedAt) : fmt.time(entry.recordedAt)} Uhr`,
        `Stärke ${entry.intensity}, ${intensityLabel(entry.intensity)}`,
        ...lines,
        entry.note,
      ]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <IntensityBadge value={entry.intensity} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.head}>
          {showDate ? fmt.dateTime(entry.recordedAt) : fmt.time(entry.recordedAt)} Uhr · {intensityLabel(entry.intensity)}
        </Text>
        {lines.map((l) => (
          <Text key={l} style={styles.line}>
            {l}
          </Text>
        ))}
        {entry.note ? <Text style={[styles.line, { fontStyle: 'italic' }]}>„{entry.note}“</Text> : null}
        <WeatherLine snapshot={weather ?? null} />
      </View>
    </Pressable>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  badge: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 17, fontWeight: '700' },
  head: { fontSize: 15, fontWeight: '600', color: colors.text },
  line: { fontSize: 13, color: colors.muted },
});
