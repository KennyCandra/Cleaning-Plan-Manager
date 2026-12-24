import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, type Palette } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const LOOKS = {
  primary: { bg: 'primary', fg: 'onPrimary', border: 'primary' },
  outline: { bg: 'surface', fg: 'ink', border: 'border' },
  /** Only the words, for a second choice or a link to another screen. */
  text: { fg: 'primary' },
  dangerText: { fg: 'danger' },
} satisfies Record<string, { fg: keyof Palette; bg?: keyof Palette; border?: keyof Palette }>;

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: keyof typeof LOOKS;
  size?: 'large' | 'small';
  icon?: IconName;
  /** An icon after the label, such as the arrow of a menu. */
  trailingIcon?: IconName;
  /** Read by screen readers when the label alone is not clear. */
  accessibilityLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  trailingIcon,
  accessibilityLabel,
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const look: { fg: keyof Palette; bg?: keyof Palette; border?: keyof Palette } = LOOKS[variant];
  const foreground = colors[look.fg];
  const inactive = disabled || loading;
  const iconSize = size === 'small' ? 17 : 19;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'small' && styles.small,
        look.bg ? { backgroundColor: colors[look.bg] } : styles.bare,
        { borderColor: look.border ? colors[look.border] : 'transparent' },
        pressed && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon && <Icon name={icon} color={foreground} size={iconSize} />}
          <Text style={[styles.label, size === 'small' && styles.smallLabel, { color: foreground }]}>{label}</Text>
          {trailingIcon && <Icon name={trailingIcon} color={foreground} size={iconSize} />}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  small: { minHeight: 44 },
  bare: { minHeight: 44, paddingHorizontal: 4 },
  pressed: { opacity: 0.75 },
  inactive: { opacity: 0.55 },
  label: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  smallLabel: { fontSize: 13, lineHeight: 18 },
});
