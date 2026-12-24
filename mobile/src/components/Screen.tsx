import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

interface ScreenProps {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** False for screens that render their own list; children then fill the safe area unpadded. */
  scroll?: boolean;
  /** Buttons that stay in view below the content, on screens without a tab bar. */
  footer?: ReactNode;
}

export function Screen({ children, onRefresh, refreshing = false, scroll = true, footer }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.ground }]}>
      {scroll ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={screenContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textSecondary} />
          }
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
      {footer && (
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          {footer}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 14, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  footer: { gap: 8, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1 },
});

/** Shared with screens that render their own list, so every screen has the same gutters. */
export const screenContent = styles.content;
