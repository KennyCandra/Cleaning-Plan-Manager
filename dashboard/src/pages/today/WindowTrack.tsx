import type { CleaningState, WindowBar } from '@shared/cleaning'

const WINDOW: Partial<Record<CleaningState, string>> = {
  done: 'border-done bg-done',
  late: 'border-late bg-late-soft',
  overdue: 'border-danger hatch',
}

/** One row of the timeline: the block is the cleaning window, the dot is the scan. `now` is a percentage too. */
export const WindowTrack = ({ bar: { state, start, width, scan }, now }: { bar: WindowBar; now: number | null }) => (
  <span aria-hidden="true" className="relative block h-4 rounded-[5px] bg-subtle">
    <span
      className={`absolute inset-y-0 rounded-sm border ${WINDOW[state] ?? 'border-primary bg-primary-soft'}`}
      style={{ left: `${start}%`, width: `${width}%` }}
    />
    {now !== null && <span className="absolute -inset-y-10 border-l border-dashed border-primary" style={{ left: `${now}%` }} />}
    {scan !== null && (
      <span className="absolute top-[3px] size-2.5 -translate-x-1/2 rounded-full border-2 border-surface bg-fg" style={{ left: `${scan}%` }} />
    )}
  </span>
)
