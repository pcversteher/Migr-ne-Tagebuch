import { router } from 'expo-router';
import { getOpenEpisode } from '@/db/repo';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { Card, Muted, Screen, Title } from '@/ui/components';
import { IntakeForm } from '@/ui/IntakeList';

/** Schnell eine Akutmedikament-Einnahme erfassen (z. B. über den App-Kurzbefehl). */
export default function IntakeScreen() {
  const { data } = useLoad(async () => ({ open: await getOpenEpisode() }));
  if (!data) return null;
  return (
    <Screen>
      <Card>
        <Title>Welches Medikament?</Title>
        <Muted>
          {data.open
            ? `Wird der laufenden Attacke (seit ${fmt.dateTime(data.open.startAt)} Uhr) zugeordnet.`
            : 'Es läuft gerade keine Attacke – die Einnahme wird ohne Attacke gespeichert.'}
        </Muted>
        <IntakeForm episodeId={data.open?.id ?? null} onSaved={() => router.back()} />
      </Card>
    </Screen>
  );
}
