import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { usePreventRemove } from 'expo-router';

/**
 * Fragt nach, bevor eine Seite mit ungespeicherten Eingaben verlassen wird.
 * Liefert release(): nach dem Speichern oder Löschen vor dem Navigieren aufrufen.
 */
export function useUnsavedGuard(dirty: boolean) {
  const [released, setReleased] = useState(false);
  const disable = usePreventRemove(dirty && !released, ({ repeat }) => {
    Alert.alert('Änderungen verwerfen?', 'Deine Eingaben sind noch nicht gespeichert.', [
      { text: 'Weiter bearbeiten', style: 'cancel' },
      {
        text: 'Verwerfen',
        style: 'destructive',
        onPress: () => {
          setReleased(true);
          repeat();
        },
      },
    ]);
  });
  return useCallback(() => {
    setReleased(true);
    disable();
  }, [disable]);
}
