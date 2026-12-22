import { getDay } from 'date-fns';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { INTENSITY_LEVELS } from '@/domain/labels';
import { dayKey, fmt, parseDayKey } from '@/lib/dates';
import type { DaySummary } from '@/stats/daily';
import { ACUTE_CLASSES } from '@/stats/medication';
import { painColor, painTextColor, radius, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** Monatsraster: Farbe = max. Schmerzstärke, Punkt = Akutmedikament, M = Migräne. */
export function MonthGrid({ days, onPressDay }: { days: DaySummary[]; onPressDay: (date: string) => void }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  if (days.length === 0) return null;
  const offset = (getDay(parseDayKey(days[0].date)) + 6) % 7; // Montag = 0
  const today = dayKey(new Date());
  const cells: (DaySummary | null)[] = [...Array(offset).fill(null), ...days];
  while (cells.length % 7) cells.push(null);

  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={styles.cell} />;
            const future = d.date > today;
            const bg = d.headache ? painColor(d.maxIntensity, colors) : colors.card;
            const fg = d.headache ? painTextColor(d.maxIntensity, colors) : colors.text;
            const acute = d.medClasses.some((c) => ACUTE_CLASSES.includes(c));
            return (
              <Pressable
                key={d.date}
                accessibilityRole="button"
                accessibilityLabel={[
                  fmt.dayLong(d.date),
                  d.headache ? `${d.migraine ? 'Migräne' : 'Kopfschmerz'} Stärke ${d.maxIntensity}` : '',
                  acute ? 'Akutmedikament' : '',
                  d.menstruation ? 'Menstruation' : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
                accessibilityState={{ disabled: future }}
                disabled={future}
                onPress={() => onPressDay(d.date)}
                style={[styles.cell, styles.day, { backgroundColor: bg, opacity: future ? 0.4 : 1 }, d.date === today && styles.today]}
              >
                <Text style={[styles.num, { color: fg }]}>{Number(d.date.slice(8))}</Text>
                <View style={styles.marks}>
                  {d.migraine ? <Text style={[styles.mark, { color: fg }]}>M</Text> : null}
                  {acute ? <View style={styles.pill} /> : null}
                  {d.menstruation ? <Text style={[styles.mark, { color: fg }]}>●</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function MonthLegend() {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      {INTENSITY_LEVELS.slice(1).map((l, i) => (
        <View key={l.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colors.pain[i + 1] }} />
          <Text style={styles.legend}>
            {l.label} ({l.range})
          </Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={styles.pill} />
        <Text style={styles.legend}>Akutmedikament</Text>
      </View>
      <Text style={styles.legend}>M = Migräne · ● = Menstruation</Text>
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, color: colors.muted },
  cell: { flex: 1, aspectRatio: 1 },
  day: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: 4,
    justifyContent: 'space-between',
  },
  today: { borderWidth: 2, borderColor: colors.primary },
  num: { fontSize: 13, fontWeight: '600' },
  marks: { flexDirection: 'row', gap: 3, alignItems: 'center', minHeight: 10 },
  mark: { fontSize: 9, fontWeight: '700' },
  pill: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, borderWidth: 1, borderColor: colors.card },
  legend: { fontSize: 12, color: colors.muted },
});
