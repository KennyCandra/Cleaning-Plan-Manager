import type { Scan } from '@shared/api/types'
import { addDays, localDay } from '@shared/time'
import { useEffect, useState } from 'react'
import { useAuditCheck, useOverdue, useRooms, useScans, useStaff } from '../api/hooks'
import { Button } from '../components/Button'
import { Card, CardFooter } from '../components/Card'
import { EmptyState, ErrorState } from '../components/EmptyState'
import { Field, Input, OptionSelect } from '../components/Form'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { SegmentedControl } from '../components/SegmentedControl'
import { oneOf, useUrlFilters, type UrlFilters } from '../lib/searchParams'
import { ChainBanner } from './proof/ChainBanner'
import { ExportModal } from './proof/ExportModal'
import { OverdueTable } from './proof/OverdueTable'
import { RecordInspector } from './proof/RecordInspector'
import { ScansTable } from './proof/ScansTable'

const PAGE_SIZE = 10
const DEFAULT_DAYS = 7
const FILTER_KEYS = ['view', 'roomId', 'staffId', 'from', 'to', 'page'] as const
const VIEWS = ['scans', 'overdue'] as const
const FILTER_FIELD = 'min-w-0 flex-[1_1_40%] md:max-w-[200px] md:min-w-36 md:flex-1'

export function Proof() {
  const [filters, setFilters] = useUrlFilters(FILTER_KEYS)
  const [isExporting, setIsExporting] = useState(false)
  const [openScan, setOpenScan] = useState<Scan | null>(null)

  const view = oneOf(filters.view, VIEWS) ?? 'scans'
  const { roomId, staffId } = filters
  const today = localDay()
  const to = filters.to ?? today
  const from = filters.from ?? addDays(to, 1 - DEFAULT_DAYS)
  // The date fields only offer valid periods, but any date can be typed.
  const isPeriodValid = from <= to
  const isFiltered = Boolean(roomId || staffId || filters.from || filters.to)

  const rooms = useRooms()
  const staff = useStaff()
  const audit = useAuditCheck()
  const page = Math.max(1, Math.trunc(Number(filters.page)) || 1)
  const query = { roomId, staffId, from, to }
  const scans = useScans({ ...query, page, pageSize: PAGE_SIZE }, isPeriodValid)
  const overdue = useOverdue(query, isPeriodValid)
  const shown = view === 'scans' ? scans : overdue

  // An old link can point past the end of a list that got shorter.
  const lastPage = scans.isPlaceholderData ? undefined : scans.data?.totalPages
  useEffect(() => {
    if (lastPage && page > lastPage) setFilters({ page: String(lastPage) })
  }, [page, lastPage, setFilters])

  // The open record may not be in the new list, so it closes with every change.
  const change = (patch: UrlFilters<(typeof FILTER_KEYS)[number]>) => {
    setOpenScan(null)
    setFilters(patch)
  }
  // Changing any filter goes back to the first page.
  const filter = (patch: UrlFilters<(typeof FILTER_KEYS)[number]>) => change({ ...patch, page: '' })
  const clear = () => filter({ roomId: '', staffId: '', from: '', to: '' })
  const clearButton = <Button onClick={clear}>Clear filters</Button>

  return (
    <>
      <PageHeader
        title="Proof trail"
        actions={
          <Button variant="primary" onClick={() => setIsExporting(true)}>
            <Icon name="download" />
            Export proof
          </Button>
        }
      />
      <ChainBanner audit={audit} onShow={setOpenScan} />

      <SegmentedControl
        look="tabs"
        label="Show"
        options={[
          { value: 'scans', label: 'Scans', count: scans.data?.total },
          { value: 'overdue', label: 'Overdue and missed', count: overdue.data?.items.length },
        ]}
        value={view}
        onChange={(next) => filter({ view: next })}
      />

      <div className="flex flex-wrap items-end gap-x-1.5 gap-y-2.5 md:gap-2.5">
        <Field label="Room" className={FILTER_FIELD}>
          <OptionSelect
            look="filter"
            placeholder="All rooms"
            options={rooms.data}
            value={roomId ?? ''}
            onChange={(e) => filter({ roomId: e.target.value })}
          />
        </Field>
        <Field label="Staff" className={FILTER_FIELD}>
          <OptionSelect
            look="filter"
            placeholder="All staff"
            options={staff.data}
            value={staffId ?? ''}
            onChange={(e) => filter({ staffId: e.target.value })}
          />
        </Field>
        <Field label="From" className={FILTER_FIELD}>
          <Input look="filter" type="date" value={from} max={to} onChange={(e) => filter({ from: e.target.value })} />
        </Field>
        <Field label="To" className={FILTER_FIELD}>
          <Input look="filter" type="date" value={to} min={from} max={today} onChange={(e) => filter({ to: e.target.value })} />
        </Field>
        <Button onClick={() => filter({ from: today, to: today })}>Today</Button>
        <Button onClick={() => filter({ from: '', to: '' })}>Last {DEFAULT_DAYS} days</Button>
        {isFiltered && (
          <Button variant="text" onClick={clear} className="min-h-[42px]!">
            Clear
          </Button>
        )}
      </div>

      <div className="flex items-start gap-5">
        <Card className="flex-1">
          {!isPeriodValid ? (
            <EmptyState icon="calendar" title="The period ends before it starts" action={clearButton}>
              Choose a From date that is not after the To date.
            </EmptyState>
          ) : shown.isError ? (
            <ErrorState title="The proof trail did not load" error={shown.error} onRetry={shown.refetch} />
          ) : view === 'scans' ? (
            scans.data?.total === 0 ? (
              <EmptyState
                icon="search"
                title={isFiltered ? 'No scans match these filters' : `No scans in the last ${DEFAULT_DAYS} days`}
                action={isFiltered && clearButton}
              >
                {isFiltered ? 'Try another room or person, or a longer period.' : 'Scans show up here as soon as staff confirm a room.'}
              </EmptyState>
            ) : (
              <>
                <ScansTable scans={scans.data?.items} audit={audit.data} selectedId={openScan?.id} onOpen={setOpenScan} />
                {scans.data && <Pagination result={scans.data} noun="scans" onPage={(next) => change({ page: String(next) })} />}
              </>
            )
          ) : overdue.data?.items.length === 0 ? (
            <EmptyState icon="check" title="Nothing overdue or missed" action={isFiltered && clearButton}>
              Every planned cleaning in this period was scanned.
            </EmptyState>
          ) : (
            <>
              <OverdueTable cleanings={overdue.data?.items} />
              <CardFooter>Overdue rooms can still be scanned today and then count as done late. At midnight they become missed.</CardFooter>
            </>
          )}
        </Card>
        {openScan && <RecordInspector key={openScan.id} scan={openScan} period={{ from, to }} isBesideList onClose={() => setOpenScan(null)} />}
      </div>

      {isExporting && (
        <ExportModal initial={{ roomId: roomId ?? '', from, to }} isStaffFiltered={Boolean(staffId)} onClose={() => setIsExporting(false)} />
      )}
    </>
  )
}
