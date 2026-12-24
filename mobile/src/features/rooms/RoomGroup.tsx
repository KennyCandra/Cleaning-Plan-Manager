import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Section';
import { Text, type TextTone } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

interface RoomGroupProps {
  title: string;
  tone: TextTone;
  count: number;
  /** Starts closed, and the heading opens it. */
  collapsible: boolean;
  children: ReactNode;
}

/** Rooms that need the same thing from the person, under a small coloured heading. */
export function RoomGroup({ title, tone, count, collapsible, children }: RoomGroupProps) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const open = !collapsible || expanded;

  const heading = (
    <>
      <Text variant="caps" tone={tone} style={styles.title}>
        {title}
      </Text>
      <Text variant="number">{count}</Text>
      {collapsible && <Icon name={expanded ? 'chevronUp' : 'chevronDown'} color={colors.ink} size={16} />}
    </>
  );

  return (
    <View>
      {collapsible ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${count}`}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.heading, pressed && styles.pressed]}
        >
          {heading}
        </Pressable>
      ) : (
        <View accessible accessibilityRole="header" accessibilityLabel={`${title}, ${count}`} style={styles.heading}>
          {heading}
        </View>
      )}
      {open && <Sheet>{children}</Sheet>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 1 },
  title: { flex: 1 },
  pressed: { opacity: 0.6 },
});
