import type { ReviewOutcome } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'

const LOOKS = {
  trust: { label: 'Mark as trusted', icon: 'check', color: 'text-done!' },
  distrust: { label: 'Mark as not trusted', icon: 'cross', color: 'text-danger!' },
} as const

/** The decisions an admin can make about a changed record, side by side on their own row. */
export const ReviewButtons = ({ outcomes, onChoose }: { outcomes: ReviewOutcome[]; onChoose(outcome: ReviewOutcome): void }) => (
  <div className="flex w-full flex-wrap gap-2">
    {outcomes.map((outcome) => {
      const { label, icon, color } = LOOKS[outcome]
      return (
        <Button key={outcome} size="sm" className={`flex-1 gap-1.5! px-2! ${color}`} onClick={() => onChoose(outcome)}>
          <Icon name={icon} size={14} />
          {label}
        </Button>
      )
    })}
  </div>
)
