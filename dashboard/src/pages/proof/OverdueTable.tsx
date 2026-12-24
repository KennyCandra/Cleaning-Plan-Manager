import type { Cleaning } from '@shared/api/types'
import { cleaningWindow } from '@shared/cleaning'
import { useNow } from '@shared/hooks'
import { formatDayShort, localClock, spanBetween } from '@shared/time'
import { Link } from 'react-router-dom'
import { buttonClass } from '../../components/buttonClass'
import { Icon } from '../../components/Icon'
import { TableSkeleton } from '../../components/Skeleton'
import { StatusTag } from '../../components/StatusTag'
import { Table } from '../../components/Table'

const COLUMNS = [
  { heading: 'Room' },
  { heading: 'Staff', className: 'max-md:hidden' },
  { heading: 'Time window' },
  { heading: 'Closed', className: 'max-md:hidden' },
  { heading: 'Result' },
  { className: 'max-md:hidden' },
] as const
const SKELETON = ['h-4 w-32', 'h-4 w-24', 'h-4 w-28', 'h-4 w-32', 'h-6 w-20', 'ml-auto h-4 w-20']

/** Planned cleanings without a scan: overdue ones can still be saved today, missed ones cannot. */
export function OverdueTable({ cleanings }: { cleanings: Cleaning[] | undefined }) {
  const now = useNow(30_000)
  return (
    <Table caption="Overdue and missed cleanings" columns={COLUMNS}>
      {cleanings ? (
        <tbody>
          {cleanings.map((cleaning) => (
            <OverdueRow key={cleaning.scheduleId + cleaning.day} cleaning={cleaning} now={now} />
          ))}
        </tbody>
      ) : (
        <TableSkeleton columns={SKELETON} />
      )}
    </Table>
  )
}

function OverdueRow({ cleaning, now }: { cleaning: Cleaning; now: Date }) {
  const closed = `${formatDayShort(cleaning.day)}, ${localClock(cleaning.windowEnd)}`
  const ago = cleaning.state === 'overdue' && `${spanBetween(cleaning.windowEnd, now)} ago`
  const link = (
    <Link to={`/schedules?room=${cleaning.roomId}`} aria-label={`Schedule of ${cleaning.roomName}`} className={buttonClass('text')}>
      Schedule
      <Icon name="arrow" size={14} />
    </Link>
  )
  return (
    <tr>
      <th scope="row" className="max-w-[300px] min-w-30 text-sm font-semibold wrap-anywhere">
        {cleaning.roomName}
        <span className="block text-[13px] font-normal text-fg-muted">
          Floor {cleaning.floor}
          <span className="md:hidden">, {cleaning.staffName}</span>
        </span>
      </th>
      <td className="max-md:hidden">{cleaning.staffName}</td>
      <td>
        <span className="num text-sm font-semibold md:whitespace-nowrap">{cleaningWindow(cleaning)}</span>
        <span className="block text-xs text-fg-muted md:hidden">{formatDayShort(cleaning.day)}</span>
      </td>
      <td className="max-md:hidden">
        {closed}
        {ago && <span className="block text-xs text-fg-muted">{ago}</span>}
      </td>
      <td>
        <StatusTag state={cleaning.state} />
        <div className="md:hidden">{link}</div>
      </td>
      <td className="text-right max-md:hidden">{link}</td>
    </tr>
  )
}
