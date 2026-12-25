import { cn } from 'cn'
import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { isHere } from '../../../../convex/lib/arrivals'
import { MILESTONES } from '../../../../convex/lib/milestones'
import type { Milestone } from '../../../../convex/lib/milestones'
import { Sheet } from '../../ui/sheet'
import { DieCut, Sticker, tiltOf } from './stickers'
import { formatMoney } from '~/lib/format'

const GROUPS = [...new Set(MILESTONES.map(({ group }) => group))]
const DRAG_FROM_PX = 6
const REACH_PX = 28

type Held = { id: string; x: number; y: number; moved: boolean }

function Spot({
  milestone: { id, name, how, secret, needs, reward },
  tilt,
  state,
  isNew,
  isWanted,
  isLater,
}: {
  milestone: Milestone
  tilt: string
  state: 'locked' | 'waiting' | 'stuck'
  isNew: boolean
  isWanted: boolean
  isLater: boolean
}) {
  const isLocked = state === 'locked'
  return (
    <li data-milestone={id} className="flex flex-col items-center text-center">
      <div
        className={cn(
          'grid aspect-square w-full max-w-28 place-items-center rounded-2xl',
          state !== 'stuck' &&
            'border-[2.5px] border-dashed border-input/70 bg-muted',
          isWanted && 'border-foreground bg-accent',
        )}
      >
        {isLocked ? (
          <span className="text-2xl font-black text-muted-foreground">???</span>
        ) : (
          <div
            style={{ rotate: tilt }}
            className={cn(
              'size-[86%]',
              state === 'waiting' && 'opacity-30 grayscale',
              isNew && 'slaps-on',
            )}
          >
            <Sticker id={id} />
          </div>
        )}
      </div>
      {!isLocked && (
        <p className="mt-1.5 text-sm leading-tight font-black text-balance">
          {name}
        </p>
      )}
      {!(isLocked && secret) && (
        <p
          className={cn('text-xs text-balance', isLocked ? 'mt-1.5' : 'mt-0.5')}
        >
          {isLocked && isLater && needs ? 'Comes on a later evening' : how}
        </p>
      )}
      {isLocked && (
        <p className="text-xs font-semibold tabular-nums">
          {formatMoney(reward)}
        </p>
      )}
    </li>
  )
}

export function MilestoneSheet({
  reached,
  stuck,
  arrived,
  onStick,
  onClose,
}: {
  reached: Readonly<Record<string, number>>
  stuck: ReadonlyArray<string>
  arrived: ReadonlyArray<string>
  onStick: (id: string) => void
  onClose: () => void
}) {
  const album = useRef<HTMLDivElement>(null)
  const [before] = useState(stuck)
  const [held, setHeld] = useState<Held | null>(null)
  const from = useRef({ x: 0, y: 0 })
  const waiting = MILESTONES.filter(
    ({ id }) => Object.hasOwn(reached, id) && !stuck.includes(id),
  )
  const spotOf = (id: string) =>
    album.current?.querySelector(`[data-milestone="${id}"]`)
  const show = (id: string) =>
    spotOf(id)?.scrollIntoView({ block: 'center', behavior: 'smooth' })

  const move = (event: PointerEvent) => {
    if (!held) return
    const { clientX: x, clientY: y } = event
    const far = Math.hypot(x - from.current.x, y - from.current.y)
    const moved = held.moved || far > DRAG_FROM_PX
    if (moved && !held.moved) show(held.id)
    setHeld({ ...held, x, y, moved })
  }
  const drop = () => {
    setHeld(null)
    if (!held?.moved) return
    const box = spotOf(held.id)?.getBoundingClientRect()
    if (
      box &&
      held.x > box.left - REACH_PX &&
      held.x < box.right + REACH_PX &&
      held.y > box.top - REACH_PX &&
      held.y < box.bottom + REACH_PX
    )
      onStick(held.id)
  }

  return (
    <Sheet
      title="Milestones"
      className="w-[min(46rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <DieCut />
      <div ref={album} className="grid grid-cols-1 gap-7">
        {waiting.length > 0 && (
          <section className="sticky top-0 z-10 rounded-2xl before:absolute before:inset-x-0 before:-top-4 before:h-3 before:bg-card bg-second px-4 py-2 text-white shadow-md">
            <h3 className="font-black">Drag to its place, or tap</h3>
            <ul className="mt-1 flex gap-3 overflow-x-auto overflow-y-hidden pb-1">
              {waiting.map(({ id, name }) => (
                <li key={id} className="shrink-0">
                  <button
                    type="button"
                    aria-label={`Stick in: ${name}`}
                    className={cn(
                      'block size-18 cursor-grab touch-pan-x rounded-xl p-1 select-none focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent',
                      held?.id === id && held.moved && 'opacity-0',
                    )}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return
                      const { clientX: x, clientY: y } = event
                      event.currentTarget.setPointerCapture(event.pointerId)
                      from.current = { x, y }
                      setHeld({ id, x, y, moved: false })
                    }}
                    onPointerMove={move}
                    onPointerUp={drop}
                    onPointerCancel={() => setHeld(null)}
                    onClick={(event) => {
                      const { clientX: x, clientY: y, detail } = event
                      const far = Math.hypot(
                        x - from.current.x,
                        y - from.current.y,
                      )
                      if (detail > 0 && far > DRAG_FROM_PX) return
                      show(id)
                      onStick(id)
                    }}
                  >
                    <Sticker id={id} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {GROUPS.map((group) => (
          <section key={group}>
            <h3 className="mb-3 text-lg font-black">{group}</h3>
            <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5">
              {MILESTONES.map((milestone, index) => {
                const { id, needs } = milestone
                if (milestone.group !== group) return null
                const isStuck = stuck.includes(id)
                return (
                  <Spot
                    key={id}
                    milestone={milestone}
                    tilt={tiltOf(index)}
                    state={
                      isStuck
                        ? 'stuck'
                        : Object.hasOwn(reached, id)
                          ? 'waiting'
                          : 'locked'
                    }
                    isNew={isStuck && !before.includes(id)}
                    isWanted={held?.id === id && held.moved}
                    isLater={needs !== undefined && !isHere(arrived, needs)}
                  />
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      {held?.moved && (
        <div
          className="pointer-events-none fixed z-20 size-24 -translate-1/2 rotate-6"
          style={{ left: held.x, top: held.y }}
        >
          <Sticker id={held.id} />
        </div>
      )}
    </Sheet>
  )
}
