import { View } from 'react-native';
import { PRIVACY_SECTIONS, PRIVACY_UPDATED } from '@/domain/privacy';
import { Body, Card, Muted, Screen, Title } from '@/ui/components';
import { useAppTheme } from '@/ui/ThemeProvider';

export default function PrivacyScreen() {
  const { colors } = useAppTheme();
  return (
    <Screen>
      <Muted>Stand: {PRIVACY_UPDATED}</Muted>
      {PRIVACY_SECTIONS.map((s) => (
        <Card key={s.title}>
          <Title>{s.title}</Title>
          {s.body.map((block, i) =>
            Array.isArray(block) ? (
              <View key={i} style={{ gap: 6 }}>
                {block.map((item) => (
                  <View key={item} style={{ flexDirection: 'row', gap: 8 }}>
                    <Body style={{ color: colors.primary }}>•</Body>
                    <Body style={{ flex: 1 }}>{item}</Body>
                  </View>
                ))}
              </View>
            ) : (
              <Body key={i}>{block}</Body>
            ),
          )}
        </Card>
      ))}
    </Screen>
  );
}
