import { useStore } from '@shared/hooks';
import type { IconName } from '@shared/icons';
import { plural } from '@shared/text';
import { formatDayShort, localClock, localDay } from '@shared/time';
import { StyleSheet, View, type ColorValue } from 'react-native';

import { useIsOnline } from '@/api/queryClient';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Section, Sheet } from '@/components/Section';
import { StatusTag } from '@/components/Tag';
import { Text } from '@/components/Text';
import { queue, useQueue } from '@/sync/queue';
import { lastSyncAt } from '@/sync/sync';
import { isUnfinished } from '@/sync/transitions';
import { useTheme } from '@/theme/ThemeProvider';

const moment = (instant: string) => {
  const day = localDay(instant);
  return `${day === localDay() ? 'today' : formatDayShort(day)} at ${localClock(instant)}`;
};

/** What is still on this phone, and what the server refused. */
export function SyncStatus() {
  const { colors } = useTheme();
  const online = useIsOnline();
  const lastSync = useStore(lastSyncAt);
  const scans = useQueue();
  const rejected = scans.filter((scan) => scan.step === 'rejected');
  const waiting = scans.filter(isUnfinished);

  return (
    <Section title="Synchronization" note={online ? undefined : 'Offline'}>
      <Sheet>
        {waiting.length === 0 ? (
          <Line
            icon="check"
            color={colors.success}
            title="All scans synced"
            message={lastSync ? `Last sync ${moment(lastSync)}` : 'Scans you make offline wait here.'}
          />
        ) : (
          <Line
            icon={online ? 'cloud' : 'cloudOff'}
            color={colors.pending}
            title={`${plural(waiting.length, 'scan')} waiting`}
            message={online ? 'Sending to the server.' : 'Saved on this phone. Sends on its own once you are online.'}
          />
        )}
        {waiting.map(({ scanId, room, scannedAt }) => (
          <View key={scanId} style={styles.row}>
            <View style={styles.words}>
              <ScanLine name={room?.name} scannedAt={scannedAt} />
            </View>
            <StatusTag state="pending" />
          </View>
        ))}
        {rejected.map(({ scanId, room, scannedAt, error }) => (
          <View key={scanId} style={styles.row}>
            <View style={styles.words}>
              <ScanLine name={room?.name} scannedAt={scannedAt} />
              <Text variant="small" tone="danger">
                Not accepted: {error}
              </Text>
            </View>
            <Button size="small" variant="outline" label="Dismiss" onPress={() => queue.remove(scanId)} />
          </View>
        ))}
      </Sheet>
    </Section>
  );
}

const ScanLine = ({ name = 'Scanned room', scannedAt }: { name?: string; scannedAt: string }) => (
  <View>
    <Text variant="subtitle">{name}</Text>
    <Text variant="small" tone="secondary">
      Scanned {moment(scannedAt)}
    </Text>
  </View>
);

const Line = ({ icon, color, title, message }: { icon: IconName; color: ColorValue; title: string; message: string }) => (
  <View style={styles.row}>
    <Icon name={icon} color={color} />
    <View style={styles.words}>
      <Text variant="name">{title}</Text>
      <Text variant="small" tone="secondary">
        {message}
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  // With large text what is at the end moves below the words instead of squeezing them.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, paddingHorizontal: 15, paddingVertical: 13 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
});
