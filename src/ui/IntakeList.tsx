import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { listMedications } from '@/db/repo';
import { logIntake, rateIntake, removeIntake } from '@/services/intakes';
import { labelOf, MED_CLASSES, MED_EFFECTS } from '@/domain/labels';
import type { IntakeWithMed } from '@/domain/types';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { Button, Chip, Field, Muted, Row, SingleChips } from './components';
import { DateTimeField } from './DateTimeField';
import { IntakeWarnings } from './IntakeWarnings';
import type { Palette } from './theme';
import { useStyles } from './ThemeProvider';

/** Liste der Einnahmen mit Wirkungsbewertung (gut / mäßig / keine). */
export function IntakeList({ intakes, onChanged }: { intakes: IntakeWithMed[]; onChanged: () => void }) {
  const styles = useStyles(makeStyles);
  if (intakes.length === 0) return <Muted>Keine Akutmedikamente eingetragen.</Muted>;
  return (
    <View style={{ gap: 12 }}>
      {intakes.map((i) => (
        <View key={i.id} style={styles.item}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.name}>
              {i.medName} {i.dose ? `· ${i.dose}` : ''}
            </Text>
            <Text style={styles.time}>{fmt.dateTime(i.takenAt)}</Text>
          </Row>
          <Muted>{labelOf(MED_CLASSES, i.medClass)} · Wirkung nach 2 h:</Muted>
          <SingleChips
            options={MED_EFFECTS}
            value={i.effect}
            onChange={async (v) => {
              await rateIntake(i.id, v);
              onChanged();
            }}
          />
          <Button
            title="Einnahme löschen"
            variant="ghost"
            onPress={() =>
              Alert.alert('Einnahme löschen?', `${i.medName} vom ${fmt.dateTime(i.takenAt)}`, [
                { text: 'Abbrechen', style: 'cancel' },
                {
                  text: 'Löschen',
                  style: 'destructive',
                  onPress: async () => {
                    await removeIntake(i.id);
                    onChanged();
                  },
                },
              ])
            }
          />
        </View>
      ))}
    </View>
  );
}

/** Formular: Medikament auswählen, Dosis, Uhrzeit. */
export function IntakeForm({
  episodeId,
  onSaved,
  defaultTime,
}: {
  episodeId: number | null;
  onSaved: () => void;
  defaultTime?: Date;
}) {
  const styles = useStyles(makeStyles);
  // Lädt auch neu, wenn man vom Anlegen eines Medikaments zurückkommt
  const { data: meds } = useLoad(() => listMedications());
  const [medId, setMedId] = useState<number | null>(null);
  const [dose, setDose] = useState('');
  const [time, setTime] = useState(defaultTime ?? new Date());
  const [saving, setSaving] = useState(false);

  if (!meds) return null;
  if (meds.length === 0) {
    return (
      <View style={{ gap: 8 }}>
        <Muted>Noch keine Medikamente angelegt.</Muted>
        <Button title="Medikamente verwalten" variant="secondary" onPress={() => router.push('/medications')} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.chips}>
        {meds.map((m) => (
          <Chip
            key={m.id}
            label={m.name}
            selected={medId === m.id}
            onPress={() => {
              setMedId(m.id);
              setDose(m.defaultDose);
            }}
          />
        ))}
      </View>
      <Field label="Dosis" value={dose} onChangeText={setDose} placeholder="z. B. 50 mg" />
      <DateTimeField label="Eingenommen um" value={time} onChange={setTime} />
      <IntakeWarnings meds={meds.filter((m) => m.id === medId)} at={time} />
      <Button
        title="Einnahme speichern"
        disabled={medId == null}
        loading={saving}
        onPress={async () => {
          if (medId == null) return;
          setSaving(true);
          const med = meds.find((m) => m.id === medId);
          await logIntake(
            { episodeId, medicationId: medId, takenAt: time.toISOString(), dose, effect: null },
            med?.name ?? 'Medikament',
          );
          setSaving(false);
          setMedId(null);
          setDose('');
          onSaved();
        }}
      />
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  item: { gap: 6, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  name: { fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 },
  time: { fontSize: 13, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
