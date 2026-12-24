import { CLEANING_STATES, type CleaningState } from '@shared/cleaning';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, type Palette } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Look {
  bg: keyof Palette;
  fg: keyof Palette;
}

const STATES: Record<CleaningState, Look> = {
  due: { bg: 'primarySoft', fg: 'primary' },
  done: { bg: 'successSoft', fg: 'success' },
  late: { bg: 'lateSoft', fg: 'late' },
  overdue: { bg: 'dangerSoft', fg: 'danger' },
  missed: { bg: 'danger', fg: 'surface' },
  extra: { bg: 'surfaceMuted', fg: 'textSecondary' },
  pending: { bg: 'pendingSoft', fg: 'pending' },
};

/** A status is always an icon with its name; colour is never the only signal. */
function Tag({ bg, fg, icon, label }: Look & { icon: IconName; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: colors[bg] }]}>
      <Icon name={icon} color={colors[fg]} size={15} />
      <Text style={[styles.label, { color: colors[fg] }]}>{label}</Text>
    </View>
  );
}

export const StatusTag = ({ state }: { state: CleaningState }) => <Tag {...STATES[state]} {...CLEANING_STATES[state]} />;

/** For a scan the server refused, which is not a state of a cleaning. */
export const RejectedTag = () => <Tag bg="dangerSoft" fg="danger" icon="alert" label="Rejected" />;

const styles = StyleSheet.create({
  tag: {
    minHeight: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 18 },
});
