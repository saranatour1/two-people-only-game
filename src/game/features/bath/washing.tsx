import { cn } from 'cn'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  SCARED_AT,
  TOOL_FOR,
  WASH_MS,
  fearAt,
  stepOf,
} from '../../../../convex/lib/bath'
import type { Step, Tool, Wash } from '../../../../convex/lib/bath'
import type { Place } from '../../../../convex/lib/care'
import { serverNow } from '../../clock'
import { CheckIcon, CrossIcon } from '../../ui/icons'
import { useNow } from '../../use-now'
import { standAt, stopWalking } from '../../world/walker'
import { hand, placeAt } from '../care/hand'
import type { FeatureGame } from '../feature'
import { ShampooIcon, ShowerIcon, StrokeIcon, TowelIcon } from './icons'
import { CLOTH, HELPER, OVER, RUBS, WASHER } from './places'
import { lather, rubDry, shower } from './sounds'

const STEPS: ReadonlyArray<{ id: Step; name: string }> = [
  { id: 'wet', name: 'Wet' },
  { id: 'soap', name: 'Soap' },
  { id: 'rinse', name: 'Rinse' },
  { id: 'dry', name: 'Dry' },
]
const TOOLS: ReadonlyArray<{ id: Tool; name: string; Icon: () => ReactNode }> =
  [
    { id: 'shower', name: 'Shower', Icon: ShowerIcon },
    { id: 'shampoo', name: 'Shampoo', Icon: ShampooIcon },
    { id: 'towel', name: 'Towel', Icon: TowelIcon },
    { id: 'stroke', name: 'Stroke', Icon: StrokeIcon },
  ]
const SOUNDS: Partial<Record<Tool, () => void>> = {
  shower,
  shampoo: lather,
  towel: rubDry,
}
/** Where a button puts your hand, one after the other. */
const ROUND: ReadonlyArray<Place> = ['back', 'belly', 'tail', 'back', 'cheeks']
/** How far the mouse goes before that counts as a move, in pixels. */
const MOVE_LENGTH = 60
export type Outcome = FunctionReturnType<typeof api.bath.wash>

/**
 * The bathtub from close by. The mouse moves your hand with whatever is in it,
 * and so do the buttons. The picture itself is the flat's, with the camera
 * moved.
 */
export function Washing({
  game,
  wash,
  tool,
  onTool,
  onOutcome,
  onClose,
}: {
  game: FeatureGame
  wash: Wash
  tool: Tool
  onTool: (tool: Tool) => void
  onOutcome: (outcome: Outcome) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const act = useMutation(api.bath.wash)
  const stop = useMutation(api.bath.stop)
  const mouse = useRef({ x: 0, y: 0, length: 0 })
  const sentAt = useRef(-Infinity)
  const turns = useRef(0)
  const [overPet, setOverPet] = useState(false)
  useNow()
  const { petName } = game.house
  const step = stepOf(wash)
  const fear = fearAt(wash.fear, serverNow())
  const latest = useRef({ onClose, onTool, tool })
  latest.current = { onClose, onTool, tool }

  const helps = wash.by !== game.me._id
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    standAt(helps ? HELPER : WASHER)
    return () => {
      hand.mouse = null
      hand.doing.own = { stroke: null }
      element.close()
    }
  }, [helps])
  // The next step needs something else, unless you are calming it.
  useEffect(() => {
    if (latest.current.tool !== 'stroke') latest.current.onTool(TOOL_FOR[step])
  }, [step])
  useEffect(() => {
    hand.doing.own.over = tool === 'shower' ? OVER : 0
    hand.doing.own.rubs = RUBS[tool]
    hand.doing.own.cloth = tool === 'towel' ? CLOTH : 0
  }, [tool])

  const send = async (what: Tool, place: Place) => {
    const now = performance.now()
    if (now - sentAt.current < WASH_MS + 40) return
    sentAt.current = now
    if (!hand.mouse) hand.doing.own.stroke = { place, at: now }
    SOUNDS[what]?.()
    try {
      const outcome = await act({ tool: what, place })
      if (outcome) onOutcome(outcome)
    } catch {
      // It has just jumped out, or you were called away.
      latest.current.onClose()
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`Bathe ${petName}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onPointerLeave={() => (hand.mouse = null)}
      onPointerMove={({ clientX: x, clientY: y, target }) => {
        const { current: last } = mouse
        const place = target === dialog.current ? placeAt(x, y) : null
        hand.mouse = target === dialog.current ? { x, y } : null
        if (overPet !== (place !== null)) setOverPet(place !== null)
        last.length = place
          ? last.length + Math.hypot(x - last.x, y - last.y)
          : 0
        Object.assign(last, { x, y })
        if (!place || last.length < MOVE_LENGTH) return
        last.length = 0
        void send(tool, place)
      }}
      className={cn(
        'fixed inset-0 m-0 size-full max-h-none max-w-none touch-none overflow-hidden select-none bg-transparent p-0 text-foreground outline-none backdrop:bg-transparent',
        overPet && 'cursor-none',
      )}
    >
      <div className="absolute bottom-6 left-1/2 grid -translate-x-1/2 gap-2 rounded-2xl bg-card p-2.5 text-card-foreground shadow-lg">
        <div className="flex items-center justify-between gap-6 px-1.5">
          <ol aria-label="What is left to do" className="flex gap-3">
            {STEPS.map(({ id, name }, index) => {
              const at = STEPS.findIndex((one) => one.id === step)
              return (
                <li
                  key={id}
                  aria-current={index === at ? 'step' : undefined}
                  className={cn(
                    'flex items-center gap-1 text-sm',
                    index === at ? 'font-semibold' : 'text-muted-foreground',
                  )}
                >
                  {index < at && <CheckIcon className="size-4" />}
                  {name}
                </li>
              )
            })}
          </ol>
          <span
            role="meter"
            aria-label={`How scared ${petName} is`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fear)}
            className="flex items-center gap-2 text-sm"
          >
            {fear > 72 ? 'About to jump' : fear > SCARED_AT ? 'Scared' : 'Calm'}
            <span className="block h-3 w-20 overflow-hidden rounded-full bg-white shadow-sm">
              <span
                className={cn(
                  'block h-full origin-left transition-transform duration-500',
                  fear > SCARED_AT ? 'bg-destructive' : 'bg-primary',
                )}
                style={{ transform: `scaleX(${fear / 100})` }}
              />
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1">
          {TOOLS.map(({ id, name, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tool === id}
              onClick={() => {
                onTool(id)
                void send(id, ROUND[turns.current++ % ROUND.length])
              }}
              className={cn(
                'flex h-10 items-center gap-2 rounded-xl px-3 text-base font-semibold focus-visible:outline-3 focus-visible:outline-ring',
                tool === id
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted',
              )}
            >
              <Icon /> {name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              void stop({}).catch(() => undefined)
              onClose()
            }}
            className="h-10 rounded-xl px-3 text-base font-semibold whitespace-nowrap hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
          >
            Let out
          </button>
          <button
            type="button"
            aria-label="Step back"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-xl hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
          >
            <CrossIcon />
          </button>
        </div>
      </div>
    </dialog>
  )
}
