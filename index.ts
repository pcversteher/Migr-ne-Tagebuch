// Einstieg der App: Expo Router plus das Android-Widget, das Android auch bei
// geschlossener App aufruft (es muss deshalb hier und nicht in einem Screen registriert werden).
import 'expo-router/entry';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widget/taskHandler';

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
