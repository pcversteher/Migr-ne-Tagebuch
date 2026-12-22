import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import { checkPassword, MIN_PASSWORD_LENGTH } from '@/services/backup/format';
import { createAndShareBackup, decryptBackup, pickBackup, restoreBackup, type PickedBackup } from '@/services/backup/backup';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { getLastBackupAt, markBackupDone } from '@/services/reminders';
import { Body, Button, Card, Field, Muted, Notice, Screen, Title } from '@/ui/components';
import { useLockGate } from '@/ui/LockGate';

const CLOUD = Platform.OS === 'ios' ? 'iCloud Drive' : 'Google Drive';
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function BackupScreen() {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [creating, setCreating] = useState(false);

  const [picked, setPicked] = useState<PickedBackup | null>(null);
  const [restorePw, setRestorePw] = useState('');
  const [restoring, setRestoring] = useState(false);
  const { refresh: refreshLock } = useLockGate();
  const { data: lastBackupAt, reload: reloadLast } = useLoad(getLastBackupAt);

  const create = async () => {
    const problem = checkPassword(pw, pw2);
    if (problem) {
      Alert.alert('Passwort', problem);
      return;
    }
    setCreating(true);
    try {
      const r = await createAndShareBackup(pw);
      Alert.alert(
        'Hast du die Sicherung gespeichert?',
        `Die Datei enthält ${r.rows} Datensätze. Nur wenn du sie gespeichert oder verschickt hast, sind deine Daten gesichert.`,
        [
          { text: 'Nein', style: 'cancel' },
          {
            text: 'Ja, gespeichert',
            onPress: async () => {
              setPw('');
              setPw2('');
              await markBackupDone(r.exportedAt);
              reloadLast();
            },
          },
        ],
        { cancelable: false },
      );
    } catch (e) {
      Alert.alert('Sicherung fehlgeschlagen', errText(e));
    } finally {
      setCreating(false);
    }
  };

  const choose = async () => {
    try {
      const p = await pickBackup();
      if (p) {
        setPicked(p);
        setRestorePw('');
      }
    } catch (e) {
      Alert.alert('Datei nicht lesbar', errText(e));
    }
  };

  const restore = async () => {
    if (!picked) return;
    setRestoring(true);
    try {
      // Zuerst nur entschlüsseln und prüfen – erst nach Bestätigung werden Daten ersetzt.
      const payload = await decryptBackup(picked.envelope, restorePw);
      setRestoring(false);
      Alert.alert(
        'Alle Daten ersetzen?',
        `Die Sicherung vom ${fmt.dateTime(payload.exportedAt)} wird eingespielt. Alle aktuell auf diesem Gerät gespeicherten Einträge werden dabei gelöscht und ersetzt. Das kann nicht rückgängig gemacht werden.`,
        [
          { text: 'Abbrechen', style: 'cancel' },
          {
            text: 'Ersetzen',
            style: 'destructive',
            onPress: async () => {
              setRestoring(true);
              try {
                const r = await restoreBackup(payload);
                await refreshLock();
                setPicked(null);
                setRestorePw('');
                reloadLast();
                Alert.alert('Wiederhergestellt', `${r.rows} Datensätze wurden eingespielt.`);
              } catch (e) {
                Alert.alert('Wiederherstellung fehlgeschlagen', errText(e));
              } finally {
                setRestoring(false);
              }
            },
          },
        ],
      );
    } catch (e) {
      setRestoring(false);
      Alert.alert('Wiederherstellung nicht möglich', errText(e));
    }
  };

  return (
    <Screen>
      <Muted>
        Die Sicherung enthält alle Einträge, Medikamente, Tagebuch, Fragebögen, Wetterdaten und Einstellungen. Sie wird mit deinem
        Passwort verschlüsselt (AES-256). Speichere die Datei z. B. in {CLOUD}, auf dem
        Computer oder schicke sie dir selbst.
      </Muted>

      <Card>
        <Title>Sicherung erstellen</Title>
        <Muted>{lastBackupAt ? `Letzte Sicherung: ${fmt.dateTime(lastBackupAt)} Uhr` : 'Noch keine Sicherung erstellt.'}</Muted>
        <Field label={`Passwort (mind. ${MIN_PASSWORD_LENGTH} Zeichen)`} value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="newPassword" />
        <Field label="Passwort wiederholen" value={pw2} onChangeText={setPw2} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="newPassword" />
        <Notice>Ohne dieses Passwort lässt sich die Sicherung nicht wiederherstellen – auch nicht durch uns. Bitte gut aufbewahren.</Notice>
        <Button title="Verschlüsselte Sicherung erstellen" onPress={create} loading={creating} />
      </Card>

      <Card>
        <Title>Sicherung wiederherstellen</Title>
        {picked ? (
          <>
            <Body>Datei: {picked.name}</Body>
            <Muted>Erstellt am {fmt.dateTime(picked.envelope.createdAt)}</Muted>
            <Field label="Passwort der Sicherung" value={restorePw} onChangeText={setRestorePw} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="password" />
            <Button title="Entschlüsseln und wiederherstellen" disabled={!restorePw} onPress={restore} loading={restoring} />
            <Button title="Andere Datei wählen" variant="ghost" onPress={choose} />
          </>
        ) : (
          <Button title="Sicherungsdatei auswählen" variant="secondary" onPress={choose} />
        )}
        <Muted>Beim Wiederherstellen werden alle aktuellen Daten auf diesem Gerät ersetzt. Du wirst vorher noch einmal gefragt.</Muted>
      </Card>
    </Screen>
  );
}
