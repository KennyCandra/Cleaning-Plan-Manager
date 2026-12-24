import type { AuditCheck, Scan } from '@shared/api/types'
import { plural } from '@shared/text'
import { formatMoment } from '@shared/time'
import type { UseQueryResult } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useFindScan, useFullAuditCheck } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import type { IconName } from '../../components/icons'
import { Notice, type NoticeTone } from '../../components/Notice'
import { reviewSummary, type AuditProblem } from './record'

/** How many broken records the banner names before "and 12 more". */
const FIRST_FEW = 6

interface BannerProps {
  tone: NoticeTone
  icon: IconName
  title: string
  children: ReactNode
  actions?: ReactNode
}

const Banner = ({ title, children, ...notice }: BannerProps) => (
  <Notice role="status" {...notice}>
    <h2 className="font-semibold">{title}</h2>
    {children}
  </Notice>
)

/** Says whether the audit log's hash chain still holds, which records are broken, and what admins decided about others. */
export function ChainBanner({ audit, onShow }: { audit: UseQueryResult<AuditCheck>; onShow(scan: Scan): void }) {
  const fullCheck = useFullAuditCheck()

  const verify = (
    <Button size="sm" onClick={() => fullCheck.mutate()} disabled={fullCheck.isPending}>
      <Icon name="redo" />
      {fullCheck.isPending ? 'Verifying' : 'Verify again'}
    </Button>
  )

  if (audit.isPending) {
    return (
      <Banner tone="neutral" icon="link" title="Verifying the audit log">
        <p>Checking each record against the one before it.</p>
      </Banner>
    )
  }
  if (audit.isError) {
    return (
      <Banner tone="caution" icon="alert" title="The audit log could not be verified" actions={verify}>
        <p>{audit.error.message}</p>
      </Banner>
    )
  }

  const { entries, problems, fullCheckAt } = audit.data
  const reviewed = reviewSummary(audit.data)
  const lastFullCheck = `Last full check: ${formatMoment(fullCheckAt)}.`

  if (problems.length > 0) {
    return (
      <Banner tone="bad" icon="warn" title={`${plural(problems.length, 'record')} ${problems.length === 1 ? 'is' : 'are'} broken`} actions={verify}>
        <BrokenRecords problems={problems} onShow={onShow} />
        <p>
          {reviewed && `Already reviewed: ${reviewed}. `}
          {lastFullCheck}
        </p>
      </Banner>
    )
  }
  return (
    <Banner tone="good" icon="shield" title={reviewed ? `No new problems, ${reviewed}` : 'Audit log is intact'} actions={verify}>
      <p>
        {reviewed ? 'No problems in the other records.' : `No problems in ${plural(entries, 'record')}.`} {lastFullCheck}
      </p>
    </Banner>
  )
}

const nameOf = ({ auditId }: AuditProblem) => (auditId === null ? 'Scan without a record' : `Record ${auditId}`)

/** A button to open each broken record, and what is wrong with those that cannot be marked. */
function BrokenRecords({ problems, onShow }: { problems: AuditProblem[]; onShow(scan: Scan): void }) {
  const [isShowingAll, setIsShowingAll] = useState(false)
  const find = useFindScan()
  const shown = isShowingAll ? problems : problems.slice(0, FIRST_FEW)
  const hidden = problems.length - shown.length
  // Only a backup can repair these. For a scan without a record, its name on the button says it all.
  const unmarkable = shown.filter((problem) => !problem.canBeReviewed && problem.auditId !== null)

  return (
    <>
      <ul className="my-2 flex flex-wrap items-center gap-1.5">
        {shown.map((problem) => (
          <li key={`${problem.auditId}${problem.scanId}`}>
            {/* The API only finds a scan that still exists and has a record. */}
            <Button
              size="sm"
              disabled={problem.type === 'scan_missing' || problem.auditId === null || find.isPending}
              onClick={() => find.mutate(problem.scanId, { onSuccess: onShow })}
            >
              {nameOf(problem)}
            </Button>
          </li>
        ))}
        {hidden > 0 && (
          <li>
            <Button variant="text" className="px-1 text-danger!" onClick={() => setIsShowingAll(true)}>
              and {hidden} more
            </Button>
          </li>
        )}
      </ul>
      {unmarkable.map((problem) => (
        <p key={problem.auditId}>
          {nameOf(problem)}: {problem.message}.
        </p>
      ))}
      {unmarkable[0] && <p>Records from {unmarkable[0].auditId} on cannot be trusted as proof.</p>}
      {shown.some((problem) => problem.canBeReviewed) && <p>Open a record to see what is wrong. If you cannot restore it, mark it as trusted or not trusted.</p>}
    </>
  )
}
