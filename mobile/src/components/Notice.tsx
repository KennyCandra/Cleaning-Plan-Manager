import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, type Palette } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const LOOKS = {
  info: { bg: 'primarySoft', fg: 'primary', icon: 'clock' },
  success: { bg: 'successSoft', fg: 'success', icon: 'check' },
  caution: { bg: 'lateSoft', fg: 'late', icon: 'alert' },
  danger: { bg: 'dangerSoft', fg: 'danger', icon: 'alert' },
  pending: { bg: 'pendingSoft', fg: 'pending', icon: 'cloud' },
} satisfies Record<string, { bg: keyof Palette; fg: keyof Palette; icon: IconName }>;

export type NoticeTone = keyof typeof LOOKS;

interface NoticeProps {
  tone: NoticeTone;
  title?: string;
  message: string;
  icon?: IconName;
  /** Puts the title on its own line, for a longer explanation. */
  stacked?: boolean;
}

/** An inline message: a failed action, a sent email, or that the phone is offline. */
export function Notice({ tone, title, message, icon, stacked = false }: NoticeProps) {
  const { colors } = useTheme();
  const look = LOOKS[tone];
  const color = colors[look.fg];

  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: colors[look.bg] }]}
    >
      <Icon name={icon ?? look.icon} color={color} />
      <View style={styles.words}>
        {stacked && title && (
          <Text variant="subtitle" style={{ color }}>
            {title}
          </Text>
        )}
        <Text variant="caption" style={{ color }}>
          {!stacked && title && <Text variant="label" style={{ color }}>{`${title} · `}</Text>}
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg },
  words: { flex: 1, gap: 4 },
});
