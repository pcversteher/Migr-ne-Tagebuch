import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { fmt } from '@/lib/dates';
import { radius, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

/**
 * Datum + Uhrzeit (mode „datetime“) oder nur Datum (mode „date“) wählen.
 * Zukunft ist nicht erlaubt, außer allowFuture ist gesetzt.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate,
  mode = 'datetime',
  allowFuture = false,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
  mode?: 'date' | 'datetime';
  allowFuture?: boolean;
}) {
  const styles = useStyles(makeStyles);
  const { dark } = useAppTheme();
  const maximumDate = allowFuture ? undefined : new Date();
  const clamp = (d: Date) => (maximumDate && d > maximumDate ? maximumDate : d);

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.iosRow}>
        <Text style={styles.label}>{label}</Text>
        <DateTimePicker
          accessibilityLabel={label}
          value={value}
          mode={mode}
          display="compact"
          locale="de-DE"
          themeVariant={dark ? 'dark' : 'light'}
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onValueChange={(_, d) => onChange(d)}
        />
      </View>
    );
  }

  const shown = mode === 'date' ? fmt.date(value) : `${fmt.dateTime(value.toISOString())} Uhr`;
  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      maximumDate,
      minimumDate,
      onValueChange: (_, date) => {
        if (mode === 'date') {
          onChange(clamp(date));
          return;
        }
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_e, time) => {
            const next = new Date(date);
            next.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(clamp(next));
          },
        });
      },
    });
  };

  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${shown}, ändern`} onPress={openAndroid} style={styles.field}>
        <Text style={styles.value}>{shown}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  iosRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  field: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.input,
  },
  value: { fontSize: 15, color: colors.text },
});
