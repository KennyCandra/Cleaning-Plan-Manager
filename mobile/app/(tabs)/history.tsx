import { plural } from '@shared/text';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { useScanHistory } from '@/api/hooks';
import { EmptyState, ErrorState } from '@/components/EmptyState';
import { Notice } from '@/components/Notice';
import { Screen, screenContent } from '@/components/Screen';
import { Sheet } from '@/components/Section';
import { ScreenTitle, Text } from '@/components/Text';
import { toHistory } from '@/features/history/entries';
import { HistoryRow } from '@/features/history/HistoryRow';
import { HistorySkeleton } from '@/features/history/HistorySkeleton';
import { usePullToRefresh } from '@/lib/usePullToRefresh';
import { useQueue } from '@/sync/queue';
import { syncQueue } from '@/sync/sync';
import { isPending } from '@/sync/transitions';
import { useTheme } from '@/theme/ThemeProvider';

export default function HistoryScreen() {
  const { colors } = useTheme();
  const queue = useQueue();
  const history = useScanHistory();
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = history;

  const days = useMemo(() => toHistory(data?.pages.flatMap((page) => page.items) ?? [], queue), [data, queue]);
  const total = data?.pages[0]?.total;
  const waiting = queue.filter(isPending).length;
  const pull = usePullToRefresh(async () => {
    await syncQueue();
    await history.refetch();
  });

  // Shown below the scans that only this phone has, or alone when there are none.
  const status = history.isPending ? (
    <HistorySkeleton />
  ) : !data ? (
    <ErrorState title="Your history did not load" message="The server did not answer. Your scans are safe." onRetry={history.refetch} />
  ) : days.length === 0 ? (
    <EmptyState
      icon="list"
      title="No scans yet"
      message="Scan the code beside a door when you go in, and the cleaning shows up here."
      action={{ variant: 'primary', icon: 'scan', label: 'Scan a room', onPress: () => router.navigate('/scan') }}
    />
  ) : isFetchingNextPage ? (
    <ActivityIndicator accessibilityLabel="Loading older scans" color={colors.textSecondary} />
  ) : null;

  return (
    <Screen scroll={false}>
      <FlatList
        data={days}
        keyExtractor={({ day }) => day}
        renderItem={({ item }) => (
          <View style={styles.day}>
            <Text variant="caps" tone="secondary" accessibilityRole="header">
              {item.title}
            </Text>
            <Sheet>
              {item.entries.map((entry) => (
                <HistoryRow key={entry.id} entry={entry} />
              ))}
            </Sheet>
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <ScreenTitle>History</ScreenTitle>
              {Boolean(total) && (
                <Text variant="detail" tone="secondary">
                  {total} synced
                </Text>
              )}
            </View>
            {waiting > 0 && <Notice tone="pending" message={`${plural(waiting, 'scan')} waiting to sync.`} />}
          </View>
        }
        ListFooterComponent={status ?? undefined}
        ListFooterComponentStyle={days.length === 0 && styles.fill}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        contentContainerStyle={screenContent}
        refreshControl={<RefreshControl {...pull} tintColor={colors.textSecondary} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  day: { gap: 12, marginTop: 6 },
  fill: { flexGrow: 1 },
});
