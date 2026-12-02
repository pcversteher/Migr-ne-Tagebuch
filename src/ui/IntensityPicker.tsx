import { Pressable, StyleSheet, Text, View } from 'react-native';
import { intensityLabel } from '@/domain/labels';
import { painColor, painTextColor, radius, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

/** Schmerzstärke 0–10 als Tastenreihe (gut mit einer Hand bedienbar, auch während einer Attacke). */
export function IntensityPicker({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.row}>
        {Array.from({ length: 11 }, (_, i) => {
          const selected = value === i;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Stärke ${i}, ${intensityLabel(i)}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(i)}
              style={[
                styles.cell,
                { backgroundColor: painColor(i, colors) },
                selected && styles.selected,
              ]}
            >
              <Text style={[styles.num, { color: painTextColor(i, colors) }]}>{i}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.caption}>
        {value == null ? '0 = schmerzfrei · 10 = stärkster vorstellbarer Schmerz' : `${value} – ${intensityLabel(value)}`}
      </Text>
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  cell: {
    flex: 1,
    aspectRatio: 0.8,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.text, transform: [{ scale: 1.08 }] },
  num: { fontSize: 16, fontWeight: '700' },
  caption: { fontSize: 14, color: colors.muted, textAlign: 'center' },
});
