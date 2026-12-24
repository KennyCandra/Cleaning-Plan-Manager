import { useEffect, useState, type ReactNode } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

const PULSE_MS = 700;
const PULSE_LOW = 0.45;

interface SkeletonProps {
  width: number;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** A grey block standing in for content that is still loading. */
export function Skeleton({ width, height, radius = 5, style }: SkeletonProps) {
  const { colors } = useTheme();
  return <View style={[{ width, height, borderRadius: radius, backgroundColor: colors.border }, style]} />;
}

/** Pulses its skeletons together and announces them once to screen readers. */
export function SkeletonGroup({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence(
        [PULSE_LOW, 1].map((toValue) =>
          Animated.timing(opacity, { toValue, duration: PULSE_MS, useNativeDriver: true }),
        ),
      ),
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View accessible accessibilityLabel="Loading" style={[style, { opacity }]}>
      {children}
    </Animated.View>
  );
}
