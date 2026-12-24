import { CLEANING_STATES, cleaningWindow, type CleaningState } from '@shared/cleaning';
import { spanBetween, localClock } from '@shared/time';
import { StyleSheet, View } from 'react-native';

import { FloorPlate } from '@/components/FloorPlate';
import { Icon, type IconName } from '@/components/Icon';
import { Text, type TextTone } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

import type { TodayRoom } from './today';

const TONES: Partial<Record<CleaningState, Exclude<TextTone, 'default' | 'secondary'>>> = {
  overdue: 'danger',
  due: 'primary',
  pending: 'pending',
  done: 'success',
  late: 'late',
};

/** What matters about a room now: how late it is, how long it stays open, or when it was scanned. */
function captionOf({ state, windowStart, windowEnd, scannedAt }: TodayRoom, now: Date): { icon: IconName; text: string } {
  const { icon, label } = CLEANING_STATES[state];
  const opens = new Date(windowStart);
  const closes = new Date(windowEnd);
  if (scannedAt) return { icon, text: `${label} · ${localClock(scannedAt)}` };
  if (state === 'overdue') return { icon, text: `${spanBetween(closes, now)} overdue` };
  if (now < opens) return { icon: 'calendar', text: `Opens at ${localClock(windowStart)}` };
  return { icon, text: `Closes in ${spanBetween(now, closes)}` };
}

interface RoomRowProps {
  room: TodayRoom;
  now: Date;
  /** The rooms to do next are larger, and the very first one has a solid plate. */
  large?: boolean;
  first?: boolean;
}

export function RoomRow({ room, now, large = false, first = false }: RoomRowProps) {
  const { colors } = useTheme();
  const { icon, text } = captionOf(room, now);
  const isLater = room.state === 'due' && now < new Date(room.windowStart);
  const tone = (!isLater && TONES[room.state]) || undefined;
  const time = cleaningWindow(room);

  return (
    <View style={[styles.row, large && styles.large]} accessible accessibilityLabel={`${room.name}, floor ${room.floor}, ${time}, ${text}`}>
      <FloorPlate floor={room.floor} large={large} filled={first} />
      <View style={styles.words}>
        <Text variant="name" style={large && styles.largeName}>
          {room.name}
        </Text>
        <Text variant="number">{time}</Text>
        <View style={styles.caption}>
          <Icon name={icon} size={15} color={tone ? colors[tone] : colors.textSecondary} />
          <Text variant="caption" tone={tone ?? 'secondary'} style={styles.captionText}>
            {text}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 },
  large: { paddingVertical: 17 },
  words: { flex: 1 },
  largeName: { fontSize: 19, lineHeight: 26 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  captionText: { flex: 1 },
});
