import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import { DIAL, GLASS_STEAMS_UP_BELOW } from '../../../../convex/lib/air'
import { Sheet } from '../../ui/sheet'

const degrees = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'celsius',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/** From lower left over the top to lower right, in degrees round the knob. */
const DIAL_START_DEGREES = -125
const STEP = 50
const angleOf = (dial: number) => DIAL_START_DEGREES + dial * STEP
const NAMES = ['Off', ...DIAL.slice(1).map(({ name }) => name)]

const airIs = (fresh: number) =>
  fresh < GLASS_STEAMS_UP_BELOW
    ? 'Stuffy air'
    : fresh < 0.7
      ? 'Air is fine'
      : 'Fresh air'

/** The knob on the radiator, from close by. */
export function Thermostat({
  dial,
  air,
  onTurn,
  onClose,
}: {
  dial: number
  air: { degrees: number; fresh: number }
  onTurn: (dial: number) => void
  onClose: () => void
}) {
  const now = useRef<HTMLInputElement>(null)
  // The arrow keys turn it straight away.
  useEffect(() => now.current?.focus(), [])
  return (
    <Sheet
      title="Heating"
      className="w-[min(340px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <fieldset className="relative mx-auto my-2 size-64">
        <legend className="sr-only">Thermostat</legend>
        <div
          aria-hidden
          className="absolute inset-12 rounded-full bg-white shadow-[0_10px_24px_rgb(20_41_44/0.28),inset_0_-6px_14px_rgb(20_41_44/0.12)] transition-transform duration-300 motion-reduce:transition-none"
          style={{ transform: `rotate(${angleOf(dial)}deg)` }}
        >
          <span
            className={cn(
              'absolute top-2 left-1/2 h-7 w-1.5 -translate-x-1/2 rounded-full transition-colors',
              dial > 0 ? 'bg-destructive' : 'bg-primary',
            )}
          />
        </div>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <p className="text-2xl font-semibold tabular-nums">
            {degrees.format(air.degrees)}
          </p>
          <p className="text-xs text-muted-foreground">{airIs(air.fresh)}</p>
        </div>
        {DIAL.map(({ name }, index) => {
          const angle = (angleOf(index) * Math.PI) / 180
          return (
            <label
              key={name}
              className="absolute grid size-11 -translate-1/2 cursor-pointer place-items-center rounded-full text-lg font-semibold text-muted-foreground hover:bg-muted has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
              style={{
                left: `${50 + Math.sin(angle) * 42}%`,
                top: `${50 - Math.cos(angle) * 42}%`,
              }}
            >
              <input
                ref={index === dial ? now : undefined}
                type="radio"
                name="thermostat"
                aria-label={NAMES[index]}
                className="sr-only"
                checked={index === dial}
                onChange={() => onTurn(index)}
              />
              {name}
            </label>
          )
        })}
      </fieldset>
    </Sheet>
  )
}
