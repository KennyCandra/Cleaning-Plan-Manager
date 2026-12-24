import { CameraView } from 'expo-camera';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useIsOnline } from '@/api/queryClient';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Text } from '@/components/Text';
import { brand, palettes } from '@/theme/tokens';

const MAX_FRAME = 265;
const FRAME_SHARE = 0.73;
/** Wide enough to darken everything around the frame on any phone. */
const SHADE = 1000;

/** `refused`: the code was wrong. `answered`: a sheet explains something else, such as "too early". */
export type ScannerPhase = 'ready' | 'checking' | 'refused' | 'answered';

interface ScannerProps {
  phase: ScannerPhase;
  /** The camera is only on while the Scan tab is open. */
  active: boolean;
  onScan: (qrToken: string) => void;
}

/** The camera with its frame. Looks the same in both themes, because the picture behind it does. */
export function Scanner({ phase, active, onScan }: ScannerProps) {
  const insets = useSafeAreaInsets();
  const online = useIsOnline();
  const { width } = useWindowDimensions();
  const [torch, setTorch] = useState(false);
  const size = Math.min(MAX_FRAME, width * FRAME_SHARE);
  const checking = phase === 'checking';

  return (
    <View style={styles.camera}>
      {active && (
        <CameraView
          style={StyleSheet.absoluteFill}
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={phase === 'ready' ? ({ data }) => onScan(data) : undefined}
        />
      )}
      <View style={styles.center} pointerEvents="none">
        <View style={{ width: size, height: size }}>
          <View style={styles.shade} />
          <Svg width={size} height={size} viewBox="0 0 265 265">
            <Path
              d="M2.5 58V22.5A20 20 0 0 1 22.5 2.5H58M207 2.5H242.5A20 20 0 0 1 262.5 22.5V58M262.5 207V242.5A20 20 0 0 1 242.5 262.5H207M58 262.5H22.5A20 20 0 0 1 2.5 242.5V207"
              fill="none"
              stroke={phase === 'refused' ? palettes.dark.danger : brand.white}
              strokeWidth={5}
            />
          </Svg>
        </View>
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Text variant="heading" accessibilityRole="header" style={[styles.white, styles.title]}>
          Scan a room
        </Text>
        <IconButton
          icon="torch"
          label="Torch"
          selected={torch}
          onPress={() => setTorch((on) => !on)}
          color={torch ? brand.deepBlue : brand.white}
          background={torch ? brand.white : brand.lensControl}
          border={brand.lensControlBorder}
        />
      </View>

      <View style={styles.hint} accessibilityLiveRegion="polite">
        {checking && <ActivityIndicator color={brand.white} />}
        <Text variant="subtitle" style={styles.white}>
          {checking ? 'Checking the code' : 'Point at the door code'}
        </Text>
        {!checking && (
          <Text variant="caption" style={styles.white}>
            It scans automatically.
          </Text>
        )}
        {!online && (
          <View style={styles.offline}>
            <Icon name="cloudOff" color={brand.white} size={17} />
            <Text variant="caption" style={styles.white}>
              Offline · Saves on this phone
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  camera: { flex: 1, justifyContent: 'space-between', backgroundColor: brand.lens, overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // One thick border with a rounded hole in the middle.
  shade: {
    position: 'absolute',
    top: -SHADE,
    right: -SHADE,
    bottom: -SHADE,
    left: -SHADE,
    borderWidth: SHADE,
    borderRadius: SHADE + 22,
    borderColor: brand.lensShade,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  title: { flex: 1, textAlign: 'left' },
  hint: { alignItems: 'center', gap: 4, paddingHorizontal: 20, paddingBottom: 24 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  white: { color: brand.white, textAlign: 'center' },
});
