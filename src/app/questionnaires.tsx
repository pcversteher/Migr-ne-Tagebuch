import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { deleteQuestionnaire, listQuestionnaires } from '@/db/repo';
import { gradeLabel, isDue, QUESTIONNAIRE_ENABLED, QUESTIONNAIRE_INFO, type QuestionnaireType } from '@/domain/questionnaires';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { Body, Button, Card, Muted, Notice, Row, Screen, Title } from '@/ui/components';
import { VBarChart } from '@/ui/Charts';

const TYPES: QuestionnaireType[] = ['midas', 'hit6'];

export default function QuestionnairesScreen() {
  const { data: all, reload } = useLoad(() => listQuestionnaires());

  return (
    <Screen>
      <Muted>
        Ärztinnen und Ärzte nutzen diese Fragebögen, um die Beeinträchtigung durch Kopfschmerzen im Verlauf zu beurteilen. Die
        Ergebnisse erscheinen auch im PDF-Bericht.
      </Muted>
      {TYPES.map((type) => {
        const info = QUESTIONNAIRE_INFO[type];
        const list = (all ?? []).filter((q) => q.type === type);
        const last = list[0] ?? null;
        const enabled = QUESTIONNAIRE_ENABLED[type];
        // Abgeschaltete Fragebögen nur zeigen, wenn es frühere Ergebnisse gibt
        if (!enabled && list.length === 0) return null;
        const due = enabled && isDue(type, last);
        return (
          <Card key={type}>
            <Title>{info.title}</Title>
            <Muted>
              Bezugszeitraum: {info.period} · empfohlen alle {info.intervalDays === 90 ? '3 Monate' : '4 Wochen'}
            </Muted>
            {last ? (
              <Body>
                Zuletzt am {fmt.date(last.completedAt)}: <Body style={{ fontWeight: '700' }}>{last.score} Punkte</Body>
                {type === 'midas' ? ` (Grad ${last.grade})` : ''} – {gradeLabel(type, last.score)}
              </Body>
            ) : (
              <Muted>Noch nicht ausgefüllt.</Muted>
            )}
            {due && last ? <Notice tone="info">Wieder fällig.</Notice> : null}
            {list.length > 1 ? (
              <VBarChart
                height={80}
                items={[...list]
                  .reverse()
                  .slice(-8)
                  .map((q) => ({ label: fmt.date(q.completedAt).slice(0, 5), value: q.score }))}
              />
            ) : null}
            {enabled ? (
              <Button
                title={last ? 'Erneut ausfüllen' : 'Jetzt ausfüllen'}
                variant={due ? 'primary' : 'secondary'}
                onPress={() => router.push({ pathname: '/questionnaire/[type]', params: { type } })}
              />
            ) : (
              <Muted>Kann derzeit nicht neu ausgefüllt werden. Frühere Ergebnisse bleiben erhalten.</Muted>
            )}
            {list.map((q) => (
              <Row key={q.id} style={{ justifyContent: 'space-between' }}>
                <Muted>
                  {fmt.date(q.completedAt)} · {q.score} Punkte
                </Muted>
                <View>
                  <Button
                    title="Löschen"
                    variant="ghost"
                    onPress={() =>
                      Alert.alert('Ergebnis löschen?', `${fmt.date(q.completedAt)}: ${q.score} Punkte`, [
                        { text: 'Abbrechen', style: 'cancel' },
                        {
                          text: 'Löschen',
                          style: 'destructive',
                          onPress: async () => {
                            await deleteQuestionnaire(q.id);
                            reload();
                          },
                        },
                      ])
                    }
                  />
                </View>
              </Row>
            ))}
          </Card>
        );
      })}
    </Screen>
  );
}
