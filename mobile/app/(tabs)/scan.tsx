import { useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/Text';
import { resolveScan, type ScanMessage } from '@/features/scan/resolveScan';
import { Scanner } from '@/features/scan/Scanner';
import { ScanSheet } from '@/features/scan/ScanSheet';

export default function ScanScreen() {
  const [permission, requestPermission, readPermission] = useCameraPermissions();
  const isFocused = useIsFocused();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<ScanMessage | null>(null);
  // The camera reports the same code many times a second, faster than React updates `checking`.
  const busy = useRef(false);

  const reset = useCallback(() => {
    busy.current = false;
    setChecking(false);
    setMessage(null);
  }, []);
  // Coming back to this tab always starts with a fresh scan.
  useFocusEffect(reset);

  // The camera may have been allowed in the phone's settings meanwhile.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void readPermission();
    });
    return () => subscription.remove();
  }, [readPermission]);

  const scan = async (qrToken: string) => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    const result = await resolveScan(qrToken);
    setChecking(false);
    if ('scan' in result) router.push(`/cleaning/${result.scan.scanId}`);
    else setMessage(result.message);
  };

  // Still asking the system. This takes a moment at most.
  if (!permission) return <Screen>{null}</Screen>;

  if (!permission.granted) {
    return (
      <Screen>
        <ScreenTitle>Scan a room</ScreenTitle>
        <EmptyState
          icon="camera"
          title={permission.canAskAgain ? 'Camera access' : 'Camera access is off'}
          message={
            permission.canAskAgain
              ? 'The camera reads the code beside each door to record your cleaning.'
              : 'A cleaning only counts after you scan the code beside the door. Turn the camera on in Settings, under Cleaning Plan.'
          }
          action={{
            variant: 'primary',
            icon: permission.canAskAgain ? 'camera' : undefined,
            label: permission.canAskAgain ? 'Continue' : 'Open settings',
            onPress: permission.canAskAgain ? requestPermission : Linking.openSettings,
          }}
        />
      </Screen>
    );
  }

  return (
    <View style={styles.screen}>
      {isFocused && <StatusBar style="light" />}
      <Scanner phase={message ? (message.tone === 'danger' ? 'refused' : 'answered') : checking ? 'checking' : 'ready'} active={isFocused} onScan={scan} />
      {message && <ScanSheet content={message} onScanAgain={reset} onShowRooms={() => router.navigate('/')} />}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
