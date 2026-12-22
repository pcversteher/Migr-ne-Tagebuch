import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { buildReportHtml } from './buildReport';
import { buildCsv } from './csv';
import { loadProphylaxisEvaluations } from './prophylaxisData';
import { loadPeriod, type RangeSpec } from './report';

async function ensureSharing() {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
}

/** Erstellt den Arztbericht als PDF und öffnet den Teilen-Dialog. */
export async function sharePdfReport(range: RangeSpec) {
  await ensureSharing();
  const [{ ds, summary, previous, questionnaires }, prophylaxis] = await Promise.all([
    loadPeriod(range),
    loadProphylaxisEvaluations(),
  ]);
  const { uri } = await Print.printToFileAsync({
    html: buildReportHtml(summary, ds, new Date(), questionnaires, prophylaxis, previous),
    width: 595,
    height: 842,
  });
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Kopfschmerzbericht teilen',
  });
}

/** Exportiert alle Rohdaten des Zeitraums als CSV. */
export async function shareCsv(range: RangeSpec) {
  await ensureSharing();
  const { ds, period } = await loadPeriod(range);
  const file = new File(Paths.cache, `migraene-tagebuch-${format(new Date(), 'yyyy-MM-dd')}.csv`);
  if (file.exists) file.delete();
  file.create();
  await file.write(buildCsv(ds, period));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Daten exportieren',
  });
}
