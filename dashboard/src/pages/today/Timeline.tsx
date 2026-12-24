import type { Cleaning } from '@shared/api/types'
import { axisPercent, axisTicks, cleaningWindow, dayAxis, floorsOf, windowBar } from '@shared/cleaning'
import { localClock, localMinutes, TIME_ZONE_CITY } from '@shared/time'
import { Link } from 'react-router-dom'
import { cleaningLink } from './board'
import { PhaseTag } from './PhaseTag'
import { WindowTrack } from './WindowTrack'

// The axis and every row share these widths, so the hours line up with the bars.
const COLUMNS = 'grid grid-cols-[116px_minmax(0,1fr)] items-center gap-2 px-3 md:grid-cols-[150px_minmax(0,1fr)_104px] md:gap-3.5 md:px-5'

/** Every cleaning on one time axis, floor by floor. */
export function Timeline({ cleanings, now }: { cleanings: Cleaning[]; now: Date }) {
  const axis = dayAxis(cleanings)
  const minutes = localMinutes(now)
  const nowPercent = minutes >= axis.from && minutes <= axis.to ? axisPercent(axis, minutes) : null

  return (
    <>
      <div aria-hidden="true" className={`${COLUMNS} h-10 text-[11px] text-fg-muted`}>
        <span>Room / staff</span>
        <span className="relative h-4">
          {axisTicks(axis).map((tick) => (
            <span key={tick} className="absolute -translate-x-1/2 max-md:even:hidden" style={{ left: `${axisPercent(axis, tick)}%` }}>
              {tick / 60}
            </span>
          ))}
        </span>
        <span className="hidden text-right md:block">Status</span>
      </div>

      {floorsOf(cleanings).map((floor) => (
        <section key={floor} aria-label={`Floor ${floor}`}>
          <h3 className="caps border-y border-line bg-subtle/55 px-3.5 py-2.5 md:px-[21px]">Floor {floor}</h3>
          <ul className="divide-y divide-line">
            {cleanings
              .filter((c) => c.floor === floor)
              .map((cleaning) => (
                <li key={cleaning.scheduleId}>
                  <Link to={cleaningLink(cleaning)} className={`${COLUMNS} overflow-hidden py-2.5 -outline-offset-3 hover:bg-primary-soft/45`}>
                    <span className="flex min-w-0 flex-col items-start text-xs text-fg-muted">
                      <span className="text-[13px] font-semibold text-fg wrap-anywhere">{cleaning.roomName}</span>
                      <span>{cleaning.staffName}</span>
                      <span>{cleaningWindow(cleaning)}</span>
                      <span className="mt-1 md:hidden">
                        <PhaseTag cleaning={cleaning} now={now} />
                      </span>
                    </span>
                    <WindowTrack bar={windowBar(cleaning, axis, minutes)} now={nowPercent} />
                    <span className="hidden justify-end md:flex">
                      <PhaseTag cleaning={cleaning} now={now} />
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}

      <p className="border-t border-line p-5 text-[13px] text-fg-muted">
        {TIME_ZONE_CITY} time. {nowPercent !== null && `The dotted line marks ${localClock(now)}. `}Dots mark scans.
      </p>
    </>
  )
}
