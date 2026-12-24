import type { ScanPage } from '@shared/api/types'
import { Button } from './Button'
import { CardFooter } from './Card'
import { Icon } from './Icon'

interface PaginationProps {
  result: Omit<ScanPage, 'items'>
  noun: string
  onPage(page: number): void
}

export function Pagination({ result: { page, pageSize, total, totalPages }, noun, onPage }: PaginationProps) {
  return (
    <CardFooter>
      <span>
        {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} {noun}
      </span>
      <nav aria-label="Pages" className="flex items-center gap-2">
        <Button size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <Icon name="chevronLeft" />
        </Button>
        <span className="px-1">
          Page {page} of {totalPages}
        </span>
        <Button size="icon" aria-label="Next page" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          <Icon name="chevronRight" />
        </Button>
      </nav>
    </CardFooter>
  )
}
