import {
  ACCOMPANYING,
  EXTRA_SYMPTOMS,
  hallucinationLines,
  HEADACHE_TYPES,
  INTENSITY_LEVELS,
  intensityLevel,
  labelOf,
  labelsOf,
  LOCATIONS,
  MED_CLASSES,
  MED_EFFECTS,
  PROPHYLAXIS_CLASSES,
  QUALITIES,
  STOP_REASONS,
  TRIGGERS,
} from '@/domain/labels';
import { gradeLabel, type QuestionnaireResult, type QuestionnaireType } from '@/domain/questionnaires';
import type { Dataset } from '@/domain/types';
import type { ProphylaxisWithEval } from './prophylaxisData';
import { dayKey, fmt, formatDuration, minutesBetween, monthKey } from '@/lib/dates';
import { num1, pct } from '@/lib/format';
import type { Bucket } from '@/stats/correlation';
import { compareSummaries, formatCompare } from '@/stats/compare';
import type { Summary } from '@/stats/summary';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const OVERUSE_TEXT = {
  tenDay: 'Triptane/Ergotamine/Kombinationspräparate/Opioide',
  fifteenDay: 'Einfache Schmerzmittel/NSAR',
  combined: 'Verschiedene Akutmedikamente zusammen',
} as const;

function bucketRows(buckets: Bucket[]): string {
  return buckets
    .filter((b) => b.days > 0)
    .map((b) => `<tr><td>${esc(b.label)}</td><td>${b.days}</td><td>${b.headacheDays}</td><td>${pct(b.rate)}</td></tr>`)
    .join('');
}

