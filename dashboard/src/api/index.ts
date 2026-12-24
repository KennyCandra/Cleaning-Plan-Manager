import { createApi } from '@shared/api/api'
import { createHttpTransport } from '@shared/api/http'
import { sessionStore } from '../auth/session'

const url = import.meta.env.VITE_API_URL
if (!url) throw new Error('VITE_API_URL is not set. Copy .env.example to .env and set the API address.')

export const api = createApi(createHttpTransport(url, sessionStore))
