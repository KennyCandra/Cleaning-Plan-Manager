import { useStore } from '@shared/hooks';
import { localClock } from '@shared/time';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { createPersistentStore } from '@/lib/persistentStore';

import { allowNotifications, CHANNEL_ID, pushToken, registerPush, unregisterPush } from './pushNotifications';
import { useToday } from './today';

/** The switch on the Profile tab. */
export const remindersEnabled = createPersistentStore('overdue-reminders', true);

// Also show a reminder while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

interface Reminder {
  scheduleId: string;
  name: string;
  floor: number;
  windowEnd: string;
}

async function schedule(reminders: Reminder[], isCurrent: () => boolean): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (reminders.length === 0 || !(await allowNotifications())) return;
  for (const { scheduleId, name, floor, windowEnd } of reminders) {
    if (!isCurrent()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: scheduleId,
      content: {
        title: `${name} is overdue`,
        body: `Floor ${floor}. The time window closed at ${localClock(windowEnd)}. You can still scan it today.`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(windowEnd), channelId: CHANNEL_ID },
    });
  }
}

/**
 * Plans a notification for the moment each of today's open rooms becomes overdue, and takes it back
 * once the room is scanned. Once the server sends push notifications to this phone, it plans none itself.
 */
export function useOverdueReminders(): void {
  const enabled = useStore(remindersEnabled);
  const isPushed = useStore(pushToken) !== null;
  const { rooms } = useToday();

  useEffect(() => {
    if (enabled) registerPush().catch(() => undefined);
    else unregisterPush();
  }, [enabled]);

  // As text, so a refetch with the same rooms does not plan everything again.
  const wanted = JSON.stringify(
    enabled && !isPushed && rooms
      ? rooms
          .filter((room) => room.state === 'due')
          .map(({ scheduleId, name, floor, windowEnd }): Reminder => ({ scheduleId, name, floor, windowEnd }))
      : [],
  );

  useEffect(() => {
    let current = true;
    schedule(JSON.parse(wanted) as Reminder[], () => current).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [wanted]);

  // Runs when the person signs out.
  useEffect(() => () => void Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined), []);
}
