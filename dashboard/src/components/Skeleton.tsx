/** A pulsing block standing in for content that is still loading. Size it with `className`. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`block rounded-[5px] bg-subtle motion-safe:animate-pulse ${className}`} />
}

/** Placeholder rows for a table whose data is still loading: one block per column, sized by its class. */
export function TableSkeleton({ columns, rows = 10 }: { columns: readonly string[]; rows?: number }) {
  return (
    <tbody>
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row}>
          {columns.map((className, column) => (
            <td key={column} className={column > 1 ? 'max-md:hidden' : ''}>
              <Skeleton className={className} />
              {row === 0 && column === 0 && <span className="sr-only">Loading</span>}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  )
}
