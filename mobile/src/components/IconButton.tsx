import { Pressable, StyleSheet, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

interface IconButtonProps {
  icon: IconName;
  /** Read by screen readers; the button itself only shows the icon. */
  label: string;
  onPress: () => void;
  /** Leave the colours out for the standard outlined button. */
  color?: ColorValue;
  background?: ColorValue;
  border?: ColorValue;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon, label, onPress, color, background, border, selected, style }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background ?? colors.surface, borderColor: border ?? colors.border },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Icon name={icon} color={color ?? colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  pressed: { opacity: 0.7 },
});
