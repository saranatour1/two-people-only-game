import { cn } from 'cn'

/** One line of a sum, on the form and in the letter. */
export const Row = ({
  name,
  sum,
  isStruck,
  isSmall,
}: {
  name: string
  sum: string
  /** Somebody at the Finanzamt had a ruler. */
  isStruck?: boolean
  isSmall?: boolean
}) => (
  <div
    className={cn(
      'flex items-baseline justify-between gap-4',
      isSmall && 'pl-4',
    )}
  >
    <dt className={cn('min-w-0', isStruck && 'line-through decoration-2')}>
      {name}
    </dt>
    <dd
      className={cn(
        'shrink-0 font-semibold tabular-nums',
        isStruck && 'text-destructive',
      )}
    >
      {sum}
    </dd>
  </div>
)
