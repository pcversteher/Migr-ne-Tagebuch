import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  DEFAULT_REMINDERS,
  getReminderSettings,
  saveReminderSettings,
  type ReminderSettings,
} from '@/services/reminders';
import { checkWeatherWarning, syncWeatherTask } from '@/services/weatherWarning';
import { Card, Chip, Muted, Section, SingleChips, Title, ToggleRow } from './components';

const HOURS = [7, 8, 12, 18, 19, 20, 21, 22];
const MINUTES = [0, 15, 30, 45];
const WEATHER_HOURS = [17, 18, 19, 20, 21];
const pad = (n: number) => String(n).padStart(2, '0');

export function RemindersCard() {
  const [s, setS] = useState<ReminderSettings>(DEFAULT_REMINDERS);

  useEffect(() => {
    getReminderSettings().then(setS);
  }, []);

  const update = async (patch: Partial<ReminderSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    try {
      await saveReminderSettings(next);
      if ('weatherEnabled' in patch || 'weatherHour' in patch || 'weatherThreshold' in patch) {
        await syncWeatherTask(next.weatherEnabled);
        checkWeatherWarning().catch(() => {});
      }
    } catch (e) {
      setS(s); // zurücksetzen, z. B. wenn die Berechtigung verweigert wurde
      Alert.alert('Erinnerung nicht möglich', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card>
      <Title>Erinnerungen</Title>
      <ToggleRow label="Täglich ans Tagebuch erinnern" value={s.diaryEnabled} onChange={(v) => update({ diaryEnabled: v })} />
      {s.diaryEnabled ? (
        <>
          <Section title={`Uhrzeit: ${pad(s.diaryHour)}:${pad(s.diaryMinute)} Uhr`}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {HOURS.map((h) => (
                <Chip key={h} label={`${pad(h)} h`} selected={s.diaryHour === h} onPress={() => update({ diaryHour: h })} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {MINUTES.map((m) => (
                <Chip key={m} label={`:${pad(m)}`} selected={s.diaryMinute === m} onPress={() => update({ diaryMinute: m })} />
              ))}
            </View>
          </Section>
        </>
      ) : null}
      <ToggleRow
        label="2 Stunden nach Medikamenteneinnahme nach der Wirkung fragen"
        value={s.effectEnabled}
        onChange={(v) => update({ effectEnabled: v })}
      />
      <ToggleRow
        label="Am Vorabend vor Wetterreiz warnen (Luftdruck, Temperatur, Wind, DWD-Biowetter)"
        value={s.weatherEnabled}
        onChange={(v) => update({ weatherEnabled: v })}
      />
      {s.weatherEnabled ? (
        <>
          <Section title={`Uhrzeit: ${pad(s.weatherHour)}:00 Uhr`}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {WEATHER_HOURS.map((h) => (
                <Chip key={h} label={`${pad(h)} h`} selected={s.weatherHour === h} onPress={() => update({ weatherHour: h })} />
              ))}
            </View>
          </Section>
          <Section title="Warnen bei">
            <SingleChips
              options={[
                { value: 'high', label: 'starkem Reiz' },
                { value: 'moderate', label: 'schon bei leichtem Reiz' },
              ]}
              value={s.weatherThreshold}
              onChange={(v) => update({ weatherThreshold: v })}
            />
          </Section>
          <Muted>Braucht einen festgelegten Ort. Die Vorhersage wird beim Öffnen der App und im Hintergrund geprüft.</Muted>
        </>
      ) : null}
      <ToggleRow
        label="An die Datensicherung erinnern (wenn die letzte älter als 30 Tage ist)"
        value={s.backupEnabled}
        onChange={(v) => update({ backupEnabled: v })}
      />
      <Muted>Erinnerungen werden nur auf diesem Gerät geplant, es wird nichts an einen Server gesendet.</Muted>
    </Card>
  );
}
