import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, type Palette } from '@/theme/tokens';

const variants = {
  title: { fontFamily: fonts.displayBold, fontSize: 31, lineHeight: 36, letterSpacing: -1.25 },
  heading: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 26, letterSpacing: -0.65 },
  subtitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, letterSpacing: -0.25 },
  name: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.4 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19 },
  detail: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18 },
  /** The small capitals above a list. */
  caps: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, letterSpacing: 1.25, textTransform: 'uppercase' },
  // Times and counts, in the display font with digits of equal width.
  number: { fontFamily: fonts.displaySemibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.35, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

const tones = {
  default: 'ink',
  secondary: 'textSecondary',
  primary: 'primary',
  success: 'success',
  late: 'late',
  danger: 'danger',
  pending: 'pending',
} satisfies Record<string, keyof Palette>;

export type TextTone = keyof typeof tones;

interface TextProps extends RNTextProps {
  variant?: keyof typeof variants;
  tone?: TextTone;
}

export function Text({ variant = 'body', tone = 'default', style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return <RNText style={[variants[variant], { color: colors[tones[tone]] }, style]} {...rest} />;
}

/** The title of a screen, which screen readers announce as its heading. */
export const ScreenTitle = (props: TextProps) => <Text variant="title" accessibilityRole="header" {...props} />;
