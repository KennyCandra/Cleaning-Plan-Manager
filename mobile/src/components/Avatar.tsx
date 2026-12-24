import { initials } from '@shared/text';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Text } from './Text';

const SIZE = 48;

export function Avatar({ name }: { name: string }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.circle, { backgroundColor: colors.primarySoft }]} accessibilityLabel={name}>
      <Text variant="name" tone="primary" maxFontSizeMultiplier={1}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
});
