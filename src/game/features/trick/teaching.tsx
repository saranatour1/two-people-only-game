import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import { BarButton } from '../../ui/bar-button'
import { CrossIcon } from '../../ui/icons'
import { Key } from '../../ui/key'
import { stopWalking } from '../../world/walker'
import { PawIcon } from '../walkies/icons'

/** The keys that praise it, besides the button. */
const KEYS = ['Space', 'Enter', 'KeyE']

/** A lesson from close by. You say "Good!" whenever the paw is up. */
export function Teaching({
  petName,
  knows,
  isThere,
  wasRight,
  onPraise,
  onClose,
}: {
  petName: string
  /** From 0 to 100. */
  knows: number
  /** The pet has come. */
  isThere: boolean
  /** What the last "Good!" did. Null before there was one. */
  wasRight: boolean | null
  onPraise: () => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    return () => element.close()
  }, [])
  const isStop = (target: EventTarget) =>
    target instanceof Element && target.closest('[data-stop]') !== null
  const says = !isThere
    ? `${petName} is coming.`
    : wasRight === null
      ? 'Say it while the paw is up.'
      : wasRight
        ? `${petName} liked that.`
        : 'The paw was down.'
  return (
    <dialog
      ref={dialog}
      aria-label={`Teach ${petName} to give paw`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onKeyDown={(event) => {
        if (!KEYS.includes(event.code) || isStop(event.target)) return
        event.preventDefault()
        if (!event.repeat) onPraise()
      }}
      // A focused button is pressed when the key goes up, which is once too often.
      onKeyUp={(event) => {
        if (KEYS.includes(event.code) && !isStop(event.target))
          event.preventDefault()
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 text-foreground outline-none select-none backdrop:bg-transparent"
    >
      <div className="absolute bottom-6 left-1/2 w-96 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-card p-3 text-card-foreground shadow-lg max-sm:bottom-29">
        <p
          role="status"
          className={cn(
            'text-center text-base font-semibold',
            isThere && wasRight === false && 'text-destructive',
          )}
        >
          {says}
        </p>
        <div className="mt-2.5 flex items-center gap-3">
          <span
            role="meter"
            aria-label="How well it gives paw"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(knows)}
            className="flex min-w-0 grow items-center gap-2"
          >
            <PawIcon className="size-5 shrink-0" />
            <span className="block h-3 grow overflow-hidden rounded-full bg-white shadow-sm">
              <span
                className="block h-full origin-left bg-primary transition-transform motion-reduce:transition-none"
                style={{ transform: `scaleX(${knows / 100})` }}
              />
            </span>
          </span>
          <BarButton strong onClick={onPraise}>
            <Key>Space</Key>
            Good!
          </BarButton>
          <button
            type="button"
            data-stop
            aria-label="End the lesson"
            onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
          >
            <CrossIcon />
          </button>
        </div>
      </div>
    </dialog>
  )
}
