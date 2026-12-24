import type { ReactNode } from 'react'
import type { HairstyleId, Look, PersonId } from '../../../convex/lib/look'
import { paletteOf } from '../world/blob/draw'

const mirrored = (half: ReactNode) => (
  <>
    {half}
    <g transform="matrix(-1 0 0 1 100 0)">{half}</g>
  </>
)
const LEAF = 'M50 20C44 8 34 9 28 14c4 9 13 12 22 6z'
const PETALS = [0, 60, 120, 180, 240, 300]

/** What each of them has on its head. It wears the color of their hair. */
const TOPS: Partial<Record<PersonId, (accent: string) => ReactNode>> = {
  sprout: () => (
    <>
      <path d="M50 34V20" fill="none" />
      {mirrored(<path d={LEAF} />)}
    </>
  ),
  drop: () => <path d="M30 40C44 30 46 18 52 8c2 14 8 24 20 32z" />,
  flop: () =>
    mirrored(
      <path d="M38 34C34 12 14 8 12 26c-1 12 7 20 12 16 3-4 6-6 14-8z" />,
    ),
  honey: () => mirrored(<circle cx="30" cy="34" r="10" />),
  imp: () => mirrored(<path d="M32 40c-8-6-9-14-7-22 7 3 14 8 17 16z" />),
  moth: () =>
    mirrored(
      <>
        <path d="M42 34C40 22 34 14 27 13" fill="none" />
        <circle cx="26" cy="13" r="4.5" />
      </>,
    ),
  toadstool: () => (
    <>
      <path d="M10 46C10 20 28 8 50 8s40 12 40 38c-22 7-58 7-80 0z" />
      <g fill="#fff" stroke="none">
        <circle cx="34" cy="26" r="6" />
        <circle cx="56" cy="18" r="4.5" />
        <circle cx="70" cy="34" r="6" />
      </g>
    </>
  ),
  cloud: () => (
    <path d="M26 44a10 10 0 0 1-1-19 12 12 0 0 1 18-11 13 13 0 0 1 21 3 11 11 0 0 1 13 14 9 9 0 0 1-4 13c-14-8-33-8-47 0z" />
  ),
  daisy: (accent) => (
    <>
      <path d="M50 34V20" fill="none" />
      {PETALS.map((turn) => (
        <ellipse
          key={turn}
          cx="50"
          cy="8"
          rx="5"
          ry="6.5"
          transform={`rotate(${turn} 50 17)`}
        />
      ))}
      <circle cx="50" cy="17" r="5" fill={accent} />
    </>
  ),
  dino: () => (
    <path d="M30 40l2-17 11 8 6-19 9 17 11-8 1 19c-12-8-28-8-40 0z" />
  ),
  swirl: () => (
    <path d="M36 36c-4-16 4-28 17-27 12 1 14 16 4 17-6 1-8-6-3-8-2 8 4 12 12 18-8-5-22-5-30 0z" />
  ),
  tuft: () => (
    <path d="M36 38C28 24 38 22 36 12c8 2 11 7 12 11 1-6 5-11 12-13-3 8 6 14 2 28-8-4-18-4-26 0z" />
  ),
  pear: (accent) => (
    <>
      <path d="M50 34c0-8 1-12 4-18" fill="none" />
      <path d="M52 24c4-12 14-14 22-10-3 9-12 14-22 10z" fill={accent} />
    </>
  ),
  star: () => (
    <>
      <path d="M50 34V24" fill="none" />
      <path d="M50 3l4 8 9 1-6.5 6 1.5 9-8-4.5-8 4.5 1.5-9L37 12l9-1z" />
    </>
  ),
  bow: () => (
    <>
      {mirrored(<path d="M50 30L30 18v24z" />)}
      <circle cx="50" cy="30" r="5.5" />
    </>
  ),
  beanie: (accent) => (
    <>
      <path d="M12 46C12 24 28 14 50 14s38 10 38 32z" />
      <path d="M9 38h82v11H9z" fill={accent} />
      <circle cx="50" cy="11" r="7" fill={accent} />
    </>
  ),
}

const HAIR: Record<HairstyleId, ReactNode> = {
  bob: (
    <path d="M8 90V52C8 30 22 22 50 22s42 8 42 30v38H80V54q-5 5-10 0-5 5-10 0-5 5-10 0-5 5-10 0-5 5-10 0-5 5-10 0v36z" />
  ),
  curtain: (
    <path d="M8 104V52C8 30 22 22 50 22s42 8 42 30v52H80V66C76 48 62 40 50 30 38 40 24 48 20 66v38z" />
  ),
  messy: (
    <path d="M12 62C6 40 14 28 24 26l-2-12 14 8 6-14 10 12 12-10 2 14 14-4-4 12c12 4 14 18 12 30l-8-10-8 6-9-9-9 7-10-8-10 9-9-7-9 12z" />
  ),
  pony: (
    <>
      <path d="M84 60c14 2 16 20 8 32-10-4-14-16-12-26z" />
      <path d="M12 66C10 36 24 22 50 22s40 14 38 44l-8-4C78 48 60 42 44 34 36 46 24 52 20 62z" />
    </>
  ),
  buns: (
    <>
      {mirrored(<circle cx="24" cy="20" r="11" />)}
      <path d="M12 58C12 34 26 24 50 24s38 10 38 34h-8c-6-4-12-10-15-13-5 5-10 5-15 0-5 5-10 5-15 0-3 3-9 9-15 13z" />
    </>
  ),
  curls: (
    <path d="M14 68a9 9 0 0 1-5-17 10 10 0 0 1 5-17 11 11 0 0 1 14-13 13 13 0 0 1 22-5 13 13 0 0 1 22 5 11 11 0 0 1 14 13 10 10 0 0 1 5 17 9 9 0 0 1-5 17l-7-16a8 8 0 0 1-13-3 9 9 0 0 1-16 1 9 9 0 0 1-16-1 8 8 0 0 1-13 3z" />
  ),
  buzz: (
    <path d="M14 56C13 38 22 31 50 31s37 7 36 25l-7-4c-4-7-11-10-29-10s-25 3-29 10z" />
  ),
}

/** A small portrait of a player, in the colors they have picked. */
export function Face({ look, className }: { look: Look; className?: string }) {
  const { skin, hair, locks, accent, eyes } = paletteOf(look)
  const { glasses, hairstyle } = look
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g
        className="stroke-foreground"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M14 76V52c0-15 9-21 36-21s36 6 36 21v24c0 15-9 21-36 21s-36-6-36-21z"
          style={{ fill: skin }}
        />
        {hairstyle && <g style={{ fill: locks }}>{HAIR[hairstyle]}</g>}
        <g style={{ fill: hair }}>{TOPS[look.person]?.(accent)}</g>
        <path d="M43 77c5 2 10 2 15-1" fill="none" />
      </g>
      {[32, 68].map((x) => (
        <circle key={x} cx={x} cy="66" r="5" style={{ fill: eyes }} />
      ))}
      {glasses && (
        <g
          className="stroke-foreground"
          strokeWidth="3.5"
          fill={glasses === 'sun' ? '#17121a' : 'none'}
        >
          {[32, 68].map((x) =>
            glasses === 'round' ? (
              <circle key={x} cx={x} cy="66" r="11" />
            ) : (
              <rect key={x} x={x - 11} y="57" width="22" height="18" rx="4" />
            ),
          )}
          <path d="M43 65h14" />
        </g>
      )}
    </svg>
  )
}
