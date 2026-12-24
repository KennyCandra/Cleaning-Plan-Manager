import { CHECKLIST } from '@shared/checklist';
import { cleaningWindow } from '@shared/cleaning';
import { localClock } from '@shared/time';
import { Image } from 'expo-image';
import { launchCameraAsync } from 'expo-image-picker';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { FloorPlate } from '@/components/FloorPlate';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { Section, Sheet } from '@/components/Section';
import { ScreenTitle, Text } from '@/components/Text';
import { photoFiles } from '@/lib/storage';
import { queue } from '@/sync/queue';
import { syncQueue } from '@/sync/sync';
import type { DetailsScan } from '@/sync/transitions';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

/** Enough to see a clean room, and small enough to upload over a slow connection. */
const PHOTO_QUALITY = 0.5;

/** Fails when the camera is no longer allowed, like any other problem with the picture. */
async function takePhoto(scanId: string): Promise<void> {
  const { assets } = await launchCameraAsync({ mediaTypes: ['images'], quality: PHOTO_QUALITY });
  if (assets?.[0]) queue.setPhoto(scanId, await photoFiles.keep(assets[0].uri));
}

/** Optional details after a scan. They are written to the queue as they change, so nothing here can get lost. */
export function ScanDetails({ scan }: { scan: DetailsScan }) {
  const { colors } = useTheme();
  const { scanId, room, scannedAt, checklist, photo } = scan;
  const isTicked = (label: string) => checklist.some((item) => item.label === label && item.done);

  const toggle = (label: string) =>
    queue.setChecklist(scanId, CHECKLIST.map((item) => ({ label: item, done: isTicked(item) !== (item === label) })));

  const addPhoto = () =>
    takePhoto(scanId).catch(() => Alert.alert('The photo was not saved', 'You can try again, or finish without a photo.'));

  const finish = () => {
    queue.release(scanId);
    void syncQueue();
  };

  return (
    <Screen
      footer={
        <>
          <Text variant="small" tone="secondary" style={styles.centered}>
            Your scan is already saved on this phone.
          </Text>
          <Button label="Finish" onPress={finish} />
        </>
      }
    >
      <View style={styles.top}>
        <IconButton icon="close" label="Close and keep the scan" onPress={() => router.back()} />
        <Text variant="small" tone="secondary">
          Scanned at {localClock(scannedAt)}
        </Text>
      </View>

      <View style={styles.room}>
        {room && <FloorPlate floor={room.floor} filled />}
        <View style={styles.grow}>
          <ScreenTitle>{room?.name ?? 'Room scanned'}</ScreenTitle>
          <Text variant="detail" tone="secondary">
            {room ? cleaningWindow(room) : 'Checked when you reconnect'}
          </Text>
        </View>
      </View>

      <Section title="Cleaning checklist" note="Optional">
        <Sheet>
          {CHECKLIST.map((label) => {
            const checked = isTicked(label);
            return (
              <Pressable
                key={label}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                onPress={() => toggle(label)}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surfaceMuted }]}
              >
                <View
                  style={[
                    styles.box,
                    { borderColor: colors.borderStrong },
                    checked && { borderColor: colors.primary, backgroundColor: colors.primary },
                  ]}
                >
                  {checked && <Icon name="tick" color={colors.onPrimary} size={16} strokeWidth={3} />}
                </View>
                <Text style={styles.grow}>{label}</Text>
              </Pressable>
            );
          })}
        </Sheet>
      </Section>

      <Section title="Proof photo" note="Optional">
        {photo ? (
          <View style={styles.photoRow}>
            <Image source={{ uri: photoFiles.get(photo).uri }} style={styles.photo} contentFit="cover" accessibilityLabel="Proof photo" />
            <View style={styles.photoActions}>
              <Button size="small" variant="outline" icon="camera" label="Retake" onPress={addPhoto} />
              <Button size="small" variant="outline" icon="close" label="Remove" onPress={() => queue.setPhoto(scanId, null)} />
            </View>
          </View>
        ) : (
          <Button
            variant="outline"
            icon="camera"
            label="Take photo"
            onPress={addPhoto}
            style={[styles.addPhoto, { borderColor: colors.borderStrong }]}
          />
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  room: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  grow: { flex: 1 },
  item: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 15, paddingVertical: 8 },
  box: { width: 23, height: 23, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: 1.5 },
  addPhoto: { minHeight: 64, borderStyle: 'dashed' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photo: { flex: 3, aspectRatio: 420 / 250, borderRadius: radius.lg },
  photoActions: { flex: 2, gap: 8 },
  centered: { textAlign: 'center' },
});
