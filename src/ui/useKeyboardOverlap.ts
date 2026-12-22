import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, type View } from 'react-native';

/**
 * Wie weit die Tastatur eine Ansicht verdeckt (nur Android: Bei randloser Darstellung verkleinert das
 * System das Fenster nicht mehr. Auf dem iPhone übernimmt das die ScrollView selbst).
 */
export function useKeyboardOverlap() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);

  const measure = useCallback(() => {
    if (keyboardTop.current == null) {
      setOverlap(0);
      return;
    }
    ref.current?.measureInWindow((_x, y, _w, height) => {
      if (keyboardTop.current != null) setOverlap(Math.max(0, y + height - keyboardTop.current));
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      measure();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      measure();
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);

  return { ref, overlap, onLayout: measure };
}
