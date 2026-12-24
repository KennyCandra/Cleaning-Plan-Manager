import { countStates, floorsOf, isDone, type CleaningState } from '@shared/cleaning';
import { plural } from '@shared/text';
import { formatDayShort, localDay, TIME_ZONE_CITY } from '@shared/time';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/api/queryClient';
import { Button } from '@/components/Button';
import { EmptyState, ErrorState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { Notice } from '@/components/Notice';
import { OptionSheet } from '@/components/OptionSheet';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { ScreenTitle, Text, type TextTone } from '@/components/Text';
import { RoomGroup } from '@/features/rooms/RoomGroup';
import { RoomRow } from '@/features/rooms/RoomRow';
import { RoomsSkeleton } from '@/features/rooms/RoomsSkeleton';
import { useToday, type TodayRoom } from '@/features/rooms/today';
import { usePullToRefresh } from '@/lib/usePullToRefresh';
import { useQueue } from '@/sync/queue';
import { syncQueue } from '@/sync/sync';

/** The choices of the status filter. Waiting scans count as scanned: the cleaning itself has happened. */
const STATUSES = [
  { value: 'overdue', label: 'Overdue', states: ['overdue'] },
  { value: 'due', label: 'Due', states: ['due'] },
  { value: 'scanned', label: 'Scanned', states: ['pending', 'done', 'late'] },
] as const satisfies readonly { value: string; label: string; states: readonly CleaningState[] }[];

type Status = (typeof STATUSES)[number]['value'];
type StatusFilter = 'all' | Status;

/** What needs attention comes first. Rooms that are due split into those that can be scanned now and the rest. */
const GROUPS: { title: string; status: Status; tone: TextTone; isOpen?: boolean }[] = [
  { title: 'Needs attention', status: 'overdue', tone: 'danger' },
  { title: 'Open now', status: 'due', tone: 'primary', isOpen: true },
  { title: 'Later today', status: 'due', tone: 'secondary', isOpen: false },
  { title: 'Scanned today', status: 'scanned', tone: 'secondary' },
];

const ALL_FLOORS = 'all';
const floorLabel = (floor: string) => (floor === ALL_FLOORS ? 'All floors' : `Floor ${floor}`);

const isScanned = (room: TodayRoom) => isDone(room.state) || room.state === 'pending';

function summaryOf(rooms: TodayRoom[]): string {
  const states = rooms.map((room) => room.state);
  const confirmed = countStates(states, 'done', 'late');
  const pending = countStates(states, 'pending');
  const parts = [`${confirmed} confirmed`, pending > 0 && `${pending} pending`, `${rooms.length - confirmed - pending} remaining`];
  return parts.filter(Boolean).join(' · ');
}

export default function RoomsScreen() {
  const { rooms, now, isError, refetch } = useToday();
  const online = useIsOnline();
  const rejected = useQueue().filter((scan) => scan.step === 'rejected').length;
  /** Null while the search field is closed. */
  const [search, setSearch] = useState<string | null>(null);
  const pull = usePullToRefresh(async () => {
    await syncQueue();
    await refetch();
  });
  const hasRooms = rooms !== undefined && rooms.length > 0;

  return (
    <Screen {...pull}>
      <View>
        <View style={styles.line}>
          <Text variant="caps" tone="secondary">
            {formatDayShort(localDay())}
          </Text>
          <Text variant="caps" tone="secondary" accessibilityLabel={`${TIME_ZONE_CITY} time`}>
            {TIME_ZONE_CITY}
          </Text>
        </View>
        <View style={[styles.line, styles.titleLine]}>
          <ScreenTitle style={styles.title}>My rooms</ScreenTitle>
          {hasRooms && (
            <IconButton
              icon={search === null ? 'search' : 'close'}
              label={search === null ? 'Search rooms' : 'Close search'}
              onPress={() => setSearch(search === null ? '' : null)}
            />
          )}
        </View>
        {hasRooms && (
          <Text variant="detail" tone="secondary">
            {summaryOf(rooms)}
          </Text>
        )}
      </View>
      {!online && <Notice tone="pending" icon="cloudOff" title="Offline" message="Scans sync when you reconnect." />}
      {rejected > 0 && (
        <Button
          variant="dangerText"
          size="small"
          icon="alert"
          label={`${plural(rejected, 'scan')} ${rejected === 1 ? 'needs' : 'need'} attention`}
          onPress={() => router.navigate('/profile')}
          style={styles.start}
        />
      )}
      {rooms ? (
        <RoomList rooms={rooms} now={now} search={search} onSearch={setSearch} onRefresh={pull.onRefresh} />
      ) : isError ? (
        <ErrorState
          title="Your rooms did not load"
          message="You can still scan a room. The scan is saved on this phone and sent later."
          onRetry={refetch}
        />
      ) : (
        <RoomsSkeleton />
      )}
    </Screen>
  );
}

interface RoomListProps {
  rooms: TodayRoom[];
  now: Date;
  search: string | null;
  onSearch: (search: string | null) => void;
  onRefresh: () => void;
}

function RoomList({ rooms, now, search, onSearch, onRefresh }: RoomListProps) {
  const [floor, setFloor] = useState(ALL_FLOORS);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [menu, setMenu] = useState<'floor' | 'status' | null>(null);

  if (rooms.length === 0) {
    return (
      <EmptyState
        icon="calendar"
        title="Nothing scheduled today"
        message="Rooms show up here on the days your admin has planned them for you."
        action={{ icon: 'redo', label: 'Refresh', onPress: onRefresh }}
      />
    );
  }

  const query = (search ?? '').trim().toLowerCase();
  const named = rooms.filter((room) => room.name.toLowerCase().includes(query));
  const onFloor = (value: string) => (value === ALL_FLOORS ? named : named.filter((room) => String(room.floor) === value));
  const found = onFloor(floor);
  // Keeps the order of the states, so waiting scans come before confirmed ones.
  const withStatus = (value: Status) =>
    STATUSES.find((option) => option.value === value)!.states.flatMap((state) => found.filter((room) => room.state === state));

  const floorOptions = [ALL_FLOORS, ...floorsOf(rooms).map(String)].map((value) => ({
    value,
    label: floorLabel(value),
    count: onFloor(value).length,
  }));
  const statusOptions = [
    { value: 'all' as const, label: 'All', count: found.length },
    ...STATUSES.map(({ value, label }) => ({ value, label, count: withStatus(value).length })),
  ];

  const groups = GROUPS.filter((group) => status === 'all' || group.status === status)
    .map((group) => ({
      ...group,
      rooms: withStatus(group.status).filter((room) => group.isOpen === undefined || group.isOpen === new Date(room.windowStart) <= now),
    }))
    .filter((group) => group.rooms.length > 0);
  /** Finished rooms step aside while there is something left to do. */
  const hidesScanned = status === 'all' && query === '' && !rooms.every(isScanned);

  const clearFilters = () => {
    onSearch(null);
    setFloor(ALL_FLOORS);
    setStatus('all');
  };

  return (
    <>
      {search !== null && <SearchField label="Search rooms" value={search} onChange={onSearch} />}
      <View style={[styles.line, styles.filters]}>
        {floorOptions.length > 2 && (
          <Button
            variant="outline"
            size="small"
            trailingIcon="chevronDown"
            label={floorLabel(floor)}
            accessibilityLabel={`Floor filter: ${floorLabel(floor)}`}
            onPress={() => setMenu('floor')}
          />
        )}
        <Button
          variant="outline"
          size="small"
          icon="filter"
          label={status === 'all' ? 'Filters' : statusOptions.find((option) => option.value === status)!.label}
          accessibilityLabel={`Status filter: ${status}`}
          onPress={() => setMenu('status')}
        />
      </View>
      {groups.length === 0 && (
        <EmptyState
          icon="search"
          title="No rooms match"
          message="Try another name, floor or status."
          action={{ label: 'Clear filters', onPress: clearFilters }}
        />
      )}
      <View style={styles.groups}>
        {groups.map((group, groupIndex) => {
          const isNext = groupIndex === 0 && (group.status === 'overdue' || group.isOpen === true);
          return (
            <RoomGroup
              key={group.title}
              title={group.title}
              tone={group.tone}
              count={group.rooms.length}
              collapsible={group.status === 'scanned' && hidesScanned}
            >
              {group.rooms.map((room, index) => (
                <RoomRow key={room.scheduleId} room={room} now={now} large={isNext} first={isNext && index === 0} />
              ))}
            </RoomGroup>
          );
        })}
      </View>
      {menu === 'floor' && (
        <OptionSheet title="Floor" options={floorOptions} value={floor} onChange={setFloor} onClose={() => setMenu(null)} />
      )}
      {menu === 'status' && (
        <OptionSheet title="Status" options={statusOptions} value={status} onChange={setStatus} onClose={() => setMenu(null)} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titleLine: { minHeight: 44, marginTop: 6, marginBottom: 4 },
  title: { flex: 1 },
  filters: { flexWrap: 'wrap' },
  start: { alignSelf: 'flex-start', marginVertical: -6 },
  groups: { gap: 6 },
});
