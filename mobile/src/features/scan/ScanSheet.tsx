import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Notice, type NoticeTone } from '@/components/Notice';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import type { ScanMessage } from './resolveScan';

const TONES: Record<ScanMessage['tone'], NoticeTone> = { danger: 'danger', primary: 'success', muted: 'info' };

interface ScanSheetProps {
  content: ScanMessage;
  onScanAgain: () => void;
  onShowRooms: () => void;
}

/** Rises over the camera when a code did not open the checklist, and says why. */
export function ScanSheet({ content, onScanAgain, onShowRooms }: ScanSheetProps) {
  const { colors } = useTheme();
  const { icon, tone, title, message } = content;
  return (
    <View style={[styles.overlay, { backgroundColor: colors.overlay }]} accessibilityViewIsModal>
      <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
        {/* The cloud means the scan is still on this phone, which is violet everywhere. */}
        <ScrollView bounces={false} style={styles.message}>
          <Notice stacked tone={icon === 'cloud' ? 'pending' : TONES[tone]} icon={icon} title={title} message={message} />
        </ScrollView>
        <Button icon="scan" label="Scan again" onPress={onScanAgain} />
        <Button variant="outline" label="View rooms" onPress={onShowRooms} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', gap: 14, padding: 20, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  // Only scrolls when the text is set so large that it does not fit.
  message: { flexGrow: 0 },
});
