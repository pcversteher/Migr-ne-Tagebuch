import { StyleSheet, View } from 'react-native';
import type { Option } from '@/domain/labels';
import { Chip, Field, Muted, MultiChips } from './components';
import { radius, type Palette } from './theme';
import { useStyles } from './ThemeProvider';

/**
 * Begleiterscheinung mit Untermenü: Ein Chip schaltet das Symptom an;
 * dann klappen Auswahl und Freitext zur genaueren Beschreibung auf.
 */
export function SubmenuSymptom<T extends string>({
  label,
  hint,
  active,
  onToggle,
  options,
  details,
  onDetails,
  note,
  onNote,
}: {
  label: string;
  hint?: string;
  active: boolean;
  onToggle: (v: boolean) => void;
  options: Option<T>[];
  details: T[];
  onDetails: (v: T[]) => void;
  note: string;
  onNote: (v: string) => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row' }}>
        <Chip label={`${label} ${active ? '▾' : '▸'}`} accessibilityLabel={label} expanded={active} selected={active} onPress={() => onToggle(!active)} />
      </View>
      {active ? (
        <View style={styles.panel}>
          {hint ? <Muted>{hint}</Muted> : null}
          <MultiChips options={options} value={details} onChange={onDetails} />
          <Field accessibilityLabel={`${label}: Beschreibung`} value={note} onChangeText={onNote} placeholder="Beschreibung (optional), z. B. Dauer, Seite, Inhalt" multiline />
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  panel: {
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
});
