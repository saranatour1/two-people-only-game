import { cn } from 'cn'
import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../../../convex/_generated/api'
import { FINDS } from '../../../../convex/lib/sleep'
import type { FindKind } from '../../../../convex/lib/sleep'
import { Bar } from '../../ui/bar'
import { Sheet } from '../../ui/sheet'
import { Button } from '~/components/ui/button'
import { formatSignedMoney } from '~/lib/format'

type Lines = FunctionReturnType<typeof api.sleep.meanwhile>

/** A dialog focuses this when it opens, and not its close button. */
const first = (button: HTMLElement | null) =>
  button?.setAttribute('autofocus', '')

const width = 'w-[min(380px,calc(100vw-2rem))]'

function Energy({ level }: { level: number }) {
  return (
    <div
      role="meter"
      aria-label="Energy"
      aria-valuenow={Math.round(level)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="grid grid-cols-[auto_1fr] items-center gap-3 text-sm font-semibold"
    >
      Energy
      <Bar share={level / 100} />
    </div>
  )
}

const Meanwhile = ({ lines }: { lines: Lines }) =>
  lines.length > 0 && (
    <ul aria-label="Meanwhile" className="grid gap-1.5 text-sm">
      {lines.map(({ _id, text, money }) => (
        <li key={_id} className="flex justify-between gap-3">
          <span className="min-w-0 break-words">{text}</span>
          {money ? (
            <span className="font-semibold tabular-nums">
              {formatSignedMoney(money)}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )

/** At the edge, with the flat in full view. */
const WATCHING = 'mb-4 ml-4 backdrop:bg-foreground/15'

/** Stays until you wake up: there is nothing else to do in your sleep. */
export function Asleep({
  energy,
  pile,
  lines,
  isWalking,
  onWake,
}: {
  energy: number
  pile: ReadonlyArray<FindKind>
  lines: Lines
  /** On your way through the flat, which you can watch. */
  isWalking: boolean
  onWake: () => void
}) {
  return (
    <Sheet
      title={isWalking ? 'Sleepwalking' : 'Asleep'}
      className={cn(width, isWalking ? WATCHING : 'mb-8')}
    >
      <div className="grid gap-4">
        <Energy level={energy} />
        <Meanwhile lines={lines} />
        {pile.length > 0 && (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm font-medium">
            {pile.length === 1
              ? 'Something is waiting by your bed.'
              : `${pile.length} things are waiting by your bed.`}
          </p>
        )}
        <Button className="h-12 text-base" onClick={onWake}>
          Wake up
        </Button>
      </div>
    </Sheet>
  )
}

export function Morning({
  energy,
  pile,
  lines,
  onOpen,
  onClose,
}: {
  energy: number
  pile: ReadonlyArray<FindKind>
  lines: Lines
  onOpen: () => void
  onClose: () => void
}) {
  return (
    <Sheet title="Good morning" className={width} onClose={onClose}>
      <div className="grid gap-4">
        <Energy level={energy} />
        <Meanwhile lines={lines} />
        {pile.length > 0 ? (
          <>
            <ul
              aria-label="By your bed"
              className="grid gap-1 rounded-xl bg-muted px-4 py-3 text-sm"
            >
              {pile.map((kind, index) => (
                <li key={index} className="flex justify-between gap-3">
                  <span className="font-medium">{FINDS[kind].name}</span>
                  <span>{FINDS[kind].effect}</span>
                </li>
              ))}
            </ul>
            <Button ref={first} className="h-12 text-base" onClick={onOpen}>
              Take it all
            </Button>
          </>
        ) : (
          <Button ref={first} className="h-12 text-base" onClick={onClose}>
            Get up
          </Button>
        )}
      </div>
    </Sheet>
  )
}

export function Tired({
  energy,
  onSleep,
  onClose,
}: {
  energy: number
  /** Only at home. */
  onSleep?: () => void
  onClose: () => void
}) {
  return (
    <Sheet title="Tired" className={width} onClose={onClose}>
      <div className="grid gap-4">
        <Energy level={energy} />
        <p className="text-sm">
          {onSleep
            ? 'You drop things when you are this tired.'
            : 'You drop things when you are this tired. Your bed is at home.'}
        </p>
        {onSleep && (
          <Button className="h-12 text-base" onClick={onSleep}>
            Go to bed
          </Button>
        )}
      </div>
    </Sheet>
  )
}
