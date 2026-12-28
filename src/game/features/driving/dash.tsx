import { cn } from 'cn'
import { card } from '../../ui/hud'
import { DIAL, angleAt, gearSign, kmhOf, nextGear } from './dial'

const shown: {
  needle: SVGGElement | null
  gear: SVGTextElement | null
  lamp: SVGGElement | null
} = { needle: null, gear: null, lamp: null }
let gear = 0

/** Every frame, past React, so that a drive does not redraw the page. */
export function showDash({ speed }: { speed: number }, brakes: boolean) {
  gear = nextGear(speed, gear)
  const { needle, gear: sign, lamp } = shown
  needle?.setAttribute(
    'transform',
    `rotate(${angleAt(kmhOf(speed)).toFixed(1)})`,
  )
  const says = gearSign(speed, gear)
  if (sign && sign.textContent !== says) sign.textContent = says
  if (lamp) lamp.style.opacity = brakes ? '1' : '0.2'
}

const MARKS = Array.from(
  { length: DIAL.most / DIAL.step + 1 },
  (_, index) => index * DIAL.step,
)

function placeAt(kmh: number, radius: number) {
  const angle = (angleAt(kmh) * Math.PI) / 180
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius }
}

export function Dash() {
  return (
    <section
      data-over-map
      aria-label="Dashboard"
      className={cn(
        card,
        'pointer-events-none absolute right-72 bottom-5 z-20 size-40 rounded-full select-none touch:top-30 touch:right-auto touch:bottom-auto touch:left-3 touch:size-26',
      )}
    >
      <svg viewBox="-50 -50 100 100" className="size-full tabular-nums">
        <title>Speedometer</title>
        {MARKS.map((kmh) => {
          const isNamed = kmh % (DIAL.step * 2) === 0
          const from = placeAt(kmh, 45)
          const to = placeAt(kmh, isNamed ? 38 : 41)
          const name = placeAt(kmh, 31)
          return (
            <g key={kmh}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className="stroke-foreground"
                strokeWidth={isNamed ? 2.5 : 1.5}
                strokeLinecap="round"
              />
              {isNamed && (
                <text
                  {...name}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-foreground text-[0.625rem] font-extrabold"
                >
                  {kmh}
                </text>
              )}
            </g>
          )
        })}
        <text
          y={-12}
          textAnchor="middle"
          className="fill-muted-foreground text-[0.4375rem] font-bold"
        >
          km/h
        </text>
        <text
          ref={(sign) => void (shown.gear = sign)}
          x={-11}
          y={31}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-foreground text-[0.9375rem] font-black"
        >
          N
        </text>
        <g
          ref={(lamp) => void (shown.lamp = lamp)}
          transform="translate(10 30.5)"
          className="fill-none stroke-destructive"
          strokeWidth={1.8}
          strokeLinecap="round"
          opacity={0.2}
        >
          <title>Brake</title>
          <circle r={5} />
          <path d="M-6.5 -5.5a8.5 8.5 0 0 0 0 11M6.5 -5.5a8.5 8.5 0 0 1 0 11M0 -2.4V0.6M0 2.6V2.7" />
        </g>
        <g ref={(needle) => void (shown.needle = needle)}>
          <path d="M-2 6L-1 -25H1L2 6Z" className="fill-destructive" />
          <circle r={5} className="fill-foreground" />
        </g>
      </svg>
    </section>
  )
}
