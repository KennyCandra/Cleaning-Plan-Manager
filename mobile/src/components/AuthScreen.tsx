import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { brand } from '@/theme/tokens';

import { CorridorArt } from './CorridorArt';
import { ScreenTitle, Text } from './Text';

interface AuthScreenProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** Shared frame for the sign-in, register and forgot-password screens. */
export function AuthScreen({ title, subtitle, children }: AuthScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    // On Android too: it draws the app from edge to edge, so the keyboard does not shrink the screen.
    <KeyboardAvoidingView style={[styles.fill, { backgroundColor: colors.ground }]} behavior="padding">
      <StatusBar style="light" />
      {/* Stays put while the form scrolls, so the status bar is always readable. */}
      <View style={{ height: insets.top, backgroundColor: brand.deepBlue }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 16 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <CorridorArt />
        <View style={styles.form}>
          <View style={styles.heading}>
            <ScreenTitle>{title}</ScreenTitle>
            <Text variant="detail" tone="secondary">
              {subtitle}
            </Text>
          </View>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  form: { gap: 14, paddingHorizontal: 20, paddingTop: 22 },
  heading: { gap: 8 },
});
