import { useEffect, useRef } from 'react'
import type { WindowIs } from '../../../../convex/lib/air'
import { lookFrom } from '../../outdoors/viewer'
import { LIVING_ROOM_WINDOW } from '../../outdoors/places'
import { gaze, lookAtPointer, lookTo } from './gaze'
import { Button } from '~/components/ui/button'

/** Radians for one press of an arrow key. */
const TURN_PER_KEY_PRESS = 0.16
const TURNS: Record<string, readonly [right: number, up: number]> = {
  ArrowLeft: [-TURN_PER_KEY_PRESS, 0],
  KeyA: [-TURN_PER_KEY_PRESS, 0],
  ArrowRight: [TURN_PER_KEY_PRESS, 0],
  KeyD: [TURN_PER_KEY_PRESS, 0],
  ArrowUp: [0, TURN_PER_KEY_PRESS / 2],
  KeyW: [0, TURN_PER_KEY_PRESS / 2],
  ArrowDown: [0, -TURN_PER_KEY_PRESS / 2],
  KeyS: [0, -TURN_PER_KEY_PRESS / 2],
}

/** What you can do at the window. The street behind it is drawn by the town. */
export function Lookout({
  window: is,
  onWave,
  onTurn,
  onClose,
}: {
  window: WindowIs
  onWave: () => void
  /** Opens or closes the window. Null while something is in the way. */
  onTurn: (() => void) | null
  onClose: () => void
}) {
  const latest = useRef({ is, onClose })
  latest.current = { is, onClose }
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const { x, z, turn } = LIVING_ROOM_WINDOW
    lookTo('closed', 0, -0.16)
    lookFrom({ x, z, turn })
    back.current?.focus()
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      // The diary and the phone have keys of their own.
      if (
        event.target instanceof Element &&
        event.target.closest('[role=dialog]')
      )
        return
      if (event.code === 'Escape' || (event.code === 'KeyE' && !event.repeat)) {
        event.preventDefault()
        latest.current.onClose()
        return
      }
      if (!Object.hasOwn(TURNS, event.code)) return
      event.preventDefault()
      const [right, up] = TURNS[event.code]
      lookTo(latest.current.is, gaze.right + right, gaze.up + up)
    }
    window.addEventListener('keydown', down)
    return () => {
      window.removeEventListener('keydown', down)
      lookFrom(null)
    }
  }, [])
  // Back inside, before the window shuts on your nose.
  useEffect(() => lookTo(is, gaze.right, gaze.up), [is])
  return (
    <div
      role="group"
      aria-label="At the window. Look around with the arrow keys, step back with E."
      className="absolute inset-0 z-[6] touch-none"
      onPointerMove={({ clientX, clientY, currentTarget }) => {
        const { width, height } = currentTarget.getBoundingClientRect()
        lookAtPointer(is, (clientX / width) * 2 - 1, 1 - (clientY / height) * 2)
      }}
    >
      <div className="absolute inset-x-0 bottom-20 flex justify-center gap-2">
        {onTurn && (
          <Pill onClick={onTurn}>
            {is === 'open' ? 'Close the window' : 'Open the window'}
          </Pill>
        )}
        <Pill onClick={onWave}>Wave</Pill>
        <Pill ref={back} onClick={onClose}>
          Step back
        </Pill>
      </div>
    </div>
  )
}

const Pill = (props: Parameters<typeof Button>[0]) => (
  <Button
    className="h-11 bg-card px-4 text-base text-card-foreground shadow-md hover:bg-muted"
    {...props}
  />
)
