import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';
import { appLink, quickWidget } from '../QuickWidget';

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };

const all = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(all)];
const texts = (n: Node) => all(n).filter((x) => x.type === 'TextWidget').map((x) => x.props.text);
const links = (n: Node) =>
  all(n)
    .filter((x) => x.props.clickAction === 'OPEN_URI')
    .map((x) => (x.props.clickActionData as { uri: string }).uri);

describe('Widget', () => {
  it('baut sich in hell und dunkel ohne Fehler auf, mit Status und drei Knöpfen', () => {
    const w = quickWidget({ status: 'Attacke läuft seit 14:20', attackHref: '/' });
    for (const tree of [buildWidgetTree(w.light), buildWidgetTree(w.dark)] as Node[]) {
      expect(texts(tree)).toEqual(['Migräne-Tagebuch', 'Attacke läuft seit 14:20', 'Kopfschmerz', 'Medikament', 'Tagebuch']);
      expect(links(tree)).toEqual([
        'migraenetagebuch:///',
        'migraenetagebuch:///',
        'migraenetagebuch:///intake',
        'migraenetagebuch:///day/today',
      ]);
    }
  });

  it('ohne Status (App-Sperre) nur Titel und Knöpfe', () => {
    const tree = buildWidgetTree(quickWidget({ status: null, attackHref: '/entry' }).light) as Node;
    expect(texts(tree)).toEqual(['Migräne-Tagebuch', 'Kopfschmerz', 'Medikament', 'Tagebuch']);
    expect(links(tree)[1]).toBe('migraenetagebuch:///entry');
  });

  it('Deep Links', () => {
    expect(appLink('/entry')).toBe('migraenetagebuch:///entry');
    expect(appLink('day/today')).toBe('migraenetagebuch:///day/today');
  });
});
