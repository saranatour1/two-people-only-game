import { cn } from 'cn'
import { useEffect, useMemo, useRef } from 'react'
import type { Look } from '../../../../convex/lib/look'
import type { Way } from '../../../../convex/lib/settle'
import type { House } from '../../types'
import { card } from '../../ui/hud'
import { Key } from '../../ui/key'
import { handsOf } from './colors'
import { Coin, Die, Hand } from './drawings'
import type { HandColors } from './drawings'
import { PICK_NAMES } from './words'
import { Button } from '~/components/ui/button'

/** Above the phone while a round goes on: your half of it, and then the wait. */
export default function RoundCard({
  title,
  text,
  way,
  choices,
  house,
  look,
  onPick,
  onCallOff,
}: {
  title: string
  text: string
  way: Way
  /** Empty while it is not your turn. */
  choices: ReadonlyArray<string>
  house: House
  look: Look
  onPick: (pick: string) => void
  onCallOff: () => void
}) {
  const colors = useMemo(() => handsOf(look), [look])
  const latest = useRef({ choices, onPick })
  latest.current = { choices, onPick }
  const isYourTurn = choices.length > 0
  // The number keys belong to the moves, so this has to be faster than they are.
  useEffect(() => {
    if (!isYourTurn) return
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)
      const pick = digit && latest.current.choices[Number(digit[1]) - 1]
      if (!pick) return
      event.preventDefault()
      event.stopImmediatePropagation()
      latest.current.onPick(pick)
    }
    window.addEventListener('keydown', press, { capture: true })
    return () => window.removeEventListener('keydown', press, { capture: true })
  }, [isYourTurn])

  return (
    <section
      role="alert"
      aria-label={title}
      className={cn(card, 'grid w-92 max-w-[calc(100vw-2rem)] gap-3 p-4')}
    >
      <div>
        <h2 className="text-lg leading-tight font-black">{title}</h2>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {isYourTurn && (
        <div className="flex gap-3.5">
          {choices.map((pick, index) => (
            <button
              key={pick}
              type="button"
              onClick={() => onPick(pick)}
              className="grid flex-1 justify-items-center gap-1.5 press rounded-xl bg-white px-1 pt-2 pb-2.5 text-[0.9375rem] font-semibold focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
            >
              <Picture of={pick} way={way} house={house} colors={colors} />
              <span className="flex items-center gap-1.5">
                <Key>{index + 1}</Key>
                {PICK_NAMES[pick]}
              </span>
            </button>
          ))}
        </div>
      )}
      <Button variant="outline" className="h-10 text-base" onClick={onCallOff}>
        {isYourTurn ? 'Not now' : 'Call it off'}
      </Button>
    </section>
  )
}

function Picture({
  of,
  way,
  house,
  colors,
}: {
  of: string
  way: Way
  house: House
  colors: HandColors
}) {
  const size = 'h-16 w-auto'
  switch (way) {
    case 'hands':
      return (
        <Hand
          shape={of === 'paper' || of === 'scissors' ? of : 'rock'}
          {...colors}
          className={size}
        />
      )
    case 'coin':
      return (
        <Coin
          side={of === 'tails' ? 'tails' : 'heads'}
          look={house.look}
          species={house.species}
          className={size}
        />
      )
    case 'dice':
      return <Die value={5} color={colors.skin} className={size} />
    case 'guess':
      return (
        <Hand
          shape="rock"
          {...colors}
          upright
          className={cn(size, of === 'left' && '-scale-x-100')}
        />
      )
  }
}
