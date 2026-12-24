import { useStore } from '@shared/hooks';
import { plural } from '@shared/text';
import { Alert, Linking, StyleSheet, Switch, View } from 'react-native';

import { signOut, useSession } from '@/auth/sessionStore';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Section, Sheet } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ScreenTitle, Text } from '@/components/Text';
import { SyncStatus } from '@/features/profile/SyncStatus';
import { remindersEnabled } from '@/features/rooms/overdueReminders';
import { allowNotifications, unregisterPush } from '@/features/rooms/pushNotifications';
import { useQueue } from '@/sync/queue';
import { isUnfinished } from '@/sync/transitions';
import { themePreference, useTheme } from '@/theme/ThemeProvider';
import { brand } from '@/theme/tokens';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

const ROLES = { staff: 'Cleaning staff', admin: 'Admin' } as const;

async function changeReminders(enabled: boolean): Promise<void> {
  remindersEnabled.set(enabled);
  if (!enabled || (await allowNotifications())) return;
  remindersEnabled.set(false);
  Alert.alert('Notifications are off', 'Allow notifications for Cleaning Plan in your phone’s settings first.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open settings', onPress: () => void Linking.openSettings() },
  ]);
}

export default function ProfileScreen() {
  const { colors } = useTheme();
  const session = useSession();
  const waiting = useQueue().filter(isUnfinished).length;
  const theme = useStore(themePreference);
  const reminders = useStore(remindersEnabled);
  if (!session) return null;
  const { name, email, role } = session.user;

  const leave = () => {
    unregisterPush();
    void signOut();
  };

  const confirmSignOut = () =>
    Alert.alert(
      'Sign out?',
      waiting > 0
        ? `${plural(waiting, 'scan')} not synced yet. ${waiting === 1 ? 'It stays' : 'They stay'} on this phone until you sign in again.`
        : 'You need to sign in again to scan a room.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: leave },
      ],
    );

  return (
    <Screen>
      <ScreenTitle>Profile</ScreenTitle>
      <View style={styles.person}>
        <Avatar name={name} />
        <View style={styles.grow}>
          <Text variant="heading">{name}</Text>
          {email && (
            <Text variant="detail" tone="secondary">
              {email}
            </Text>
          )}
          <Text variant="detail" tone="secondary">
            {ROLES[role]}
          </Text>
        </View>
      </View>

      <SyncStatus />

      <Section title="Preferences">
        <Sheet>
          <View style={styles.reminders}>
            <View style={styles.grow}>
              <Text>Overdue reminders</Text>
              <Text variant="small" tone="secondary">
                Tell me when a time window closes
              </Text>
            </View>
            <Switch
              accessibilityLabel="Overdue reminders"
              value={reminders}
              onValueChange={(enabled) => void changeReminders(enabled)}
              trackColor={{ true: colors.primary, false: colors.borderStrong }}
              ios_backgroundColor={colors.borderStrong}
              thumbColor={reminders ? colors.onPrimary : brand.white}
            />
          </View>
          <View style={styles.appearance}>
            <Text>Appearance</Text>
            <SegmentedControl label="Appearance" options={THEMES} value={theme} onChange={themePreference.set} />
          </View>
        </Sheet>
      </Section>

      <Button variant="outline" icon="signOut" label="Sign out" onPress={confirmSignOut} style={styles.signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 8 },
  grow: { flex: 1 },
  reminders: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
  appearance: { gap: 14, padding: 15 },
  signOut: { marginTop: 6 },
});
