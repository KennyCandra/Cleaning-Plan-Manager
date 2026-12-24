import type { IconName } from '@shared/icons';
import { plural } from '@shared/text';
import { Tabs } from 'expo-router/js-tabs';

import { Icon } from '@/components/Icon';
import { ATTENTION_BADGE, TabBar } from '@/components/TabBar';
import { useOverdueReminders } from '@/features/rooms/overdueReminders';
import { useQueue } from '@/sync/queue';
import { useAutoSync } from '@/sync/sync';
import { isUnfinished } from '@/sync/transitions';
import { useTheme } from '@/theme/ThemeProvider';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Rooms', icon: 'door' },
  { name: 'scan', title: 'Scan', icon: 'scan' },
  { name: 'history', title: 'History', icon: 'list' },
  { name: 'profile', title: 'Profile', icon: 'user' },
];

/** The Profile tab shows what is still on this phone, because the sync status is there. */
function useProfileBadge() {
  const scans = useQueue();
  const waiting = scans.filter(isUnfinished).length;
  if (waiting > 0) return { tabBarBadge: waiting, tabBarAccessibilityLabel: `Profile, ${plural(waiting, 'scan')} waiting to sync` };
  if (scans.length > 0) return { tabBarBadge: ATTENTION_BADGE, tabBarAccessibilityLabel: 'Profile, a scan was not accepted' };
  return {};
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const profileBadge = useProfileBadge();
  useAutoSync();
  useOverdueReminders();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} primary="scan" />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.ground } }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, size }) => <Icon name={icon} color={color} size={size} />,
            ...(name === 'profile' && profileBadge),
          }}
        />
      ))}
    </Tabs>
  );
}
