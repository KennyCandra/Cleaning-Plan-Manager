import type { Scan } from '@shared/api/types'
import { StatusTag } from '../../components/StatusTag'
import { Tag } from '../../components/Tag'
import type { RecordCheck } from './record'

/** A scan's status, unless its record fails the audit check or was marked as not trusted. */
export function RecordTag({ scan, check }: { scan: Scan; check: RecordCheck }) {
  if (check.problem) {
    return (
      <Tag tone="solid" icon="warn">
        Record changed
      </Tag>
    )
  }
  if (check.distrusted) {
    return (
      <Tag tone="danger" icon="cross">
        Not trusted
      </Tag>
    )
  }
  return <StatusTag state={scan.state} />
}
