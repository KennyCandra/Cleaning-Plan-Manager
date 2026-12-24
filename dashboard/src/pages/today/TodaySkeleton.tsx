import { Card } from '../../components/Card'
import { Skeleton } from '../../components/Skeleton'
import { TODAY_GRID } from './board'
import { KPI_GRID, KPI_TILE } from './KpiRow'
import { ScanFeedSkeleton } from './ScanFeed'

/** The page's shape while today's figures load. */
export function TodaySkeleton() {
  return (
    <>
      <div className={KPI_GRID}>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={KPI_TILE}>
            <Skeleton className="h-4 w-20 max-w-full" />
            <Skeleton className="h-11 w-16" />
            <Skeleton className="h-3 w-24 max-w-full" />
          </div>
        ))}
      </div>
      <div className={TODAY_GRID}>
        <Card title={<Skeleton className="h-5 w-32" />}>
          <div className="divide-y divide-line border-t border-line">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="flex h-21 items-center gap-3 px-5">
                <Skeleton className="h-[46px] w-[43px]" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3.5 w-30" />
                  <Skeleton className="h-3 w-22" />
                </div>
                <Skeleton className="h-[26px] w-20" />
              </div>
            ))}
          </div>
        </Card>
        <Card title={<Skeleton className="h-5 w-28" />}>
          <ScanFeedSkeleton />
        </Card>
      </div>
    </>
  )
}
