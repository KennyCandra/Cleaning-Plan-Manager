import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/Section';
import { Skeleton, SkeletonGroup } from '@/components/Skeleton';
import { radius } from '@/theme/tokens';

export const HistorySkeleton = () => (
  <SkeletonGroup style={styles.page}>
    {[3, 5].map((rows) => (
      <View key={rows} style={styles.day}>
        <Skeleton width={84} height={12} />
        <Sheet>
          {Array.from({ length: rows }, (_, index) => (
            <View key={index} style={styles.row}>
              <View style={styles.lines}>
                <Skeleton width={46} height={14} />
                <Skeleton width={110 + ((index * 37) % 70)} height={16} />
                <Skeleton width={140} height={12} />
              </View>
              <Skeleton width={70} height={26} radius={radius.sm} />
            </View>
          ))}
        </Sheet>
      </View>
    ))}
  </SkeletonGroup>
);

const styles = StyleSheet.create({
  page: { gap: 20 },
  day: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  lines: { flex: 1, gap: 8 },
});
