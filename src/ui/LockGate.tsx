import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { authenticate, getLockSettings, protectScreen, shouldRelock, type LockSettings } from '@/services/appLock';
import { Button } from './components';
import { Icon } from './Icon';
import type { Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';

type State = 'loading' | 'locked' | 'unlocked';

const LockContext = createContext<{ refresh: () => Promise<void> }>({ refresh: async () => {} });

/** Einstellungen-Screen ruft refresh() nach Änderungen auf. */
export const useLockGate = () => useContext(LockContext);

/**
 * Legt einen Sperrbildschirm über die App, solange nicht entsperrt wurde.
 * Die Navigation bleibt darunter erhalten (z. B. für Benachrichtigungen).
 * Im App-Umschalter wird der Inhalt verdeckt.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const [state, setState] = useState<State>('loading');
  const [hidden, setHidden] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const settings = useRef<LockSettings | null>(null);
  const backgroundSince = useRef<number | null>(null);
  const authenticating = useRef(false);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    setMessage(null);
    try {
      const r = await authenticate();
      if (r.ok) setState('unlocked');
      else if (r.message) setMessage(r.message);
    } catch {
      setMessage('Entsperren fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      authenticating.current = false;
    }
  }, []);

  const refresh = useCallback(async () => {
    settings.current = await getLockSettings();
    await protectScreen(settings.current.enabled);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await refresh();
      } catch {
        settings.current = null;
      }
      if (settings.current?.enabled) {
        setState('locked');
        unlock();
      } else {
        setState('unlocked');
      }
    })();
  }, [refresh, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const s = settings.current;
      if (!s?.enabled) {
        setHidden(false);
        return;
      }
      // Während des Face-ID-Dialogs meldet iOS „inactive“ – dann nichts verdecken.
      if (next === 'background') {
        backgroundSince.current = Date.now();
        setHidden(true);
      } else if (next === 'inactive' && !authenticating.current) {
        setHidden(true);
      } else if (next === 'active') {
        setHidden(false);
        if (shouldRelock(s, backgroundSince.current)) {
          setState('locked');
          unlock();
        }
        backgroundSince.current = null;
      }
    });
    return () => sub.remove();
  }, [unlock]);

  const covered = state !== 'unlocked' || hidden;
  const locked = state === 'locked';
  useEffect(() => {
    if (!locked) return;
    // Gesperrt darf auch die Zurück-Taste nichts an der Seite darunter ändern
    Keyboard.dismiss();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [locked]);

  return (
    <LockContext.Provider value={{ refresh }}>
      <View style={{ flex: 1 }}>
        {/* Verdeckte Inhalte auch vor Screenreadern verbergen */}
        <View
          style={{ flex: 1 }}
          accessibilityElementsHidden={covered}
          importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        >
          {children}
        </View>
        {covered ? (
          <Overlay>
            <View style={styles.cover} accessibilityViewIsModal>
              <Icon name="lock-outline" size={56} color={colors.primary} />
              <Text style={styles.title}>Migräne-Tagebuch</Text>
              {state === 'locked' ? (
                <>
                  <Text style={styles.text}>Die App ist gesperrt.</Text>
                  {message ? <Text style={styles.error}>{message}</Text> : null}
                  <Button title="Entsperren" onPress={unlock} style={{ alignSelf: 'stretch' }} />
                </>
              ) : null}
            </View>
          </Overlay>
        ) : null}
      </View>
    </LockContext.Provider>
  );
}

/** Auf dem iPhone liegen modale Seiten (z. B. „Eintrag“) über der App – die Abdeckung muss noch darüber. */
function Overlay({ children }: { children: ReactNode }) {
  return Platform.OS === 'ios' ? <FullWindowOverlay>{children}</FullWindowOverlay> : children;
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  text: { fontSize: 15, color: colors.muted },
  error: { fontSize: 14, color: colors.danger, textAlign: 'center' },
});
