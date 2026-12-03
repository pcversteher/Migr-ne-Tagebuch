import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { deleteAllData } from '@/db/repo';
import { seedDemoData } from '@/db/seed';
import { shareCsv } from '@/export/share';
import { useLoad } from '@/lib/useLoad';
import { getHomeLocation, locateViaGps, saveHomeLocation, setDwdZone } from '@/services/location';
import { DWD_ZONES, SPLIT_STATES } from '@/services/weather/dwdBiowetter';
import { searchPlaces, type Place } from '@/services/weather/openMeteo';
import { ensureDayWeather } from '@/services/weather/weatherSync';
import { Body, Button, Card, Chip, Field, Muted, Notice, Screen, Section, SingleChips, Title, ToggleRow } from '@/ui/components';
import { useAppTheme, type ThemeMode } from '@/ui/ThemeProvider';
import { LockCard } from '@/ui/LockCard';
import { RemindersCard } from '@/ui/RemindersCard';
import { WidgetCard } from '@/ui/WidgetCard';

export default function SettingsScreen() {
  const { data: loc, reload } = useLoad(getHomeLocation);
  const { mode, setMode, darkDuringAttack, setDarkDuringAttack } = useAppTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const wrap = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Fehler', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const afterLocationChange = async () => {
    setResults([]);
    setQuery('');
    await reload();
    ensureDayWeather().catch(() => {});
  };

  return (
    <Screen>
      <Card>
        <Title>Ort für Wetter & Biowetter</Title>
        {loc ? (
          <Body>
            {loc.name}
            {loc.admin1 ? ` (${loc.admin1})` : ''}
          </Body>
        ) : (
          <Muted>Noch kein Ort festgelegt.</Muted>
        )}
        <Button
          title="Ungefähren Standort per GPS ermitteln"
          variant="secondary"
          loading={busy === 'gps'}
          onPress={() => wrap('gps', async () => {
            await locateViaGps();
            await afterLocationChange();
          })}
        />
        <Field label="Oder Ort suchen" value={query} onChangeText={setQuery} placeholder="z. B. Kiel oder 24103" returnKeyType="search"
          onSubmitEditing={() => query.trim() && wrap('search', async () => setResults(await searchPlaces(query.trim())))} />
        <Button
          title="Suchen"
          variant="ghost"
          disabled={!query.trim()}
          loading={busy === 'search'}
          onPress={() => wrap('search', async () => setResults(await searchPlaces(query.trim())))}
        />
        {results.map((p) => (
          <Button
            key={`${p.lat},${p.lon}`}
            title={`${p.name}${p.admin1 ? `, ${p.admin1}` : ''}`}
            variant="secondary"
            onPress={() => wrap('save', async () => {
              await saveHomeLocation(p);
              await afterLocationChange();
            })}
          />
        ))}
        <Muted>Gespeichert wird nur ein auf ca. 1 km gerundeter Ort. Er wird ausschließlich für den Wetterabruf an Open-Meteo gesendet.</Muted>
      </Card>

      {loc ? (
        <Card>
          <Section
            title="DWD-Biowetter-Region"
            hint={
              loc.admin1 && SPLIT_STATES.some((s) => loc.admin1?.includes(s))
                ? `${loc.admin1} ist auf mehrere Regionen aufgeteilt – bitte prüfen.`
                : 'Für die Migräneanfälligkeit laut Deutschem Wetterdienst.'
            }
          >
            <View style={{ gap: 8 }}>
              {DWD_ZONES.map((z) => (
                <Chip
                  key={z.id}
                  label={z.name}
                  selected={loc.dwdZone === z.id}
                  onPress={async () => {
                    await setDwdZone(z.id);
                    reload();
                  }}
                />
              ))}
            </View>
          </Section>
        </Card>
      ) : null}

      <Card>
        <Title>Darstellung</Title>
        <SingleChips<ThemeMode>
          options={[
            { value: 'light', label: 'Hell' },
            { value: 'dark', label: 'Dunkel' },
            { value: 'system', label: 'Wie das Handy' },
          ]}
          value={mode}
          onChange={(v) => setMode(v).catch(() => {})}
        />
        <Muted>
          Die dunkle Ansicht schont die Augen bei Lichtempfindlichkeit und im Dunkeln. „Wie das Handy“ wechselt
          automatisch mit der Systemeinstellung.
        </Muted>
        <ToggleRow
          label="Während einer Attacke automatisch dunkel"
          value={darkDuringAttack}
          onChange={(v) => setDarkDuringAttack(v).catch(() => {})}
        />
        <Muted>Solange eine Attacke läuft (höchstens 3 Tage), wechselt die App von selbst in die dunkle Ansicht.</Muted>
      </Card>

      <WidgetCard />

      <LockCard />

      <RemindersCard />

      <Card>
        <Title>Medikamente</Title>
        <Button title="Akutmedikamente verwalten" icon="pill" variant="secondary" onPress={() => router.push('/medications')} />
        <Button title="Dauermedikation / Prophylaxe" icon="pill-multiple" variant="secondary" onPress={() => router.push('/prophylaxis')} />
      </Card>

      <Card>
        <Title>Daten</Title>
        <Button title="Datensicherung (verschlüsselt)" icon="shield-lock-outline" onPress={() => router.push('/backup')} />
        <Button title="Alle Daten (1 Jahr) als CSV exportieren" variant="secondary" loading={busy === 'csv'} onPress={() => wrap('csv', () => shareCsv(365))} />
        {__DEV__ ? (
          <Button
            title="Testdaten für 90 Tage laden"
            variant="secondary"
            loading={busy === 'seed'}
            onPress={() => wrap('seed', async () => {
              await seedDemoData(90);
              Alert.alert('Fertig', 'Testdaten wurden angelegt.');
            })}
          />
        ) : null}
        <Button
          title="Alle Daten löschen"
          variant="danger"
          onPress={() =>
            Alert.alert('Alle Daten löschen?', 'Alle Einträge, Medikamente, Tagebuch- und Wetterdaten werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.', [
              { text: 'Abbrechen', style: 'cancel' },
              {
                text: 'Endgültig löschen',
                style: 'destructive',
                onPress: () => wrap('delete', async () => {
                  await deleteAllData();
                  Alert.alert('Gelöscht', 'Alle Daten wurden entfernt.');
                }),
              },
            ])
          }
        />
      </Card>

      <Notice tone="info">
        Datenschutz: Alle Gesundheitsdaten bleiben ausschließlich auf diesem Gerät. Es gibt kein Konto und keinen Server. Für das Wetter
        wird nur der gerundete Ort an Open-Meteo übertragen; das Biowetter wird ohne Ortsangabe beim Deutschen Wetterdienst geladen.
      </Notice>
      <Button title="Datenschutzerklärung" icon="file-document-outline" variant="secondary" onPress={() => router.push('/privacy')} />
      <Notice>
        Diese App dient der Dokumentation. Auswertungen und Hinweise (z. B. Migräne-Merkmale, Medikamentenübergebrauch) ersetzen keine
        ärztliche Diagnose oder Beratung. Bei ungewohnt starken, neuartigen Kopfschmerzen oder neurologischen Ausfällen sofort ärztliche
        Hilfe holen (Notruf 112).
      </Notice>
    </Screen>
  );
}
