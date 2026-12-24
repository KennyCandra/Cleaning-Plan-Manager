import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Text } from './Text';

interface OptionSheetProps<T extends string> {
  title: string;
  options: readonly { value: NoInfer<T>; label: string; count: number }[];
  value: T;
  onChange: (value: NoInfer<T>) => void;
  onClose: () => void;
}

/** A menu that rises from the bottom: one choice out of a few, each with how many results it gives. */
export function OptionSheet<T extends string>({ title, options, value, onChange, onClose }: OptionSheetProps<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const choose = (next: T) => {
    onChange(next);
    onClose();
  };

  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: colors.overlay }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 20) }]}
        >
          <View style={styles.head}>
            <Text variant="heading" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <IconButton icon="close" label="Close" onPress={onClose} background={colors.surfaceMuted} border="transparent" style={styles.close} />
          </View>
          <ScrollView bounces={false} accessibilityRole="radiogroup" accessibilityLabel={title}>
            {options.map((option, index) => {
              const checked = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  accessibilityLabel={`${option.label}, ${option.count}`}
                  onPress={() => choose(option.value)}
                  style={({ pressed }) => [
                    styles.option,
                    index > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text variant="name" tone={checked ? 'primary' : 'default'}>
                    {option.label}
                  </Text>
                  <Text variant="number" tone="secondary" style={styles.count}>
                    {option.count}
                  </Text>
                  <View style={styles.check}>{checked && <Icon name="check" color={colors.primary} />}</View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '80%',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  title: { flex: 1 },
  close: { borderRadius: radius.pill },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  count: { marginLeft: 'auto' },
  check: { width: 20 },
  pressed: { opacity: 0.6 },
});
