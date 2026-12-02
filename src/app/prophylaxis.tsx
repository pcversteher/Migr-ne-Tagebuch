import { router } from 'expo-router';
import { labelOf, PROPHYLAXIS_CLASSES, STOP_REASONS } from '@/domain/labels';
import { loadProphylaxisEvaluations } from '@/export/prophylaxisData';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { Body, Button, Card, Muted, Screen, Title } from '@/ui/components';
import { ProphylaxisResult } from '@/ui/ProphylaxisResult';

const d = (key: string) => fmt.date(new Date(`${key}T12:00:00`));

export default function ProphylaxisScreen() {
  const { data, error } = useLoad(loadProphylaxisEvaluations);

  return (
    <Screen>
      <Muted>
        Trage hier vorbeugende Medikamente ein, die du dauerhaft nimmst. Die App vergleicht deine Kopfschmerz- und Migränetage vor
        Beginn mit der Zeit unter Therapie.
      </Muted>
      <Button title="Dauermedikation hinzufügen" onPress={() => router.push('/prophylaxis-edit')} />
      {error ? <Muted>Fehler beim Laden: {error}</Muted> : null}
      {data && data.length === 0 ? <Muted>Noch keine Dauermedikation eingetragen.</Muted> : null}
      {data?.map(({ item, evaluation }) => (
        <Card key={item.id}>
          <Title>
            {item.name}
            {item.dose ? ` · ${item.dose}` : ''}
          </Title>
          <Muted>{labelOf(PROPHYLAXIS_CLASSES, item.drugClass)}</Muted>
          <Body>
            {item.endDate ? `${d(item.startDate)} – ${d(item.endDate)}` : `seit ${d(item.startDate)} (läuft)`}
            {item.endDate && item.stopReason ? ` · ${labelOf(STOP_REASONS, item.stopReason)}` : ''}
          </Body>
          {item.sideEffects ? <Muted>Nebenwirkungen: {item.sideEffects}</Muted> : null}
          <ProphylaxisResult e={evaluation} />
          <Button
            title="Bearbeiten / beenden"
            variant="secondary"
            onPress={() => router.push({ pathname: '/prophylaxis-edit', params: { id: String(item.id) } })}
          />
        </Card>
      ))}
    </Screen>
  );
}
