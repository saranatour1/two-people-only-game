import { cn } from 'cn'

const STEPS = [
  { x: 11, y: 15 },
  { x: 32, y: 9 },
  { x: 53, y: 15 },
]

export const Paw = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y}) rotate(80)`}>
    <path d="M0-1.500c3 0 5.5 3 5.5 5.3 0 3-3 2.6-5.5 2.600s-5.5.4-5.5-2.600C-5.5 1.5-3-1.5 0-1.500z" />
    <ellipse cx="-5.8" cy="-2.6" rx="1.8" ry="2.4" />
    <ellipse cx="-2.2" cy="-5.6" rx="1.9" ry="2.6" />
    <ellipse cx="2.2" cy="-5.6" rx="1.9" ry="2.6" />
    <ellipse cx="5.8" cy="-2.6" rx="1.8" ry="2.4" />
  </g>
)

/** Paw prints walking by, for a short wait. In the color of the text. */
export const Paws = ({ className = 'h-5' }: { className?: string }) => (
  <svg
    viewBox="0 0 64 24"
    className={cn('paws shrink-0', className)}
    fill="currentColor"
    aria-hidden="true"
  >
    {STEPS.map(({ x, y }) => (
      <g key={x}>
        <Paw x={x} y={y} />
      </g>
    ))}
  </svg>
)

/** In place of something small, once the wait is long enough to notice. */
export const Fetching = ({ className }: { className?: string }) => (
  <div
    role="status"
    aria-label="Loading"
    className={cn('soon grid place-items-center', className)}
  >
    <Paws className="h-8" />
  </div>
)

/** In place of a sheet that is on its way. */
export const FetchingSheet = () => (
  <div className="pointer-events-none fixed inset-0 z-30 grid place-items-center">
    <Fetching className="h-16 rounded-2xl bg-card px-6 text-card-foreground shadow-lg" />
  </div>
)
