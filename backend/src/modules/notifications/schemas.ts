import { z } from 'zod';

const PushToken = z.string().max(100).regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, 'Not an Expo push token');

export const PushTokenBody = z.object({ token: PushToken });
export const PushTokenParams = z.object({ token: PushToken });
export const PushTokenResponse = z.object({ registered: z.boolean() });
