import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Option } from '@/domain/labels';
import { Icon, type IconName } from './Icon';
import { radius, spacing, type Palette } from './theme';
import { useAppTheme, useStyles } from './ThemeProvider';
import { useKeyboardOverlap } from './useKeyboardOverlap';

/** Scrollbare Seite; `footer` bleibt am unteren Rand immer sichtbar (z. B. „Speichern“). */
export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const styles = useStyles(makeStyles);
  const { dark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { ref, overlap, onLayout } = useKeyboardOverlap();
  return (
    <View ref={ref} onLayout={onLayout} style={[styles.screen, { paddingBottom: overlap }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        indicatorStyle={dark ? 'white' : 'black'}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: spacing.sm + (overlap ? 0 : insets.bottom) }]}>{footer}</View>
      ) : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const styles = useStyles(makeStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children, icon }: { children: ReactNode; icon?: IconName }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  if (!icon) return <Text accessibilityRole="header" style={styles.title}>{children}</Text>;
  return (
    <View style={styles.titleRow}>
      <Icon name={icon} size={22} color={colors.primary} />
      <Text accessibilityRole="header" style={[styles.title, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return <Text style={styles.label}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  const styles = useStyles(makeStyles);
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: object }) {
  const styles = useStyles(makeStyles);
  return <Text style={[styles.body, style]}>{children}</Text>;
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
  icon,
  accessibilityLabel,
}: {
  title: string;
  /** Nur nötig, wenn der Text allein nicht verständlich ist (z. B. „‹“) */
  accessibilityLabel?: string;
  onPress: () => void;
  icon?: IconName;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  const bg = {
    primary: colors.primary,
    secondary: colors.primarySoft,
    danger: colors.danger,
    ghost: 'transparent',
  }[variant];
  const fg = variant === 'primary' || variant === 'danger' ? colors.onPrimary : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Icon name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
  expanded,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Bei Chips, die etwas aufklappen */
  expanded?: boolean;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, expanded }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function MultiChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <View style={chipsStyle}>
      {options.map((o) => {
        const selected = value.includes(o.value);
        return (
          <Chip
            key={o.value}
            label={o.label}
            selected={selected}
            onPress={() => onChange(selected ? value.filter((v) => v !== o.value) : [...value, o.value])}
          />
        );
      })}
    </View>
  );
}

export function SingleChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={chipsStyle}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={value === o.value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  return (
    <View style={styles.toggleRow}>
      {/* Der Schalter liest die Beschriftung selbst vor */}
      <Text style={[styles.body, { flex: 1 }]} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </Text>
      <Switch
        accessibilityLabel={label}
        value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} />
    </View>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const styles = useStyles(makeStyles);
  const { colors, dark } = useAppTheme();
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: spacing.xs }}>
      {label ? <Label>{label}</Label> : null}
      <TextInput
        accessibilityLabel={label ?? rest.placeholder}
        placeholderTextColor={colors.muted}
        keyboardAppearance={dark ? 'dark' : 'light'}
        selectionColor={colors.primary}
        style={[styles.input, style]}
        {...rest}
      />
    </View>
  );
}

export function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Label>{title}</Label>
      {hint ? <Muted>{hint}</Muted> : null}
      {children}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[rowStyle, style]}>{children}</View>;
}

export function Notice({ children, tone = 'warning' }: { children: ReactNode; tone?: 'warning' | 'info' }) {
  const styles = useStyles(makeStyles);
  const { colors } = useAppTheme();
  return (
    <View style={[styles.notice, tone === 'info' && { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft }]}>
      <Text style={styles.body}>{children}</Text>
    </View>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.stat} accessible accessibilityLabel={[`${label}: ${value}`, sub].filter(Boolean).join(', ')}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

const chipsStyle: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm };
const rowStyle: ViewStyle = { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' };

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    footer: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      backgroundColor: colors.card,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    screenContent: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    title: { fontSize: 18, fontWeight: '700', color: colors.text },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    label: { fontSize: 14, fontWeight: '600', color: colors.text },
    muted: { fontSize: 13, color: colors.muted },
    body: { fontSize: 15, color: colors.text },
    button: {
      minHeight: 48,
      borderRadius: radius.md,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonText: { fontSize: 16, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
    buttonInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
    chip: {
      minHeight: 40,
      justifyContent: 'center',
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 14, color: colors.text },
    chipTextSelected: { color: colors.onPrimary, fontWeight: '600' },
    toggleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.input,
    },
    notice: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warningBorder,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    stat: {
      flexGrow: 1,
      flexBasis: '45%',
      backgroundColor: colors.card,
      borderRadius: radius.md,
      padding: spacing.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    statValue: { fontSize: 24, fontWeight: '700', color: colors.text },
    statLabel: { fontSize: 13, color: colors.muted, marginTop: 2 },
    statSub: { fontSize: 12, color: colors.muted },
  });
