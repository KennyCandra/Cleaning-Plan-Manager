import type { Cleaning } from '@shared/api/types'
import { StatusTag } from '../../components/StatusTag'
import { Tag } from '../../components/Tag'
import { phaseOf } from './board'

/** A cleaning's status, which tells an open window from one still to come. */
export function PhaseTag({ cleaning, now }: { cleaning: Cleaning; now: Date }) {
  switch (phaseOf(cleaning, now)) {
    case 'open':
      return (
        <Tag tone="info" icon="clock">
          Due now
        </Tag>
      )
    case 'later':
      return (
        <Tag tone="neutral" icon="calendar">
          Upcoming
        </Tag>
      )
    default:
      return <StatusTag state={cleaning.state} />
  }
}
