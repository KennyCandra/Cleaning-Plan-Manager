import type { Kpis } from '@shared/api/types'
import { useNow } from '@shared/hooks'
import { formatDayShort, localClock, localDay, TIME_ZONE_CITY } from '@shared/time'
import { useEffect, useRef } from 'react'
import { useKpis, useRefreshToday } from '../api/hooks'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ErrorState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { oneOf, useUrlFilters } from '../lib/searchParams'
import { BOARD_FILTER_KEYS, BOARD_VIEWS, groupId, TODAY_GRID, type Phase } from './today/board'
import { DayBoard } from './today/DayBoard'
import { KpiRow } from './today/KpiRow'
import { ScanFeed } from './today/ScanFeed'
import { TodaySkeleton } from './today/TodaySkeleton'

export function Today() {
  const kpis = useKpis()
  const refresh = useRefreshToday()
  const now = useNow(30_000)

  return (
    <>
      <PageHeader
        title="Today"
        actions={
          <>
            <p className="mr-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-fg-muted md:text-[13px]">
              <Icon name="calendar" size={17} />
              {formatDayShort(kpis.data?.day ?? localDay(now))}
              <span aria-hidden="true" className="h-[18px] w-px bg-line" />
              <Icon name="clock" size={16} />
              {localClock(now)} {TIME_ZONE_CITY}
            </p>
            <Button size="icon" aria-label="Refresh today" title="Refresh today" disabled={refresh.isPending} onClick={() => refresh.mutate()}>
              <Icon name="redo" className={refresh.isPending ? 'motion-safe:animate-spin' : ''} />
            </Button>
          </>
        }
      />
      {kpis.data ? (
        <TodayContent kpis={kpis.data} now={now} />
      ) : kpis.isError ? (
        <Card>
          <ErrorState title="Today’s cleanings did not load" error={kpis.error} onRetry={kpis.refetch} />
        </Card>
      ) : (
        <TodaySkeleton />
      )}
    </>
  )
}

function TodayContent({ kpis, now }: { kpis: Kpis; now: Date }) {
  const [filters, setFilters] = useUrlFilters(BOARD_FILTER_KEYS)
  const view = oneOf(filters.view, BOARD_VIEWS) ?? 'priority'
  const isFiltered = Boolean(filters.floor || filters.staffId)
  const board = useRef<HTMLDivElement>(null)
  const target = useRef<Phase | null>(null)

  // A key figure leads to its group. That is only on the page once the unfiltered list has rendered, so this
  // looks after every render; setting the filters always causes one.
  useEffect(() => {
    if (!target.current || view !== 'priority' || isFiltered) return
    const group = document.getElementById(groupId(target.current)) ?? board.current
    target.current = null
    group?.scrollIntoView({ block: 'start' })
    group?.focus({ preventScroll: true })
  })

  const showGroup = (phase: Phase) => {
    target.current = phase
    setFilters({ view: '', floor: '', staffId: '' })
  }

  return (
    <>
      <KpiRow kpis={kpis} now={now} onShowGroup={showGroup} onPickStaff={(staffId) => setFilters({ staffId })} />
      <div className={TODAY_GRID}>
        <div ref={board} tabIndex={-1} className="min-w-0 scroll-mt-5 outline-none">
          <DayBoard cleanings={kpis.today} now={now} view={view} filters={filters} onFilter={setFilters} />
        </div>
        <ScanFeed day={kpis.day} />
      </div>
    </>
  )
}
