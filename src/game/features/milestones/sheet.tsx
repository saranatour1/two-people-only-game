import { cn } from 'cn'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent, RefObject } from 'react'
import { isHere } from '../../../../convex/lib/arrivals'
import { MILESTONES } from '../../../../convex/lib/milestones'
import type { Milestone } from '../../../../convex/lib/milestones'
import { Sheet } from '../../ui/sheet'
import { Ground } from './ground'
import { layOut } from './map'
import type { Stop } from './map'
import { DieCut, Sticker, tiltOf } from './stickers'
import { formatMoney } from '~/lib/format'

const DRAG_FROM_PX = 6
const REACH_PX = 28

type Held = { id: string; x: number; y: number; moved: boolean }

function Place({
  milestone: { id, name, how, secret, reward },
  stop,
  spot,
  room,
  tilt,
  state,
  isNew,
  isWanted,
  isLater,
}: {
  milestone: Milestone
  stop: Stop
  spot: number
  room: number
  tilt: string
  state: 'locked' | 'waiting' | 'stuck'
  isNew: boolean
  isWanted: boolean
  isLater: boolean
}) {
  const isLocked = state === 'locked'
  return (
    <li
      className="absolute flex -translate-x-1/2 flex-col items-center px-1.5 text-center"
      style={{ left: stop.x, top: stop.y - spot / 2, width: room }}
    >
      <div
        data-milestone={id}
        style={{ width: spot, height: spot }}
        className={cn(
          'grid shrink-0 place-items-center rounded-full',
          state !== 'stuck' && 'border-3 border-dashed border-input bg-muted',
          isWanted && 'border-foreground bg-accent',
        )}
      >
        {isLocked ? (
          <span className="text-3xl font-black text-muted-foreground">???</span>
        ) : (
          <div
            style={{ rotate: tilt }}
            className={cn(
              state === 'stuck' ? 'size-full' : 'size-[78%]',
              state === 'waiting' && 'opacity-30 grayscale',
              isNew && 'slaps-on',
            )}
          >
            <Sticker id={id} />
          </div>
        )}
      </div>
      <div className="-mt-1.5 rounded-xl bg-card px-2.5 py-1 text-xs text-balance">
        {!isLocked && (
          <p className="text-sm leading-tight font-black">{name}</p>
        )}
        {!(isLocked && secret) && (
          <p>{isLocked && isLater ? 'Comes on a later evening' : how}</p>
        )}
        {isLocked && (
          <p className="font-semibold tabular-nums">{formatMoney(reward)}</p>
        )}
      </div>
    </li>
  )
}

function useWidth(element: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const measured = element.current!
    const measure = () => setWidth(measured.clientWidth)
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(measured)
    return () => watcher.disconnect()
  }, [element])
  return width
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
  const width = useWidth(album)
  const layout = useMemo(
    () => (width > 0 ? layOut(MILESTONES, width) : null),
    [width],
  )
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
      className="w-[min(60rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <DieCut />
      <div
        ref={album}
        className="-mx-5 -mt-4 -mb-5 pointer-fine:mr-[calc(var(--scrollbar)-1.25rem)]"
      >
        {waiting.length > 0 && (
          <section className="sticky -top-4 z-10 border-b-4 border-foreground bg-second px-5 py-2 text-white">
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
        <div className="relative" style={{ height: layout?.height }}>
          {layout && (
            <>
              <Ground layout={layout} width={width} />
              {layout.regions.map(({ group, top }) => (
                <section key={group}>
                  <h3
                    className="absolute left-4 rounded-xl bg-card px-3.5 py-1 text-lg font-black shadow-sm"
                    style={{ top: top + 24 }}
                  >
                    {group}
                  </h3>
                  <ul>
                    {MILESTONES.map((milestone, index) => {
                      const { id, needs } = milestone
                      const stop = layout.stops.find((one) => one.id === id)
                      if (milestone.group !== group || !stop) return null
                      const isStuck = stuck.includes(id)
                      return (
                        <Place
                          key={id}
                          milestone={milestone}
                          stop={stop}
                          spot={layout.spot}
                          room={layout.place}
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
                          isLater={
                            needs !== undefined && !isHere(arrived, needs)
                          }
                        />
                      )
                    })}
                  </ul>
                </section>
              ))}
            </>
          )}
        </div>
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
