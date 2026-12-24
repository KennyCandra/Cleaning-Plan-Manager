import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Button, type ButtonProps } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  message: string;
  action?: ButtonProps;
  tone?: 'primary' | 'danger';
}

/** Fills the space of a screen that has nothing to show, and says what to do about it. */
export function EmptyState({ icon, title, message, action, tone = 'primary' }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <View style={[styles.round, { backgroundColor: colors[`${tone}Soft`] }]}>
        <Icon name={icon} color={colors[tone]} size={28} />
      </View>
      <Text variant="heading" accessibilityRole="header" style={styles.centered}>
        {title}
      </Text>
      <Text variant="detail" tone="secondary" style={[styles.centered, styles.message]}>
        {message}
      </Text>
      {action && <Button variant="outline" {...action} />}
    </View>
  );
}

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export const ErrorState = ({ title, message, onRetry }: ErrorStateProps) => (
  <EmptyState
    tone="danger"
    icon="alert"
    title={title}
    message={message}
    action={{ variant: 'primary', icon: 'redo', label: 'Try again', onPress: onRetry }}
  />
);

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 40 },
  round: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  centered: { textAlign: 'center' },
  message: { maxWidth: 320 },
});
