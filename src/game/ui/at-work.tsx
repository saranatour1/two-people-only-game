import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../convex/_generated/api'
import { lengthOf, momentAt } from '../../../convex/lib/moments'
import type { Moment } from '../../../convex/lib/moments'
import { ding } from '../sound'
import type { Me } from '../types'
import type { Run } from '../use-action'
import { useNow } from '../use-now'
import { card } from './hud'
import { CoinIcon } from './icons'
import { Key } from './key'
import { Button } from '~/components/ui/button'
import { formatClock, formatMoney, formatSignedMoney } from '~/lib/format'

const READING_MS = 5_000

/** Below the map while you work: how far you are, and what happens there. */
export function AtWork({
  shift,
  run,
  onQuit,
}: {
  shift: NonNullable<Me['shift']>
  run: Run
  onQuit: () => void
}) {
  const now = useNow()
  const handle = useMutation(api.work.answer)
  const [outcome, setOutcome] = useState<{ says: string; tip: number }>()
  const happening = momentAt(shift, now)
  const { pay, endsAt } = shift
  const done = Math.min(
    1,
    Math.max(0, 1 - (endsAt - now) / (lengthOf(shift) || 1)),
  )

  useEffect(() => {
    if (!outcome) return
    const timer = setTimeout(() => setOutcome(undefined), READING_MS)
    return () => clearTimeout(timer)
  }, [outcome])

  const answer = async (number: number, moment: Moment, choice: 0 | 1) => {
    await run(async () => {
      const tip = await handle({ number, choice })
      setOutcome({ says: moment.then[choice], tip })
    })
  }

  return (
    <div
      data-over-map
      // In the middle of what the list leaves free, beside the phone.
      className="pointer-events-auto absolute bottom-11 z-10 left-[calc(50%+10rem)] grid w-108 max-w-[calc(100vw-2rem)] -translate-x-1/2 gap-4 max-lg:bottom-30 max-sm:left-1/2"
    >
      <div aria-live="polite">
        {outcome ? (
          <p className={cn(card, 'flex items-center gap-4 px-5 py-3.5')}>
            <span className="flex-1">{outcome.says}</span>
            {outcome.tip > 0 && (
              <strong className="text-xl tabular-nums">
                {formatSignedMoney(outcome.tip)}
              </strong>
            )}
          </p>
        ) : (
          happening && (
            <Happening
              key={happening.number}
              {...happening.moment}
              onAnswer={(choice) =>
                void answer(happening.number, happening.moment, choice)
              }
            />
          )
        )}
      </div>
      <section
        aria-label="At work"
        className={cn(card, 'flex items-center gap-5 px-5 py-3')}
      >
        <p className="flex items-center gap-2 text-2xl font-black tabular-nums">
          <CoinIcon className="size-7" />
          {formatMoney(pay)}
        </p>
        <div className="grid min-w-0 flex-1 gap-1.5">
          <p className="truncate text-sm max-sm:whitespace-normal">
            Done at {formatClock(endsAt)}
          </p>
          <div className="h-3 overflow-hidden rounded-full bg-white shadow-sm">
            <div
              className="h-full origin-left bg-primary"
              style={{ transform: `scaleX(${done})` }}
            />
          </div>
        </div>
        <Button variant="outline" className="h-10" onClick={onQuit}>
          Leave unpaid
        </Button>
      </section>
    </div>
  )
}

function Happening({
  says,
  answers,
  onAnswer,
}: Moment & { onAnswer: (choice: 0 | 1) => void }) {
  const latest = useRef(onAnswer)
  latest.current = onAnswer
  useEffect(() => {
    ding()
    // Before the game, where these keys are gestures.
    const press = (event: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)([12])$/.exec(event.code)
      if (!digit || event.ctrlKey || event.altKey || event.metaKey) return
      // The phone lies over this, and has keys of its own.
      if (document.querySelector('dialog[open]')) return
      event.stopPropagation()
      if (!event.repeat) latest.current(digit[1] === '1' ? 0 : 1)
    }
    window.addEventListener('keydown', press, { capture: true })
    return () => window.removeEventListener('keydown', press, { capture: true })
  }, [])
  return (
    <section
      aria-label="At work, right now"
      className={cn(card, 'grid gap-3 p-4')}
    >
      <p className="px-1 font-semibold">{says}</p>
      <div className="grid gap-3">
        {([0, 1] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => onAnswer(choice)}
            className="flex min-h-11 items-center gap-2.5 rounded-xl press bg-accent py-1.5 pr-3.5 pl-2.5 text-left text-[0.9375rem] font-semibold focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
          >
            <Key>{choice + 1}</Key>
            {answers[choice]}
          </button>
        ))}
      </div>
    </section>
  )
}
