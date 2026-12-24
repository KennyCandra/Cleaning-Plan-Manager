import { localClock } from '@shared/time';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { StatusTag } from '@/components/Tag';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

import type { HistoryEntry } from './entries';

export function HistoryRow({ entry }: { entry: HistoryEntry }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessible>
      <View style={styles.words}>
        <View style={styles.time}>
          <Text variant="number">{localClock(entry.scannedAt)}</Text>
          {entry.hasPhoto && (
            <View accessibilityLabel="With photo">
              <Icon name="camera" color={colors.textSecondary} size={15} />
            </View>
          )}
        </View>
        <Text variant="name">{entry.name}</Text>
        <Text variant="small" tone="secondary">
          {entry.place}
        </Text>
      </View>
      <StatusTag state={entry.state} />
    </View>
  );
}

const styles = StyleSheet.create({
  // With large text the tag moves below the words instead of squeezing them.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 13, rowGap: 8, padding: 14 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
