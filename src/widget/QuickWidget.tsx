'use no memo';
// Das Widget wird nicht als React-Komponente gerendert, sondern in Android-Ansichten übersetzt –
// daher keine Hooks und kein React Compiler in dieser Datei.

import { FlexWidget, TextWidget, type HexColor } from 'react-native-android-widget';
import { darkColors, lightColors, type Palette } from '@/ui/theme';

export const WIDGET_NAME = 'Schnellerfassung';
const SCHEME = 'migraenetagebuch';

/** Deep Link in die App, z. B. '/entry' → migraenetagebuch:///entry */
export const appLink = (href: string) => `${SCHEME}://${href.startsWith('/') ? href : `/${href}`}`;

type Colors = Record<'card' | 'muted' | 'text' | 'primary' | 'onPrimary', HexColor>;

/** Die App-Farben (alle als #RRGGBB hinterlegt) für das Widget. */
const colorsOf = (p: Palette): Colors => ({
  card: p.card as HexColor,
  muted: p.muted as HexColor,
  text: p.text as HexColor,
  primary: p.primary as HexColor,
  onPrimary: p.onPrimary as HexColor,
});

export interface QuickWidgetProps {
  status: string | null;
  attackHref: string;
}

function Button({ label, href, c }: { label: string; href: string; c: Colors }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: appLink(href) }}
      accessibilityLabel={label}
      style={{
        flex: 1,
        height: 'match_parent',
        backgroundColor: c.primary,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
      }}
    >
      <TextWidget
        text={label}
        maxLines={1}
        truncate="END"
        style={{ fontSize: 13, fontWeight: '600', color: c.onPrimary, textAlign: 'center' }}
      />
    </FlexWidget>
  );
}

function Layout({ status, attackHref, c }: QuickWidgetProps & { c: Colors }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: appLink('/') }}
      accessibilityLabel="Migräne-Tagebuch öffnen"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: c.card,
        borderRadius: 20,
        padding: 12,
        flexDirection: 'column',
        flexGap: 10,
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
        <TextWidget text="Migräne-Tagebuch" maxLines={1} style={{ fontSize: 12, color: c.muted }} />
        {status ? (
          <TextWidget
            text={status}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 15, fontWeight: '600', color: c.text }}
          />
        ) : null}
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row', flexGap: 8 }}>
        <Button label="Kopfschmerz" href={attackHref} c={c} />
        <Button label="Medikament" href="/intake" c={c} />
        <Button label="Tagebuch" href="/day/today" c={c} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Helle und dunkle Fassung; Android wählt passend zur Einstellung des Handys. */
export function quickWidget(props: QuickWidgetProps) {
  return {
    light: <Layout {...props} c={colorsOf(lightColors)} />,
    dark: <Layout {...props} c={colorsOf(darkColors)} />,
  };
}
