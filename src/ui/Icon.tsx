import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

// Einheitliche Symbole (Material Design Icons). Rein dekorativ: Screenreader lesen den Text daneben.

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: ColorValue }) {
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={color as string}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
