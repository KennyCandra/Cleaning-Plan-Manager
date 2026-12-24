import type { Cleaning } from '@shared/api/types'
import { countStates } from '@shared/cleaning'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { Tag } from '../../components/Tag'

interface RosterModalProps {
  people: { id: string; name: string }[]
  cleanings: Cleaning[]
  onPick(staffId: string): void
  onClose(): void
}

/** Who works today and how far they are. Picking someone filters the plan. */
export function RosterModal({ people, cleanings, onPick, onClose }: RosterModalProps) {
  return (
    <Modal title="Staff on duty" description="Everyone with a cleaning scheduled today." onClose={onClose}>
      {people.length === 0 && <p className="text-fg-muted">Nobody has a cleaning today.</p>}
      <ul className="divide-y divide-line">
        {people.map(({ id, name }) => {
          const states = cleanings.filter((c) => c.staffId === id).map((c) => c.state)
          const overdue = countStates(states, 'overdue')
          return (
            <li key={id}>
              <button type="button" onClick={() => onPick(id)} className="flex w-full items-center gap-3 px-1 py-3.5 text-left font-medium hover:bg-primary-soft/45">
                <Avatar name={name} />
                <span className="min-w-0 flex-1">
                  {name}
                  <span className="block text-[13px] font-normal text-fg-muted">
                    {countStates(states, 'done', 'late')} of {states.length} confirmed
                  </span>
                </span>
                {overdue > 0 && (
                  <Tag tone="danger" icon="warn">
                    {overdue} overdue
                  </Tag>
                )}
                <Icon name="chevronRight" size={15} />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
