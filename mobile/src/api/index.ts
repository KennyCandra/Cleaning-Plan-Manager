import { createApi } from '@shared/api/api';
import { createHttpTransport } from '@shared/api/http';

import { sessionStore } from '@/auth/sessionStore';

const url = process.env.EXPO_PUBLIC_API_URL;
if (!url) throw new Error('EXPO_PUBLIC_API_URL is not set. Copy .env.example to .env and set the API address.');

export const api = createApi(createHttpTransport(url, sessionStore));