/** HTML für den Arztbericht (wird mit expo-print in ein PDF umgewandelt). Reine Funktion. */
export function buildReportHtml(
  s: Summary,
  ds: Dataset,
  createdAt = new Date(),
  questionnaires: Partial<Record<QuestionnaireType, QuestionnaireResult | null>> = {},
  prophylaxis: ProphylaxisWithEval[] = [],
  previous: Summary | null = null,
): string {
  const compareHtml = previous
    ? `<h2>Vergleich mit dem Zeitraum davor</h2><p class="small">${fmt.date(new Date(`${previous.fromDay}T12:00:00`))} – ${fmt.date(new Date(`${previous.toDay}T12:00:00`))} → aktueller Zeitraum</p><table><tbody>${compareSummaries(s, previous)
        .map((r) => `<tr><td>${esc(r.label)}</td><td>${esc(formatCompare(r))}</td></tr>`)
        .join('')}</tbody></table>`
    : '';
  const day = (k: string) => fmt.date(new Date(`${k}T12:00:00`));
  const pct1 = (v: number | null) => (v == null ? '–' : `${v >= 0 ? '−' : '+'}${Math.abs(Math.round(v))} %`);
  const prophylaxisHtml = prophylaxis.length
    ? `<h2>Dauermedikation / Prophylaxe</h2><table><thead><tr><th>Medikament</th><th>Zeitraum</th><th>Kopfschmerztage/30 T. vorher → unter Therapie</th><th>Migränetage/30 T. vorher → unter Therapie</th><th>Veränderung Migränetage</th><th>Nebenwirkungen / Grund</th></tr></thead><tbody>${prophylaxis
        .map(({ item: p, evaluation: e }) => {
          const ok = e.status === 'ok' && e.baseline && e.treatment;
          const cmp = (a?: number, b?: number) => (ok && a != null && b != null ? `${num1(a)} → ${num1(b)}` : '');
          const note =
            e.status === 'tooEarly' ? 'zu früh (Einstellphase)' : e.status === 'noBaseline' ? 'keine Ausgangsdaten' : '';
          return `<tr><td>${esc(p.name)}${p.dose ? ` ${esc(p.dose)}` : ''}<br><span class="small">${esc(labelOf(PROPHYLAXIS_CLASSES, p.drugClass))}</span></td>
            <td>${day(p.startDate)} – ${p.endDate ? day(p.endDate) : 'laufend'}</td>
            <td>${cmp(e.baseline?.perMonth.headache, e.treatment?.perMonth.headache) || note}</td>
            <td>${cmp(e.baseline?.perMonth.migraine, e.treatment?.perMonth.migraine)}</td>
            <td>${ok ? `${pct1(e.migraineReduction)}${e.responder ? ' (≥ 50 %)' : ''}` : ''}</td>
            <td>${esc([p.sideEffects, p.endDate && p.stopReason ? labelOf(STOP_REASONS, p.stopReason) : ''].filter(Boolean).join('; '))}</td></tr>`;
        })
        .join('')}</tbody></table><p class="small">Vergleich: bis zu 90 Tage vor Beginn gegenüber der Zeit unter Therapie nach 4 Wochen Einstellphase (letzte bis zu 90 Tage).</p>`
    : '';
  const qRows = (['midas', 'hit6'] as const)
    .map((t) => questionnaires[t])
    .filter((q): q is QuestionnaireResult => !!q)
    .map(
      (q) =>
        `<tr><td>${q.type === 'midas' ? 'MIDAS (letzte 3 Monate)' : 'HIT-6 (letzte 4 Wochen)'}</td><td>${fmt.date(q.completedAt)}</td><td>${q.score}${q.type === 'midas' ? ` (Grad ${esc(q.grade)})` : ''}</td><td>${esc(gradeLabel(q.type, q.score))}</td></tr>`,
    )
    .join('');
  const questionnaireHtml = qRows
    ? `<h2>Fragebögen</h2><table><thead><tr><th>Fragebogen</th><th>Datum</th><th>Punkte</th><th>Einordnung</th></tr></thead><tbody>${qRows}</tbody></table>`
    : '';
  // Pro Tag: Episoden-Infos, Symptome, Medikamente
  const rowsByMonth = new Map<string, string[]>();
  for (const d of s.days) {
    const entries = ds.entries.filter((e) => dayKey(e.recordedAt) === d.date);
    const eps = ds.episodes.filter((ep) => d.episodeIds.includes(ep.id));
    const startedToday = eps.filter((ep) => dayKey(ep.startAt) === d.date);
    const durations = startedToday
      .map((ep) => (!ep.endAt ? 'offen' : ep.endAt > ep.startAt ? formatDuration(minutesBetween(ep.startAt, ep.endAt)) : 'unbekannt'))
      .join(', ');
    const types = [...new Set(eps.map((ep) => labelOf(HEADACHE_TYPES, ep.headacheType)))].join(', ');
    const acc = [
      ...ACCOMPANYING.filter((a) => entries.some((e) => e[a.key])).map((a) => a.label),
      ...EXTRA_SYMPTOMS.filter((o) => entries.some((e) => e.extraSymptoms.includes(o.value))).map((o) => o.label),
      ...[...new Set(entries.flatMap((e) => hallucinationLines(e)))],
    ];
    const quality = [...new Set(entries.flatMap((e) => e.qualities))];
    const loc = [...new Set(entries.flatMap((e) => e.locations))];
    const activity = entries.some((e) => e.worseWithActivity);
    const intakes = ds.intakes.filter((i) => dayKey(i.takenAt) === d.date);
    const meds = intakes
      .map((i) => `${esc(i.medName)}${i.dose ? ` ${esc(i.dose)}` : ''} (${fmt.time(i.takenAt)})${i.effect ? ` – ${labelOf(MED_EFFECTS, i.effect)}` : ''}`)
      .join('<br>');
    const symptoms = [
      loc.length ? labelsOf(LOCATIONS, loc) : '',
      quality.length ? labelsOf(QUALITIES, quality) : '',
      activity ? 'stärker bei Aktivität' : '',
      acc.join(', '),
    ]
      .filter(Boolean)
      .map(esc)
      .join('; ');
    const cls = d.headache ? `p${intensityLevel(d.maxIntensity)}` : '';
    const row = `<tr>
      <td>${fmt.dayShort(d.date)}</td>
      <td class="${cls}">${d.headache ? d.maxIntensity : ''}</td>
      <td>${d.headache ? esc(types) : ''}</td>
      <td>${esc(durations)}</td>
      <td>${symptoms}</td>
      <td>${meds}</td>
      <td>${esc(labelsOf(TRIGGERS, d.triggers))}${d.menstruation ? `${d.triggers.length ? ', ' : ''}Menstruation` : ''}</td>
    </tr>`;
    const m = monthKey(d.date);
    if (!rowsByMonth.has(m)) rowsByMonth.set(m, []);
    rowsByMonth.get(m)!.push(row);
  }

  const monthTables = [...rowsByMonth.entries()]
    .map(([m, rows]) => {
      const mr = s.months.find((x) => x.month === m);
      return `<h3>${fmt.month(`${m}-01`)}${mr ? ` – ${mr.headacheDays} Kopfschmerztage, ${mr.migraineDays} Migränetage, ${mr.acuteMedDays} Tage Akutmedikation` : ''}</h3>
      <table class="grid"><thead><tr><th>Tag</th><th>Stärke</th><th>Art</th><th>Dauer</th><th>Merkmale / Begleitsymptome</th><th>Medikament (Wirkung)</th><th>Auslöser</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>`;
    })
    .join('');

  const dist = (title: string, rows: { label: string; count: number; share: number }[]) =>
    rows.length
      ? `<h4>${title}</h4><table><tbody>${rows.map((r) => `<tr><td>${esc(r.label)}</td><td>${r.count}</td><td>${pct(r.share)}</td></tr>`).join('')}</tbody></table>`
      : '';

  const overuse = s.overuse.length
    ? `<div class="warn"><b>Hinweis auf möglichen Medikamentenübergebrauch</b> (ICHD-3-Grenzwerte, gezählt je ganzem Kalendermonat, keine Diagnose):<ul>${s.overuse
        .map((w) => `<li>${fmt.month(`${w.month}-01`)}: ${OVERUSE_TEXT[w.kind]} an ${w.days} Tagen (Grenze ${w.threshold})</li>`)
        .join('')}</ul></div>`
    : '<p>Kein Hinweis auf Medikamentenübergebrauch in den Kalendermonaten des Zeitraums.</p>';

  const eff = s.effectiveness.length
    ? `<table><thead><tr><th>Medikament</th><th>Klasse</th><th>Einnahmen</th><th>gut</th><th>mäßig</th><th>keine</th><th>ohne Angabe</th></tr></thead><tbody>${s.effectiveness
        .map(
          (m) =>
            `<tr><td>${esc(m.name)}</td><td>${labelOf(MED_CLASSES, m.medClass)}</td><td>${m.count}</td><td>${m.good}</td><td>${m.moderate}</td><td>${m.none}</td><td>${m.unrated}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : '<p>Keine Medikamente eingetragen.</p>';

  const triggers = s.triggers.length
    ? `<table><thead><tr><th>Auslöser</th><th>Tage mit</th><th>Kopfschmerz-Rate mit</th><th>Rate ohne</th><th>selber/Folgetag</th></tr></thead><tbody>${s.triggers
        .map(
          (t) =>
            `<tr><td>${esc(t.label)}</td><td>${t.with.days}</td><td>${pct(t.with.rate)}</td><td>${pct(t.without.rate)}</td><td>${pct(t.withNextDayRate)}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : '<p>Keine Tagebuchdaten zu Auslösern.</p>';

  const pt = s.patterns;
  const patternRows = (rows: { label: string; count: number; share: number }[]) =>
    rows.map((r) => `<tr><td>${esc(r.label)}</td><td>${r.count}</td><td>${pct(r.share)}</td></tr>`).join('');
  const patternsHtml = pt.attacks
    ? `${pt.hints.length ? `<ul>${pt.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      <div class="cols"><div><h4>Beginn nach Wochentag</h4><table><tbody>${patternRows(pt.weekdays)}</tbody></table></div>
      <div><h4>Beginn nach Tageszeit</h4><table><tbody>${patternRows(pt.timeOfDay)}</tbody></table>
      ${pt.menstrual ? `<h4>Um die Menstruation (Tag −2 bis +3)</h4><p>${pt.menstrual.cyclesWithAttack} von ${pt.menstrual.cycles} Zyklen mit Kopfschmerz im Fenster; Kopfschmerz-Rate im Fenster ${pct(pt.menstrual.windowRate)}, sonst ${pct(pt.menstrual.otherRate)}.</p>` : ''}</div></div>`
    : '<p>Keine Attacken im Zeitraum.</p>';

  const wx = s.weather;
  const weather = wx.daysWithWeather
    ? `<table><thead><tr><th>Wetterlage</th><th>Tage</th><th>Kopfschmerztage</th><th>Rate</th></tr></thead><tbody>
        ${bucketRows(wx.pressure)}${bucketRows(wx.temperatureJump)}${bucketRows(wx.biowetter)}${bucketRows(wx.stimulus)}
      </tbody></table><p class="small">Grundlage: ${wx.daysWithWeather} Tage mit Wetterdaten (Open-Meteo; Biowetter: Deutscher Wetterdienst).</p>`
    : '<p>Keine Wetterdaten im Zeitraum.</p>';

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">
<style>
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; font-size: 10pt; color: #1d2433; margin: 24px; }
  h1 { font-size: 18pt; margin: 0 0 4px; } h2 { font-size: 13pt; margin: 18px 0 6px; border-bottom: 1px solid #ccc; }
  h3 { font-size: 11pt; margin: 14px 0 4px; } h4 { margin: 8px 0 2px; font-size: 10pt; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 6px; }
  th, td { border: 1px solid #d5d8de; padding: 3px 5px; text-align: left; vertical-align: top; }
  th { background: #f0f1f5; }
  .grid td:nth-child(2) { text-align: center; font-weight: bold; width: 34px; }
  .p1 { background: #FCE9B8; } .p2 { background: #F6C177; } .p3 { background: #E9875B; } .p4 { background: #C2413A; color: #fff; }
  .kpi { display: flex; flex-wrap: wrap; gap: 6px; } .kpi div { border: 1px solid #d5d8de; border-radius: 6px; padding: 6px 10px; min-width: 120px; }
  .kpi b { display: block; font-size: 14pt; }
  .warn { background: #FDF3E1; border: 1px solid #F3D9A4; padding: 8px; border-radius: 6px; }
  .small { font-size: 8pt; color: #5f6779; }
  .cols { display: flex; gap: 16px; } .cols > div { flex: 1; }
  tr { page-break-inside: avoid; }
</style></head><body>
<h1>Kopfschmerz- und Migränetagebuch</h1>
<p>Zeitraum: ${fmt.date(new Date(`${s.fromDay}T12:00:00`))} – ${fmt.date(new Date(`${s.toDay}T12:00:00`))} (${s.totalDays} Tage) · erstellt am ${fmt.date(createdAt)}</p>

<h2>Übersicht</h2>
<div class="kpi">
  <div><b>${s.headacheDays}</b>Kopfschmerztage</div>
  <div><b>${s.migraineDays}</b>Migränetage</div>
  <div><b>${s.attacks}</b>Attacken</div>
  <div><b>${s.acuteMedDays}</b>Tage mit Akutmedikation</div>
  <div><b>${num1(s.avgIntensity)}</b>Ø max. Stärke (0–10)</div>
  <div><b>${s.avgDurationMin != null ? formatDuration(s.avgDurationMin) : '–'}</b>Ø Dauer</div>
  <div><b>${s.maxDurationMin != null ? formatDuration(s.maxDurationMin) : '–'}</b>längste Attacke</div>
  <div><b>${s.impairmentDays.limited + s.impairmentDays.bedridden}</b>Tage beeinträchtigt (davon ${s.impairmentDays.bedridden} bettlägerig)</div>
  <div><b>${pct(s.activityWorseShare)}</b>der Attacken stärker bei Aktivität</div>
  <div><b>${s.migraineFeatureAttacks}</b>Attacken mit Migräne-Merkmalen*</div>
</div>
<p class="small">* Schmerzcharakter und Begleitsymptome entsprechen ICHD-3 Kriterien C und D. Rein dokumentarisch, keine Diagnose.</p>

${compareHtml}

${questionnaireHtml}

${prophylaxisHtml}

<h2>Akutmedikamente</h2>
${overuse}
${eff}

<h2>Schmerzmerkmale</h2>
<div class="cols"><div>${dist('Schmerzort', s.locations)}${dist('Schmerzart', s.qualities)}</div>
<div>${dist('Begleiterscheinungen', s.accompanying)}${dist('Visuelle Halluzinationen – Art', s.visualDetails)}${dist('Akustische Halluzinationen – Art', s.acousticDetails)}${dist('Aura', s.aura)}</div></div>

<h2>Muster</h2>
${patternsHtml}

<h2>Auslöser</h2>
${triggers}

<h2>Wetter</h2>
${weather}

<h2>Kalender</h2>
<p class="small">Schmerzstärke: ${INTENSITY_LEVELS.slice(1).map((l) => `${l.range} ${l.label}`).join(' · ')}</p>
${monthTables}

<p class="small">Selbst erfasste Patientendaten aus der App „Migräne-Tagebuch“. Die Auswertungen sind Hinweise für das ärztliche Gespräch und ersetzen keine Diagnose.</p>
</body></html>`;
}
