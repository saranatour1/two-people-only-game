import { cn } from 'cn'
import type { Brow } from '../../../../convex/lib/tax'

/** What her eyebrow is saying. */
export const BROW_SAYS: Record<Brow, string> = {
  0: 'She has nothing to ask. It bothers her.',
  1: 'One of her eyebrows has moved.',
  2: 'She has stopped chewing.',
  3: 'She is putting on her coat.',
}
const RAISED: Record<Brow, number> = { 0: 0, 1: 4, 2: 9, 3: 15 }

/** Frau Quast, tax inspector. Only the eyebrow ever moves. */
export function QuastFace({
  brow,
  className,
}: {
  brow: Brow
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Frau Quast. ${BROW_SAYS[brow]}`}
      className={cn('rounded-xl bg-[#d3dfdc]', className)}
    >
      <path d="M22 100Q24 84 50 84T78 100Z" fill="#3b4c74" />
      <path d="M42 85 50 96 58 85Z" fill="#f3efe6" />
      <path
        d="M50 24Q79 25 80 58 80 90 50 90T20 58Q21 25 50 24Z"
        fill="#b79ade"
      />
      <path
        d="M48 26Q39 9 53 7 66 7 63 17 60 23 54 18"
        fill="none"
        stroke="#b3b0ad"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g fill="#ffffff" stroke="#3a3436" strokeWidth="2.6">
        <rect x="26" y="50" width="20" height="15" rx="3" />
        <rect x="54" y="50" width="20" height="15" rx="3" />
        <path d="M46 56h8" />
      </g>
      <circle cx="37" cy="58" r="3.6" fill="#2b2320" />
      <circle cx="65" cy="58" r="3.6" fill="#2b2320" />
      <g stroke="#6e5c8a" strokeWidth="3.4" strokeLinecap="round">
        <path d="M28 45h15" />
        <path
          d="M57 45h15"
          className="transition-transform duration-500 motion-reduce:transition-none"
          style={{
            transformBox: 'fill-box',
            transformOrigin: 'left center',
            transform: `translateY(${-RAISED[brow]}px) rotate(${-RAISED[brow]}deg)`,
          }}
        />
      </g>
      <path
        d={brow > 1 ? 'M43 78q7 -3 14 0' : 'M43 77h14'}
        fill="none"
        stroke="#6e5c8a"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}
