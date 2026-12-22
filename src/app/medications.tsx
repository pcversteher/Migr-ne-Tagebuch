import { useState } from 'react';
import { Alert, View } from 'react-native';
import { listMedications, removeMedication, saveMedication } from '@/db/repo';
import { seedDefaultMedications } from '@/db/seed';
import { labelOf, MED_CLASSES } from '@/domain/labels';
import type { Medication } from '@/domain/types';
import { useLoad } from '@/lib/useLoad';
import { Body, Button, Card, Muted, Row, Screen, Title } from '@/ui/components';
import { MedicationForm } from '@/ui/MedicationForm';

export default function MedicationsScreen() {
  const { data: meds, reload } = useLoad(() => listMedications(true));
  const [editing, setEditing] = useState<number | null>(null);

  const remove = (m: Medication) =>
    Alert.alert(`${m.name} entfernen?`, 'Wurde es schon eingenommen, wird es nur ausgeblendet und bleibt für die Auswertung erhalten.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Entfernen',
        style: 'destructive',
        onPress: async () => {
          await removeMedication(m.id);
          reload();
        },
      },
    ]);

  return (
    <Screen>
      <Card>
        <Title>Meine Akutmedikamente</Title>
        {meds && meds.length === 0 ? (
          <>
            <Muted>Noch keine Medikamente angelegt.</Muted>
            <Button
              title="Häufige Medikamente vorschlagen"
              variant="secondary"
              onPress={async () => {
                await seedDefaultMedications();
                reload();
              }}
            />
          </>
        ) : null}
        {meds?.map((m) =>
          editing === m.id ? (
            <View key={m.id} style={{ gap: 12 }}>
              <MedicationForm
                initial={m}
                onSubmit={async (next) => {
                  await saveMedication(next, m.id);
                  setEditing(null);
                  reload();
                }}
                onCancel={() => setEditing(null)}
              />
            </View>
          ) : (
            <View key={m.id}>
              <Body style={{ fontWeight: '600', opacity: m.active ? 1 : 0.6 }}>
                {m.name} {m.defaultDose ? `· ${m.defaultDose}` : ''}
              </Body>
              <Muted>
                {labelOf(MED_CLASSES, m.medClass)}
                {m.maxPerDay ? ` · höchstens ${m.maxPerDay}× in 24 h` : ''}
                {m.active ? '' : ' · ausgeblendet'}
              </Muted>
              <Row>
                <Button
                  title="Bearbeiten"
                  accessibilityLabel={`${m.name} bearbeiten`}
                  variant="ghost"
                  onPress={() => setEditing(m.id)}
                />
                {m.active ? (
                  <Button title="Entfernen" accessibilityLabel={`${m.name} entfernen`} variant="ghost" onPress={() => remove(m)} />
                ) : (
                  <Button
                    title="Einblenden"
                    accessibilityLabel={`${m.name} einblenden`}
                    variant="ghost"
                    onPress={async () => {
                      await saveMedication({ ...m, active: true }, m.id);
                      reload();
                    }}
                  />
                )}
              </Row>
            </View>
          ),
        )}
      </Card>

      <Card>
        <Title>Medikament hinzufügen</Title>
        <MedicationForm
          onSubmit={async (m) => {
            await saveMedication(m);
            reload();
          }}
        />
      </Card>
    </Screen>
  );
}
