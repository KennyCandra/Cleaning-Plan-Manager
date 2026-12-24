import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { plateCorners } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

export type ResultTone = 'success' | 'danger' | 'pending';

/** The large plate above the result of a scan. */
export function ResultPlate({ icon, tone }: { icon: IconName; tone: ResultTone }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.plate, { backgroundColor: colors[`${tone}Soft`] }]}>
      <Icon name={icon} color={colors[tone]} size={44} />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', ...plateCorners(13, 30) },
});
