import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, plateCorners } from '@/theme/tokens';

import { Text } from './Text';

interface FloorPlateProps {
  floor: number;
  /** Solid blue, for the one room the screen is about. */
  filled?: boolean;
  large?: boolean;
}

/** The sign that says which floor a room is on. */
export function FloorPlate({ floor, filled = false, large = false }: FloorPlateProps) {
  const { colors } = useTheme();
  const color = filled ? colors.onPrimary : colors.primary;
  return (
    <View
      accessible
      accessibilityLabel={`Floor ${floor}`}
      style={[styles.plate, large && styles.large, { backgroundColor: filled ? colors.primary : colors.primarySoft }]}
    >
      <Text maxFontSizeMultiplier={1.4} style={[styles.caption, { color }]}>
        Floor
      </Text>
      <Text maxFontSizeMultiplier={1.4} style={[styles.number, large && styles.largeNumber, { color }]}>
        {floor}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    minWidth: 47,
    minHeight: 51,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    paddingVertical: 5,
    ...plateCorners(5, 17),
  },
  large: { minWidth: 55, minHeight: 62, ...plateCorners(6, 21) },
  caption: { fontFamily: fonts.semibold, fontSize: 9, lineHeight: 11, letterSpacing: 0.45, textTransform: 'uppercase' },
  number: { fontFamily: fonts.displayBold, fontSize: 23, lineHeight: 26, letterSpacing: -0.5 },
  largeNumber: { fontSize: 29, lineHeight: 32 },
});
