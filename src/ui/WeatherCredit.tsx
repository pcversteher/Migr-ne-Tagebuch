import { Linking, Text } from 'react-native';
import { Muted } from './components';
import { useAppTheme } from './ThemeProvider';

/** Quellenangabe der Wetterdaten (von Open-Meteo per CC BY 4.0 und vom DWD verlangt). */
export function WeatherCredit() {
  const { colors } = useAppTheme();
  const link = (label: string, url: string) => (
    <Text
      accessibilityRole="link"
      style={{ color: colors.primary, textDecorationLine: 'underline' }}
      onPress={() => void Linking.openURL(url).catch(() => {})}
    >
      {label}
    </Text>
  );
  return (
    <Muted>
      Wetterdaten: {link('Open-Meteo.com', 'https://open-meteo.com/')} (
      {link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')}), teils umgerechnet ·
      Biowetter: {link('Deutscher Wetterdienst', 'https://www.dwd.de/')}
    </Muted>
  );
}
