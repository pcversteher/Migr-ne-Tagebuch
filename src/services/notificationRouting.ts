import * as Notifications from 'expo-notifications';

// Angetippte Benachrichtigungen öffnen die passende Seite.
// Wichtig: Erst aufrufen, wenn ein Navigator bereitsteht. Navigiert man vorher (z. B. im
// Root-Layout, solange Einstellungen oder App-Sperre noch laden), wirft Expo Router
// „Attempted to navigate before mounting the Root Layout“ – und die App stürzt ab, sobald sie
// über eine Benachrichtigung gestartet wird.

const urlOf = (response: Notifications.NotificationResponse | null): string | null => {
  const url = response?.notification.request.content.data?.url;
  return typeof url === 'string' && url.startsWith('/') ? url : null;
};

/** Ruft `open` für die Benachrichtigung auf, mit der die App gestartet wurde, und für jede weitere. */
export function listenNotificationTaps(open: (url: string) => void): () => void {
  const run = (response: Notifications.NotificationResponse | null) => {
    const url = urlOf(response);
    if (!url) return;
    Notifications.clearLastNotificationResponse();
    // Navigation erst nach dem Aufbau des Navigators
    setTimeout(() => {
      try {
        open(url);
      } catch {
        // Lieber auf der Startseite bleiben als abstürzen
      }
    });
  };
  try {
    run(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(run);
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
