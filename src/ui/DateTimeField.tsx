import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { fmt } from '@/lib/dates';
import { colors, radius } from './theme';

/** Datum + Uhrzeit wählen (z. B. zum Nachtragen). Zukunft ist nicht erlaubt. */
export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
}) {
  const maximumDate = new Date();

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.iosRow}>
        <Text style={styles.label}>{label}</Text>
        <DateTimePicker
          value={value}
          mode="datetime"
          display="compact"
          locale="de-DE"
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onValueChange={(_, d) => onChange(d)}
        />
      </View>
    );
  }

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      maximumDate,
      minimumDate,
      onValueChange: (_, date) => {
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_e, time) => {
            const next = new Date(date);
            next.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(next > new Date() ? new Date() : next);
          },
        });
      },
    });
  };

  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={openAndroid} style={styles.field}>
        <Text style={styles.value}>{fmt.dateTime(value.toISOString())} Uhr</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  iosRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  field: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  value: { fontSize: 15, color: colors.text },
});
