import Svg, { Line } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

/** The tear line of a receipt. Drawn, because iOS has no dashed border on a single side. */
export function DashedLine() {
  const { colors } = useTheme();
  return (
    <Svg width="100%" height={1}>
      <Line x1="0" y1="0.5" x2="100%" y2="0.5" stroke={colors.borderStrong} strokeDasharray="3 3" />
    </Svg>
  );
}
