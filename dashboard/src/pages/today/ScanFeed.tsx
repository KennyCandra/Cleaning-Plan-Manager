import type { Scan } from '@shared/api/types'
import { CLEANING_STATES } from '@shared/cleaning'
import { plural } from '@shared/text'
import { localClock, spanBetween } from '@shared/time'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useScans } from '../../api/hooks'
import { buttonClass } from '../../components/buttonClass'
import { Card, CardFooter } from '../../components/Card'
import { Icon } from '../../components/Icon'
import { LiveIndicator } from '../../components/LiveIndicator'
import { Skeleton } from '../../components/Skeleton'
import { RecordInspector } from '../proof/RecordInspector'

const FEED_SIZE = 8
/** Between a phone and a desktop the feed is under the plan, wide enough for two columns. */
const LIST = 'grid md:max-lg:grid-cols-2'
const ITEM = 'flex w-full items-start gap-[11px] border-t border-line px-5 py-4 text-left md:max-lg:group-even:border-l'

/** Newest scans first. New ones arrive by themselves over Realtime. */
export function ScanFeed({ day }: { day: string }) {
  const scans = useScans({ from: day, to: day, pageSize: FEED_SIZE })
  const [openScan, setOpenScan] = useState<Scan | null>(null)

  return (
    <Card title="Recent scans" aside={<LiveIndicator />}>
      {scans.isPending && <ScanFeedSkeleton />}
      {scans.isError && <p className="border-t border-line p-5 text-fg-muted">{scans.error.message}</p>}
      {scans.data?.total === 0 && <p className="border-t border-line p-5 text-fg-muted">No scans yet. The first one shows up here by itself.</p>}
      {scans.data && scans.data.total > 0 && (
        <ul aria-live="polite" className={LIST}>
          {scans.data.items.map((scan) => (
            <li key={scan.id} className="group">
              <FeedItem scan={scan} onOpen={() => setOpenScan(scan)} />
            </li>
          ))}
        </ul>
      )}
      <CardFooter>
        <span className="text-xs">{scans.data ? `${plural(scans.data.total, 'scan')} today` : ''}</span>
        <Link to={`/proof?from=${day}&to=${day}`} className={buttonClass('text')}>
          Open proof trail
          <Icon name="arrow" size={15} />
        </Link>
      </CardFooter>
      {openScan && <RecordInspector scan={openScan} period={{ from: day, to: day }} onClose={() => setOpenScan(null)} />}
    </Card>
  )
}

function FeedItem({ scan, onOpen }: { scan: Scan; onOpen(): void }) {
  const isLate = scan.state === 'late'
  return (
    <button type="button" onClick={onOpen} className={`${ITEM} h-full -outline-offset-3 hover:bg-primary-soft/45`}>
      <span className={`grid size-[34px] shrink-0 place-items-center rounded-full ${isLate ? 'bg-late-soft text-late' : 'bg-done-soft text-done'}`}>
        <Icon name={CLEANING_STATES[scan.state].icon} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold tracking-[-0.2px] wrap-anywhere">{scan.roomName}</span>
        <span className="mt-[3px] text-[13px] text-fg-muted">{scan.staffName}</span>
        {isLate && scan.windowEnd && (
          <span className="text-xs text-late">Done {spanBetween(scan.windowEnd, scan.scannedAt)} late</span>
        )}
        {scan.isDelayedSync && <span className="text-xs text-pending">Offline scan, synced {localClock(scan.syncedAt)}</span>}
      </span>
      <time dateTime={scan.scannedAt} className="num text-sm font-semibold">
        {localClock(scan.scannedAt)}
      </time>
    </button>
  )
}

export function ScanFeedSkeleton() {
  return (
    <ul aria-label="Loading" className={LIST}>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className={`group ${ITEM}`}>
          <Skeleton className="size-[34px] rounded-full!" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-22" />
          </div>
          <Skeleton className="mt-1 h-3.5 w-10" />
        </li>
      ))}
    </ul>
  )
}
