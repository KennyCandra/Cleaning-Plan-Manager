import type { ReactNode } from 'react'

export interface Column {
  /** Left out for a column of actions, which only screen readers hear named. */
  heading?: ReactNode
  className?: string
}

interface TableProps {
  caption: string
  columns: readonly Column[]
  /** One or more `<tbody>`. */
  children: ReactNode
}

/** Horizontally scrollable table with the shared `.data-table` look (see index.css). */
export function Table({ caption, columns, children }: TableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ heading, className }, i) => (
              <th key={i} scope="col" className={className}>
                {heading ?? <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  )
}

/** The heading row of one floor's `<tbody>`. */
export const FloorRow = ({ floor, note, columns }: { floor: number; note: string; columns: number }) => (
  <tr>
    <th scope="rowgroup" colSpan={columns} className="bg-subtle py-[9px]!">
      <span className="caps mr-3">Floor {floor}</span>
      <span className="text-xs font-normal text-fg-muted">{note}</span>
    </th>
  </tr>
)
