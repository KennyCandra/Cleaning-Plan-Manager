import type { AuditCheck, Scan } from '@shared/api/types'
import { formatMoment, localClock } from '@shared/time'
import { Icon } from '../../components/Icon'
import { TableSkeleton } from '../../components/Skeleton'
import { Table } from '../../components/Table'
import { checklistCount, recordCheck } from './record'
import { RecordTag } from './RecordTag'

const EVIDENCE = 'max-lg:hidden'
const COLUMNS = [
  { heading: 'Record' },
  { heading: 'Scanned', className: 'max-md:hidden' },
  { heading: 'Room' },
  { heading: 'Staff', className: 'max-md:hidden' },
  { heading: 'Result' },
  { heading: 'Evidence', className: EVIDENCE },
] as const
const SKELETON = ['h-4 w-10', 'h-4 w-32', 'h-4 w-32', 'h-4 w-24', 'h-6 w-18', 'h-8 w-24']

interface ScansTableProps {
  /** `undefined` while loading. */
  scans: Scan[] | undefined
  audit: AuditCheck | undefined
  selectedId?: string
  onOpen(scan: Scan): void
}

export function ScansTable({ scans, audit, selectedId, onOpen }: ScansTableProps) {
  return (
    <Table caption="Scans" columns={COLUMNS}>
      {scans ? (
        <tbody>
          {scans.map((scan) => (
            <ScanRow
              key={scan.id}
              scan={scan}
              audit={audit}
              isSelected={scan.id === selectedId}
              onOpen={() => onOpen(scan)}
            />
          ))}
        </tbody>
      ) : (
        <TableSkeleton columns={SKELETON} />
      )}
    </Table>
  )
}

interface ScanRowProps {
  scan: Scan
  audit: AuditCheck | undefined
  isSelected: boolean
  onOpen(): void
}

function ScanRow({ scan, audit, isSelected, onOpen }: ScanRowProps) {
  const scannedAt = formatMoment(scan.scannedAt)
  const check = recordCheck(audit, scan.id)
  return (
    <tr
      onClick={onOpen}
      data-selected={isSelected || undefined}
      className={`cursor-pointer ${check.problem ? 'bg-danger-soft' : 'not-data-selected:hover:bg-primary-soft/45'}`}
    >
      <th scope="row">
        <button
          type="button"
          aria-expanded={isSelected}
          aria-label={`Record ${scan.auditId}, ${scan.roomName}`}
          className="num rounded-sm text-sm font-semibold text-primary hover:underline"
        >
          #{scan.auditId}
        </button>
      </th>
      <td className="max-md:hidden">
        <span className="num text-sm font-semibold whitespace-nowrap">{scannedAt}</span>
        {scan.isDelayedSync && <span className="block text-xs text-pending">Synced {localClock(scan.syncedAt)}</span>}
      </td>
      <td className="max-w-[300px] min-w-30 text-sm font-semibold wrap-anywhere">
        {scan.roomName}
        <span className="block text-xs font-normal text-fg-muted md:hidden">{scannedAt}</span>
        <span className="block text-[13px] font-normal text-fg-muted">
          Floor {scan.floor}
          <span className="md:hidden">, {scan.staffName}</span>
        </span>
      </td>
      <td className="max-md:hidden">{scan.staffName}</td>
      <td>
        <RecordTag scan={scan} check={check} />
        {check.trusted && (
          <span className="mt-1 flex items-center gap-1 text-xs font-medium text-late">
            <Icon name="shield" size={13} />
            Changed, accepted
          </span>
        )}
      </td>
      <td className={EVIDENCE}>
        <div className="flex items-center gap-2.5 text-xs whitespace-nowrap text-fg-muted">
          {scan.photoUrl ? (
            <img src={scan.photoUrl} alt={`Proof of ${scan.roomName}`} loading="lazy" className="h-[34px] w-[55px] rounded-tag object-cover" />
          ) : (
            'No photo'
          )}
          <span>{scan.checklist.length ? checklistCount(scan.checklist) : 'No checklist'}</span>
        </div>
      </td>
    </tr>
  )
}
