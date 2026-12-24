import { Children, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Text } from './Text';

/** An outlined block of rows with a line between them. */
export function Sheet({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {Children.toArray(children).map((child, index) => (
        <View
          key={isValidElement(child) ? child.key : index}
          style={index > 0 && { borderTopWidth: 1, borderTopColor: colors.border }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

interface SectionProps {
  title: string;
  /** Quiet text at the end of the title line, such as "Optional". */
  note?: string;
  children: ReactNode;
}

/** A small heading above whatever belongs to it. */
export const Section = ({ title, note, children }: SectionProps) => (
  <View style={styles.section}>
    <View style={styles.heading}>
      <Text variant="subtitle" accessibilityRole="header">
        {title}
      </Text>
      {note && (
        <Text variant="small" tone="secondary">
          {note}
        </Text>
      )}
    </View>
    {children}
  </View>
);

const styles = StyleSheet.create({
  sheet: { borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden' },
  section: { gap: 12, marginTop: 6 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
