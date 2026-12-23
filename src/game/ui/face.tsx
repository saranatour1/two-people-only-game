import type { ReactNode } from 'react'
import type { Look, PersonId } from '../../../convex/lib/look'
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
const TOPS: Record<PersonId, (accent: string) => ReactNode> = {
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
      <path d="M20 46C20 24 34 14 50 14s30 10 30 32z" />
      <path d="M17 40h66v11H17z" fill={accent} />
      <circle cx="50" cy="12" r="6.5" fill={accent} />
    </>
  ),
}

/** A small portrait of a player, in the colors they have picked. */
export function Face({ look, className }: { look: Look; className?: string }) {
  const { skin, hair, accent, eyes } = paletteOf(look)
  const { glasses } = look
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g
        className="stroke-foreground"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M18 104V64c0-22 13-33 32-33s32 11 32 33v40z"
          style={{ fill: skin }}
        />
        <g style={{ fill: hair }}>{TOPS[look.person](accent)}</g>
        <path d="M44 75c3 4 9 4 12 0" fill="none" />
      </g>
      <g fill="#f0617a" opacity="0.55">
        <ellipse cx="28" cy="74" rx="6" ry="4" />
        <ellipse cx="72" cy="74" rx="6" ry="4" />
      </g>
      {[36, 64].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="64" rx="5.5" ry="7" style={{ fill: eyes }} />
          <circle cx={x + 1.8} cy="61" r="2" fill="#fff" />
        </g>
      ))}
      {glasses && (
        <g
          className="stroke-foreground"
          strokeWidth="3.5"
          fill={glasses === 'sun' ? '#2a1e20' : 'none'}
        >
          {[36, 64].map((x) =>
            glasses === 'round' ? (
              <circle key={x} cx={x} cy="64" r="11" />
            ) : (
              <rect key={x} x={x - 11} y="55" width="22" height="18" rx="4" />
            ),
          )}
          <path d="M47 63h6" />
        </g>
      )}
    </svg>
  )
}
