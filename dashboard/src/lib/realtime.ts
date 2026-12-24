import { createStore } from '@shared/store'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { invalidateScanData } from '../api/hooks'
import { sessionStore } from '../auth/session'
import { useStore } from '@shared/hooks'

export type LiveStatus = 'connecting' | 'live' | 'offline'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anonKey } = import.meta.env
const config = url && anonKey ? { url, anonKey } : null

const statusStore = createStore<LiveStatus>(config ? 'connecting' : 'offline')

export const useLiveStatus = () => useStore(statusStore)

let client: Promise<SupabaseClient> | null = null

/** supabase-js is only needed for Realtime, so it is loaded on demand in its own chunk. */
function loadClient({ url, anonKey }: NonNullable<typeof config>): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    // Auth lives in the backend, so the token comes from our session. Realtime asks for it again on every
    // heartbeat: a token passed to `setAuth(token)` instead would be replaced by the anon key.
    createClient(url, anonKey, { accessToken: async () => sessionStore.get()?.tokens.accessToken ?? null }),
  )
  return client
}

/**
 * Subscribes to new scans and refetches the data that depends on them. Row-level security reads the role
 * from the admin's JWT, so the socket carries the current access token and is re-authorised after a refresh.
 */
export function useLiveUpdates() {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!config) return
    let stop: (() => void) | null = null
    let unmounted = false

    void loadClient(config).then(async (supabase) => {
      // The channel joins with whatever token is set at that moment, so wait for it before subscribing.
      await supabase.realtime.setAuth()
      if (unmounted) return

      const stopAuthorizing = sessionStore.subscribe(() => void supabase.realtime.setAuth())
      const channel = supabase
        .channel('admin:scans')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'scans' }, () => void invalidateScanData(queryClient))
        .subscribe((status) => {
          statusStore.set(status === 'SUBSCRIBED' ? 'live' : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' ? 'offline' : 'connecting')
        })

      stop = () => {
        stopAuthorizing()
        void supabase.removeChannel(channel)
      }
    })

    return () => {
      unmounted = true
      stop?.()
    }
  }, [queryClient])
}
