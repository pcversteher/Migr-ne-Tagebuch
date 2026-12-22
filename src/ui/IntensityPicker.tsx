import { Pressable, StyleSheet, Text, View } from 'react-native';
import { intensityLabel } from '@/domain/labels';
import { painColor, painTextColor, radius, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

const ROWS = [[0], [1, 2, 3, 4, 5], [6, 7, 8, 9, 10]];

/** Schmerzstärke 0–10 mit großen Tasten (mit einer Hand bedienbar, auch während einer Attacke). */
export function IntensityPicker({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 6 }}>
      {ROWS.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((i) => {
            const selected = value === i;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Stärke ${i}, ${intensityLabel(i)}`}
                accessibilityState={{ selected }}
                onPress={() => onChange(i)}
                style={[styles.cell, { backgroundColor: painColor(i, colors) }, selected && styles.selected]}
              >
                <Text style={[styles.num, { color: painTextColor(i, colors) }]}>{i === 0 ? '0 – schmerzfrei' : i}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text style={styles.caption}>
        {value == null ? '10 = stärkster vorstellbarer Schmerz' : `Gewählt: ${value} – ${intensityLabel(value)}`}
      </Text>
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  cell: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.text },
  num: { fontSize: 18, fontWeight: '700' },
  caption: { fontSize: 14, color: colors.muted, textAlign: 'center' },
});
