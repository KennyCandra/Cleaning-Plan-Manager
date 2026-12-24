import type {
  LoginBody,
  NewRoom,
  NewSchedule,
  OverdueQuery,
  ProofQuery,
  ResetPasswordBody,
  ReviewBody,
  RoomChanges,
  Scan,
  ScansQuery,
  ScheduleChanges,
} from '@shared/api/types'
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { sessionStore, signOut } from '../auth/session'
import { useToast } from '../components/useToast'
import { api } from './index'

/** Every query key in one place, nested so a prefix invalidates a whole family. */
const queryKeys = {
  staff: ['staff'],
  rooms: ['rooms'],
  scans: ['scans'],
  scanList: (query: ScansQuery) => ['scans', query],
  scan: (id: string) => ['scans', id],
  reports: ['reports'],
  kpis: ['reports', 'kpis'],
  overdue: (query: OverdueQuery) => ['reports', 'overdue', query],
  audit: ['audit'],
} as const

const invalidate = (queryClient: QueryClient, ...keys: (readonly string[])[]) =>
  Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))

/** A new scan changes the scan list, today's board, the reports and the audit log. */
export const invalidateScanData = (queryClient: QueryClient) =>
  invalidate(queryClient, queryKeys.scans, queryKeys.reports, queryKeys.audit)

/* ---------- Signing in ---------- */

export function useSignIn() {
  const toast = useToast()
  return useMutation({
    mutationFn: async (body: LoginBody) => {
      const { user, session: tokens } = await api.post('/auth/login', { body })
      // The backend refuses staff on every admin route; saying so here saves them a dashboard full of errors.
      if (user.role !== 'admin') throw new Error('This account is not an admin. Sign in with an admin account.')
      if (!tokens) throw new Error('Confirm your email address first, then sign in.')
      sessionStore.set({ user, tokens })
      return user
    },
    onSuccess: ({ name }) => toast.show(`Signed in as ${name}`),
    onError: toast.error,
  })
}

export function useResetPassword() {
  const toast = useToast()
  return useMutation({
    mutationFn: (body: ResetPasswordBody) => api.post('/auth/reset-password', { body }),
    onSuccess: () => {
      // The old session's access token would still work here until it expires.
      signOut()
      toast.show('Password changed')
    },
    onError: toast.error,
  })
}

/* ---------- Reading ---------- */

export const useStaff = () => useQuery({ queryKey: queryKeys.staff, queryFn: () => api.get('/staff'), staleTime: 5 * 60_000 })

export const useRooms = () => useQuery({ queryKey: queryKeys.rooms, queryFn: () => api.get('/rooms/') })

// Realtime pushes new scans; the interval also catches windows that close without one.
export const useKpis = () => useQuery({ queryKey: queryKeys.kpis, queryFn: () => api.get('/reports/kpis'), refetchInterval: 60_000 })

export const useScans = (query: ScansQuery, enabled = true) =>
  useQuery({
    queryKey: queryKeys.scanList(query),
    queryFn: () => api.get('/scans/', { query }),
    placeholderData: keepPreviousData,
    enabled,
  })

const fetchScan = (id: string) => api.get('/scans/{id}', { path: { id } })

/** An open record, which starts as the scan that was clicked and then follows its changes. */
export const useScan = (scan: Scan) =>
  useQuery({ queryKey: queryKeys.scan(scan.id), queryFn: () => fetchScan(scan.id), initialData: scan }).data

/** Loads one scan on request, for a record that may not be on the page shown. */
export const useFindScan = () => useMutation({ mutationFn: fetchScan, onError: useToast().error })

export const useOverdue = (query: OverdueQuery, enabled = true) =>
  useQuery({
    queryKey: queryKeys.overdue(query),
    queryFn: () => api.get('/reports/overdue', { query }),
    placeholderData: keepPreviousData,
    enabled,
  })

/** Checks what is new since the last check. A change to an older record is found by `useFullAuditCheck`. */
export const useAuditCheck = () => useQuery({ queryKey: queryKeys.audit, queryFn: () => api.get('/audit/verify') })

/** Checks the whole audit log again on request. */
export function useFullAuditCheck() {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: async () => {
      // A quick check still on its way must not replace this answer.
      await queryClient.cancelQueries({ queryKey: queryKeys.audit })
      return api.get('/audit/verify', { query: { full: 'true' } })
    },
    onSuccess: (check) => {
      queryClient.setQueryData(queryKeys.audit, check)
      if (check.valid) toast.show('No new problems found')
      else toast.show('Audit log is broken', 'error')
      // A reviewed scan that changed again no longer counts as reviewed.
      return invalidate(queryClient, queryKeys.scans, queryKeys.reports)
    },
    onError: toast.error,
  })
}

/** Fetches the figures and scans of the Today page again on request. */
export function useRefreshToday() {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: () =>
      Promise.all(
        [queryKeys.kpis, queryKeys.scans].map((queryKey) =>
          queryClient.refetchQueries({ queryKey, type: 'active' }, { throwOnError: true }),
        ),
      ),
    onSuccess: () => toast.show('Up to date'),
    onError: toast.error,
  })
}

/* ---------- Changing ---------- */

/** Rooms and schedules decide what is planned, so every change to them also refreshes the reports. */
function usePlanMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn,
    onSuccess: () => invalidate(queryClient, queryKeys.rooms, queryKeys.reports),
    onError: toast.error,
  })
}

export const useCreateRoom = () => usePlanMutation((body: NewRoom) => api.post('/rooms/', { body }))

export const useUpdateRoom = () =>
  usePlanMutation(({ id, ...body }: RoomChanges & { id: string }) => api.patch('/rooms/{id}', { path: { id }, body }))

export const useCreateSchedule = () =>
  usePlanMutation(({ roomId, ...body }: NewSchedule & { roomId: string }) =>
    api.post('/rooms/{id}/schedules', { path: { id: roomId }, body }),
  )

export const useUpdateSchedule = () =>
  usePlanMutation(({ id, ...body }: ScheduleChanges & { id: string }) => api.patch('/schedules/{id}', { path: { id }, body }))

export const useExportProof = () =>
  useMutation({ mutationFn: (query: ProofQuery) => api.download('/reports/proof', { query }), onError: useToast().error })

export type ReviewOutcome = 'trust' | 'distrust'

/** Decides whether a changed record counts as a cleaning, so the reports change with it. */
export function useReviewScan() {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: ({ outcome, ...body }: ReviewBody & { outcome: ReviewOutcome }) => api.post(`/audit/${outcome}`, { body }),
    onSuccess: (_, { outcome }) => {
      toast.show(outcome === 'trust' ? 'Marked as trusted' : 'Marked as not trusted')
      return invalidateScanData(queryClient)
    },
    onError: toast.error,
  })
}
