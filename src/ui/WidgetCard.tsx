import { Alert, Platform } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';
import { WIDGET_NAME } from '@/widget/QuickWidget';
import { Button, Card, Muted, Title } from './components';

const MANUAL =
  'Lange auf eine freie Stelle des Startbildschirms drücken, „Widgets“ wählen und „Migräne-Tagebuch“ auf den Startbildschirm ziehen.';

/** Hinweis und Knopf zum Hinzufügen des Startbildschirm-Widgets (nur Android). */
export function WidgetCard() {
  if (Platform.OS !== 'android') return null;

  const add = async () => {
    let ok = false;
    try {
      ok = await requestPinWidget({ widgetName: WIDGET_NAME });
    } catch {
      ok = false;
    }
    if (!ok) Alert.alert('Widget hinzufügen', MANUAL);
  };

  return (
    <Card>
      <Title>Widget</Title>
      <Muted>
        Das Widget auf dem Startbildschirm zeigt, ob gerade eine Attacke läuft oder ob du heute schon etwas eingetragen
        hast, und öffnet mit einem Tipp den passenden Eintrag. Ist die App-Sperre eingeschaltet, zeigt es keinen Status.
      </Muted>
      <Button title="Widget zum Startbildschirm hinzufügen" variant="secondary" onPress={add} />
    </Card>
  );
}
