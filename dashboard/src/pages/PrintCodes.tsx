import type { Room } from '@shared/api/types'
import { floorsOf } from '@shared/cleaning'
import { plural } from '@shared/text'
import { formatDayFull, localDay } from '@shared/time'
import { Link, useSearchParams } from 'react-router-dom'
import { useRooms } from '../api/hooks'
import { Button } from '../components/Button'
import { buttonClass } from '../components/buttonClass'
import { Card } from '../components/Card'
import { EmptyState, ErrorState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { QrCode } from '../components/QrCode'
import { Skeleton } from '../components/Skeleton'

const CODES_PER_PAGE = 6
/** Longer names are set smaller, or a sign would outgrow its third of the page. */
const LONG_NAME = 40

/** Six rooms a page, and a new page for every floor, so the sheets can be handed out floor by floor. */
function toPages(rooms: Room[]): Room[][] {
  return floorsOf(rooms).flatMap((floor) => {
    const onFloor = rooms.filter((room) => room.floor === floor)
    return Array.from({ length: Math.ceil(onFloor.length / CODES_PER_PAGE) }, (_, i) =>
      onFloor.slice(i * CODES_PER_PAGE, (i + 1) * CODES_PER_PAGE),
    )
  })
}

/** A print preview of the door signs. `?room=<id>` prints a single one. */
export function PrintCodes() {
  const rooms = useRooms()
  const [params] = useSearchParams()
  const only = params.get('room')
  const toPrint = (rooms.data ?? []).filter((room) => (only ? room.id === only : room.isActive))
  const pages = toPages(toPrint)

  return (
    <main className="mx-auto flex max-w-[1100px] flex-col gap-6 p-3 md:p-6 print:block print:max-w-none print:p-0">
      <div className="print:hidden">
        <PageHeader
          title="Print QR codes"
          subtitle={rooms.data ? `${plural(toPrint.length, 'room')}, ${plural(pages.length, 'page')}, A4` : 'Door signs on A4'}
          actions={
            <>
              <Link to={only ? `/schedules?room=${only}` : '/schedules'} className={buttonClass()}>
                <Icon name="chevronLeft" />
                Back to schedules
              </Link>
              <Button variant="primary" onClick={() => window.print()} disabled={pages.length === 0}>
                <Icon name="print" />
                Print
              </Button>
            </>
          }
        />
      </div>

      {rooms.isPending && <Skeleton className="mx-auto aspect-[210/297] w-full max-w-[210mm]" />}
      {rooms.isError && (
        <Card>
          <ErrorState title="The rooms did not load" error={rooms.error} onRetry={rooms.refetch} />
        </Card>
      )}
      {rooms.data && pages.length === 0 && (
        <Card>
          <EmptyState icon="print" title={only ? 'This room does not exist' : 'No active rooms'}>
            {only ? 'Go back and pick a room from the list.' : 'Activate a room before printing.'}
          </EmptyState>
        </Card>
      )}
      {pages.map((page, i) => (
        <Sheet key={page[0]!.id} rooms={page} footer={`Page ${i + 1} of ${pages.length}`} />
      ))}
    </main>
  )
}

/**
 * One A4 page. Its colours are fixed: paper has no dark theme. Its contents are sized by the page's width
 * (`cqw`), so the preview on a small screen is the printed sheet to scale.
 */
function Sheet({ rooms, footer }: { rooms: Room[]; footer: string }) {
  return (
    <section className="@container mx-auto flex aspect-[210/297] w-full max-w-[210mm] break-after-page flex-col bg-white p-[5%] text-paper-ink shadow-overlay last:break-after-auto print:h-[297mm] print:w-[210mm] print:px-[11mm] print:pt-[12mm] print:pb-[10mm] print:shadow-none">
      <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-3">
        {rooms.map((room) => (
          <div
            key={room.id}
            className="flex min-w-0 flex-col items-center justify-center gap-[1cqw] border border-dashed border-paper-line p-[1cqw] text-center"
          >
            <div className="flex max-w-full items-center gap-[1.4cqw]">
              <span className="num flex min-h-[6cqw] min-w-[6cqw] shrink-0 flex-col items-center justify-center rounded-[0.7cqw_2.2cqw_0.7cqw_0.7cqw] border border-current text-[3cqw] leading-none font-bold text-brand">
                <span className="font-sans text-[1.05cqw] leading-[1.2] font-semibold uppercase">Floor</span>
                {room.floor}
              </span>
              <h2
                className={`num min-w-0 leading-[1.15] font-bold tracking-[-0.1cqw] wrap-anywhere ${room.name.length > LONG_NAME ? 'text-[2.2cqw]' : 'text-[3.4cqw]'}`}
              >
                {room.name}
              </h2>
            </div>
            <QrCode token={room.qrToken} roomName={room.name} size={212} className="h-auto w-[29cqw]" />
            <p className="text-[1.7cqw]">Scan this code when you enter the room.</p>
          </div>
        ))}
      </div>
      <footer className="mt-[1.5cqw] flex justify-between text-[1.7cqw]">
        <span>Cleaning Plan, printed {formatDayFull(localDay())}</span>
        <span>{footer}</span>
      </footer>
    </section>
  )
}
