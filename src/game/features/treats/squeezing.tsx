import { useEffect, useRef, useState } from 'react'
import { CrossIcon } from '../../ui/icons'
import { stopWalking } from '../../world/walker'
import { tube } from './tube'
import { cn } from 'cn'

/** The keys that squeeze, besides the mouse and a finger. */
const KEYS = ['Space', 'Enter', 'KeyE']

/** Your hand on the tube: it comes out for as long as you hold on. */
export function Squeezing({
  petName,
  isThere,
  onSqueeze,
  onClose,
}: {
  petName: string
  /** The pet has come. */
  isThere: boolean
  onSqueeze: (squeezes: boolean) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const squeeze = useRef<HTMLButtonElement>(null)
  const [isDown, setDown] = useState(false)
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    squeeze.current?.focus()
    return () => {
      tube.meter = null
      element.close()
    }
  }, [])
  const latest = useRef(onSqueeze)
  latest.current = onSqueeze
  useEffect(() => {
    latest.current(isDown)
  }, [isDown])
  // Let go of outside of the window, it is let go of too.
  useEffect(() => {
    const letGo = () => setDown(false)
    addEventListener('pointerup', letGo)
    addEventListener('pointercancel', letGo)
    addEventListener('blur', letGo)
    return () => {
      removeEventListener('pointerup', letGo)
      removeEventListener('pointercancel', letGo)
      removeEventListener('blur', letGo)
    }
  }, [])
  const isStop = (target: EventTarget) =>
    target instanceof Element && target.closest('[data-stop]') !== null
  return (
    <dialog
      ref={dialog}
      aria-label={`Hold the tube for ${petName}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={({ button, target }) => {
        if (button === 0 && !isStop(target)) setDown(true)
      }}
      onKeyDown={(event) => {
        if (!KEYS.includes(event.code) || isStop(event.target)) return
        event.preventDefault()
        setDown(true)
      }}
      onKeyUp={(event) => {
        if (!KEYS.includes(event.code) || isStop(event.target)) return
        event.preventDefault()
        setDown(false)
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none touch-none overflow-hidden bg-transparent p-0 text-foreground outline-none select-none backdrop:bg-transparent"
    >
      <div className="absolute bottom-6 left-1/2 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-2xl bg-card p-2 text-card-foreground shadow-lg max-sm:bottom-29">
        <span
          role="meter"
          aria-label="Left in the tube"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={100}
          className="mx-2 block h-3.5 w-24 overflow-hidden rounded-full bg-secondary pressed"
        >
          <span
            ref={(bar) => {
              tube.meter = bar
            }}
            className="block h-full origin-left bg-primary"
          />
        </span>
        <button
          ref={squeeze}
          type="button"
          // A screen reader presses without holding on.
          onClick={({ detail }) => {
            if (detail === 0) setDown((was) => !was)
          }}
          className={cn(
            'press h-10 rounded-xl bg-primary px-4 text-base font-semibold whitespace-nowrap text-primary-foreground focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring',
            isDown && 'translate-y-0.5',
          )}
        >
          Hold to squeeze
        </button>
        <button
          type="button"
          data-stop
          aria-label="Take it away"
          onClick={onClose}
          className="grid size-10 place-items-center rounded-xl hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
        >
          <CrossIcon />
        </button>
      </div>
      <p role="status" className="sr-only">
        {isThere ? `${petName} is waiting for it.` : `${petName} is coming.`}
      </p>
    </dialog>
  )
}
