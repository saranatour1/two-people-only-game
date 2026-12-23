import { asset } from '~/assets'
import type { ReactNode } from 'react'

/** The same brown pencil that the people are drawn with. */
const INK = '#3a2c28'
const LINE = 5

/** Fingers and arms are thick lines with round ends: from, to and how thick. */
type Line = readonly [x: number, y: number, x2: number, y2: number, w: number]

/** Every hand points right and starts at the same wrist. */
const ARM: Line = [-30, 60, 34, 60, 30]
const SLEEVE: Line = [-34, 60, 16, 60, 42]
export type HandShape = 'rock' | 'paper' | 'scissors'
const HANDS: Record<
  HandShape,
  { palm: number; under: ReadonlyArray<Line>; over: ReadonlyArray<Line> }
> = {
  rock: {
    palm: 28,
    under: [
      [82, 45, 88, 45, 17],
      [84, 58, 91, 58, 17],
      [83, 71, 89, 71, 17],
    ],
    over: [[58, 45, 76, 52, 17]],
  },
  paper: {
    palm: 27,
    under: [
      [72, 44, 108, 32, 16],
      [76, 54, 117, 49, 16],
      [76, 65, 116, 67, 16],
      [72, 76, 107, 84, 15],
      [54, 44, 70, 18, 16],
    ],
    over: [],
  },
  scissors: {
    palm: 27,
    under: [
      [74, 50, 114, 30, 17],
      [76, 62, 117, 72, 17],
    ],
    over: [
      [76, 80, 80, 80, 15],
      [60, 78, 76, 70, 16],
    ],
  },
}

const Lines = ({
  of,
  color,
  more = 0,
}: {
  of: ReadonlyArray<Line>
  color: string
  more?: number
}) =>
  of.map(([x1, y1, x2, y2, w], index) => (
    <line
      key={index}
      {...{ x1, y1, x2, y2 }}
      stroke={color}
      strokeWidth={w + more}
      strokeLinecap="round"
    />
  ))

/** First everything in ink and a little thicker, then in color on top of it. */
const Outlined = ({
  of,
  color,
}: {
  of: ReadonlyArray<Line>
  color: string
}) => (
  <>
    <Lines of={of} color={INK} more={LINE * 2} />
    <Lines of={of} color={color} />
  </>
)

export type HandColors = { skin: string; sleeve: string }

export function Hand({
  shape,
  skin,
  sleeve,
  inPalm,
  upright = false,
  className,
}: HandColors & {
  shape: HandShape
  /** Something that lies in it. */
  inPalm?: ReactNode
  /** The fingers point up, and not to the right. */
  upright?: boolean
  className?: string
}) {
  const { palm, under, over } = HANDS[shape]
  return (
    <svg
      viewBox={upright ? '0 -136 120 144' : '-8 0 144 120'}
      className={className}
      aria-hidden="true"
    >
      <g transform={upright ? 'rotate(-90)' : undefined}>
        <circle cx="60" cy="60" r={palm + LINE} fill={INK} />
        <Lines of={[ARM, ...under]} color={INK} more={LINE * 2} />
        <Lines of={[ARM]} color={skin} />
        <circle cx="60" cy="60" r={palm} fill={skin} />
        {/* Beside each other, fingers keep the line between them. */}
        {under.map((finger, index) => (
          <g key={index}>
            {shape === 'rock' && <Outlined of={[finger]} color={skin} />}
            <Lines of={[finger]} color={skin} />
          </g>
        ))}
        {shape === 'rock' && (
          <circle cx="60" cy="60" r={palm - 1} fill={skin} />
        )}
        <Outlined of={over} color={skin} />
        <Outlined of={[SLEEVE]} color={sleeve} />
        {inPalm}
      </g>
    </svg>
  )
}

/** A biscuit in the shape of a fish, or of a bone. */
export const Treat = ({ species }: { species: string }) => (
  <g
    transform="translate(62 60) rotate(90)"
    fill="#d99a4e"
    stroke={INK}
    strokeWidth="4"
    strokeLinejoin="round"
  >
    {species === 'cat' ? (
      <>
        <path d="M-20 0C-12-14 6-14 12-2L22-11V11L12 2C6 14-12 14-20 0z" />
        <circle cx="-9" cy="-2" r="1" />
      </>
    ) : (
      <path d="M-11-5a7 7 0 1 0-8 5 7 7 0 1 0 8 5H11a7 7 0 1 0 8-5 7 7 0 1 0-8-5z" />
    )}
  </g>
)

const PIPS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[50, 50]],
  2: [
    [30, 30],
    [70, 70],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [30, 30],
    [70, 30],
    [30, 70],
    [70, 70],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [30, 26],
    [70, 26],
    [30, 50],
    [70, 50],
    [30, 74],
    [70, 74],
  ],
}

export const Die = ({
  value,
  color,
  className,
}: {
  value: number
  color: string
  className?: string
}) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <rect
      x="6"
      y="6"
      width="88"
      height="88"
      rx="20"
      fill={color}
      stroke={INK}
      strokeWidth={LINE}
    />
    {PIPS[value].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="8.5" fill={INK} />
    ))}
  </svg>
)

/** Heads is the face of your own pet, and tails is what you think it is. */
export const Coin = ({
  side,
  look,
  species,
  className,
}: {
  side: 'heads' | 'tails'
  look: string
  species: string
  className?: string
}) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <circle
      cx="50"
      cy="50"
      r="46"
      fill="#f0c35a"
      stroke={INK}
      strokeWidth={LINE}
    />
    <circle
      cx="50"
      cy="50"
      r="37"
      fill="none"
      stroke="#c99432"
      strokeWidth="3"
    />
    {side === 'heads' ? (
      <image
        href={asset(`/looks/${look}.webp`)}
        x="13"
        y="11"
        width="72"
        height="72"
        style={{ clipPath: 'circle(35px at 37px 39px)' }}
      />
    ) : (
      <>
        {[LINE * 2, 0].map((more) => (
          <path
            key={more}
            d={
              species === 'cat'
                ? 'M34 72C62 78 74 62 60 50C48 40 52 26 66 28'
                : 'M32 72C48 70 60 58 66 30'
            }
            fill="none"
            stroke={more ? INK : '#c98a3a'}
            strokeWidth={13 + more}
            strokeLinecap="round"
          />
        ))}
      </>
    )}
  </svg>
)
