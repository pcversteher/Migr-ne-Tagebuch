import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { renderQuickWidget } from './widgetService';

/**
 * Wird von Android aufgerufen (auch wenn die App geschlossen ist): beim Hinzufügen,
 * bei Größenänderung und regelmäßig (etwa alle 30 Minuten, damit „heute“ nach Mitternacht stimmt).
 * Klicks öffnen per Deep Link direkt die App und kommen hier nicht an.
 */
export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      renderWidget(await renderQuickWidget());
      break;
    default:
      break;
  }
}
