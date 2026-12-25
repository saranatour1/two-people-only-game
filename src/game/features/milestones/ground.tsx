import type { ReactNode } from 'react'
import type { Group, Layout } from './map'
import { pathThrough } from './map'

const INK = '#2a1e20'
const WAVE = 60

const TREE = (
  <>
    <path d="M0 0v-16" strokeWidth="6" />
    <path
      d="M0-54c13 0 17 10 14 17 9 6 6 22-6 22H-9c-12 0-14-15-5-21-4-9 2-18 14-18z"
      fill="#5fae5b"
    />
  </>
)
const BUSH = (
  <path
    d="M-22 0c-8-16 8-22 12-16 2-14 20-14 22 0 8-6 18 4 12 16z"
    fill="#e8a63a"
  />
)
const HOUSE = (
  <>
    <path d="M-18 0v-26h36V0z" fill="#fff8e8" />
    <path d="M-24-25L0-48l24 23z" fill="#d9412f" />
    <path d="M-5 0v-14H5V0z" fill="#1b9a94" />
  </>
)
const CLOUD = (
  <path
    d="M-24 0c-14 0-12-18 0-17 2-18 26-18 30-4 16-4 22 21 6 21z"
    fill="#a88bd2"
  />
)
const HEART = (
  <path
    d="M0 0c-14-10-20-18-20-26 0-14 16-16 20-5 4-11 20-9 20 5 0 8-6 16-20 26z"
    fill="#e5607f"
  />
)
const PAPERS = (
  <>
    <path d="M-20-2l4-38 28 3-4 38z" fill="#fff8e8" />
    <path d="M-10 0v-38h28V0z" fill="#fff8e8" />
    <path d="M-3-28h14M-3-19h14M-3-10h8" strokeWidth="2.5" />
  </>
)

const GROUND: Record<Group, { color: string; landmark: ReactNode }> = {
  Home: { color: '#cbe3a4', landmark: TREE },
  Pet: { color: '#f8dc93', landmark: BUSH },
  Town: { color: '#bfe0e6', landmark: HOUSE },
  Trouble: { color: '#dacbee', landmark: CLOUD },
  Family: { color: '#f9cdd5', landmark: HEART },
  Paperwork: { color: '#e2d2ac', landmark: PAPERS },
}

function edge(top: number, width: number) {
  const waves = Math.ceil(width / WAVE / 2)
  return `M0 ${top}${`q${WAVE / 2}-14 ${WAVE} 0t${WAVE} 0`.repeat(waves)}`
}

export function Ground({ layout, width }: { layout: Layout; width: number }) {
  const { regions, stops, height } = layout
  const path = pathThrough(stops, width)
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full overflow-hidden"
      fill="none"
      stroke={INK}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {regions.map(({ group, top }, index) => (
        <g key={group}>
          <path
            d={`${edge(top || -WAVE, width)}V${height}H0z`}
            fill={GROUND[group].color}
            stroke="none"
          />
          {index > 0 && <path d={edge(top, width)} />}
        </g>
      ))}
      <path d={path} strokeWidth="24" />
      <path d={path} stroke="#fff8e8" strokeWidth="18" />
      <path d={path} stroke="#dcc79b" strokeWidth="3" strokeDasharray="8 11" />
      {regions.map(({ group, top }) => {
        const enters = stops.find(({ y }) => y > top)!
        const isRoadOnRight = top > 0 && enters.x > width / 2
        const across = isRoadOnRight ? [198, 160] : [width - 36, width - 86]
        return across.map((x, index) => (
          <g
            key={`${group}-${x}`}
            transform={`translate(${x} ${top + 72 - index * 10}) scale(${1 - index * 0.25})`}
          >
            {GROUND[group].landmark}
          </g>
        ))
      })}
    </svg>
  )
}
