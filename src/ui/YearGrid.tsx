import { getDay } from 'date-fns';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey, fmt, monthKey, parseDayKey } from '@/lib/dates';
import type { DaySummary } from '@/stats/daily';
import { painColor, radius, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

/** Jahresübersicht: 12 Mini-Monate, Farbe = max. Schmerzstärke des Tages. */
export function YearGrid({ days, onPressMonth }: { days: DaySummary[]; onPressMonth: (month: string) => void }) {
  const styles = useStyles(makeStyles);
  const byMonth = new Map<string, DaySummary[]>();
  for (const d of days) {
    const m = monthKey(d.date);
    if (!byMonth.has(m)) byMonth.set(m, []);
    byMonth.get(m)!.push(d);
  }
  return (
    <View style={styles.grid}>
      {[...byMonth.entries()].map(([m, list]) => (
        <MiniMonth key={m} month={m} days={list} onPress={() => onPressMonth(m)} />
      ))}
    </View>
  );
}

function MiniMonth({ month, days, onPress }: { month: string; days: DaySummary[]; onPress: () => void }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const today = dayKey(new Date());
  const offset = (getDay(parseDayKey(days[0].date)) + 6) % 7; // Montag = 0
  const cells: (DaySummary | null)[] = [...Array(offset).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const headacheDays = days.filter((d) => d.headache).length;
  const name = fmt.month(`${month}-01`).split(' ')[0];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${headacheDays} Kopfschmerztage`}
      onPress={onPress}
      style={styles.month}
    >
      <View style={styles.header}>
        <Text style={styles.name}>{name.slice(0, 3)}</Text>
        <Text style={styles.count}>{headacheDays || ''}</Text>
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => (
            <View
              key={i}
              style={[
                styles.cell,
                d && {
                  backgroundColor: d.headache ? painColor(d.maxIntensity, colors) : d.date > today ? 'transparent' : colors.border,
                },
                d?.date === today && styles.today,
              ]}
            />
          ))}
        </View>
      ))}
    </Pressable>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
    month: { width: '31%', gap: 2, padding: 4, borderRadius: radius.sm },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 },
    name: { fontSize: 13, fontWeight: '700', color: colors.text },
    count: { fontSize: 11, color: colors.muted },
    row: { flexDirection: 'row', gap: 2 },
    cell: { flex: 1, aspectRatio: 1, borderRadius: 2 },
    today: { borderWidth: 1, borderColor: colors.primary },
  });
