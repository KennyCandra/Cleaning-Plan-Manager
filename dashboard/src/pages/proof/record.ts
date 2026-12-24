import type { AuditCheck, Scan } from '@shared/api/types'
import { plural } from '@shared/text'

export type AuditProblem = AuditCheck['problems'][number]

/** What the audit check says about one scan's record. Of several problems, the one an admin can act on comes first. */
export function recordCheck(audit: AuditCheck | undefined, scanId: string) {
  const isThis = (entry: { scanId: string }) => entry.scanId === scanId
  const problems = audit?.problems.filter(isThis) ?? []
  return {
    problem: problems.find((problem) => problem.canBeReviewed) ?? problems[0],
    distrusted: audit?.distrusted.find(isThis),
    trusted: audit?.trusted.find(isThis),
  }
}

export type RecordCheck = ReturnType<typeof recordCheck>

/** "1 scan marked as not trusted, 2 changed scans accepted", or empty when no record was reviewed. */
export const reviewSummary = ({ distrusted, trusted }: AuditCheck) =>
  [
    distrusted.length > 0 && `${plural(distrusted.length, 'scan')} marked as not trusted`,
    trusted.length > 0 && `${plural(trusted.length, 'changed scan')} accepted`,
  ]
    .filter(Boolean)
    .join(', ')

/** "3 of 4": the ticked items. */
export const checklistCount = (checklist: Scan['checklist']) => `${checklist.filter((item) => item.done).length} of ${checklist.length}`
