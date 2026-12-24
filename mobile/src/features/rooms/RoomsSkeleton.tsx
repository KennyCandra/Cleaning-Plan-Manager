import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/Section';
import { Skeleton, SkeletonGroup } from '@/components/Skeleton';
import { plateCorners, radius } from '@/theme/tokens';

const NAME_WIDTHS = [150, 120, 176, 134, 160];

export const RoomsSkeleton = () => (
  <SkeletonGroup style={styles.page}>
    <Skeleton width={190} height={16} />
    <View style={styles.filters}>
      <Skeleton width={110} height={44} radius={radius.md} />
      <Skeleton width={96} height={44} radius={radius.md} />
    </View>
    <Sheet>
      {NAME_WIDTHS.map((width) => (
        <View key={width} style={styles.row}>
          <Skeleton width={47} height={51} style={styles.plate} />
          <View style={styles.lines}>
            <Skeleton width={width} height={16} />
            <Skeleton width={104} height={14} />
            <Skeleton width={130} height={12} />
          </View>
        </View>
      ))}
    </Sheet>
  </SkeletonGroup>
);

const styles = StyleSheet.create({
  page: { gap: 14 },
  filters: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 },
  plate: plateCorners(5, 17),
  lines: { flex: 1, gap: 8 },
});
