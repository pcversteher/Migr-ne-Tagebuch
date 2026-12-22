import * as Notifications from 'expo-notifications';
import { deleteAllData } from '@/db/repo';
import { clearSharedFiles } from '@/export/tempFiles';
import { updateWidget } from '@/widget/widgetService';
import { takeLastCrash } from './crashLog';
import { syncWeatherTask } from './weatherWarning';

/** „Alle Daten löschen“: Datenbank, Ort, Erinnerungen und liegengebliebene Exportdateien. */
export async function deleteEverything() {
  await deleteAllData();
  clearSharedFiles();
  takeLastCrash();
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  await syncWeatherTask(false);
  updateWidget();
}
