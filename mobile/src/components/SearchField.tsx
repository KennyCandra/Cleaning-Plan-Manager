import { StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

import { Icon } from './Icon';

/** Appears after a tap on a search button, so it takes the focus at once. */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
      <Icon name="search" color={colors.textSecondary} size={18} />
      <TextInput
        autoFocus
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textSecondary}
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        style={[styles.input, { color: colors.ink }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, borderRadius: radius.md, borderWidth: 1 },
  // Without a minimum width, browsers and Android let the input push past its row.
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: fonts.regular, fontSize: 16 },
});
