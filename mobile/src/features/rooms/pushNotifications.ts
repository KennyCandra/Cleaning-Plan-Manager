import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { api } from '@/api';
import { createPersistentStore } from '@/lib/persistentStore';

/** The backend sends to this channel too. */
export const CHANNEL_ID = 'overdue-rooms';

/** Set while the server sends this phone's overdue notifications. Without it the phone plans them itself. */
export const pushToken = createPersistentStore<string | null>('push-token', null);

/** Asks once. Afterwards it only reports what the person chose. */
export async function allowNotifications(): Promise<boolean> {
  // Android only asks for permission once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Overdue rooms',
    importance: Notifications.AndroidImportance.HIGH,
  });
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Needs a build with an EAS project id (`npx eas init`). Expo Go on Android has no push at all. */
export async function registerPush(): Promise<void> {
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
  if (!projectId || !(await allowNotifications())) return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api.post('/me/push-tokens', { body: { token } });
  pushToken.set(token);
}

/** Call it before the session is cleared: the request still needs it. */
export function unregisterPush(): void {
  const token = pushToken.get();
  if (!token) return;
  pushToken.set(null);
  api.delete('/me/push-tokens/{token}', { path: { token } }).catch(() => undefined);
}
