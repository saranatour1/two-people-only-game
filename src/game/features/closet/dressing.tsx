import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'
import { CLOTHES_COLORS, OUTFITS } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { CrossIcon } from '../../ui/icons'
import { Colors } from '../../ui/wardrobe'
import { stopWalking, walker } from '../../world/walker'
import { besideOn } from './rail'
import { closet, isSame } from './state'
import type { Thing } from './state'

const IDS = OUTFITS.map(({ id }) => id)
const outfitOf = (id: Look['outfit']) => OUTFITS.find((one) => one.id === id)!
const nameOf = (thing: Thing) =>
  thing.kind === 'outfit'
    ? thing.id === 'none'
      ? 'Hang it up'
      : outfitOf(thing.id).name
    : `${CLOTHES_COLORS.find(({ id }) => id === thing.id)!.name} shoes`

/** Further than this and the mouse turned you around instead of clicking. */
const CLICK_WITHIN_PX = 6
const TURN_PER_PIXEL = 0.012

type Part = 'top' | 'bottom' | 'shoes'
const partsOf = (id: Look['outfit']): Array<{ part: Part; name: string }> => {
  const { name, bottom } = outfitOf(id)
  return [
    ...(id === 'none'
      ? []
      : [{ part: 'top' as const, name: bottom ? 'Top' : name }]),
    ...(bottom ? [{ part: 'bottom' as const, name: bottom }] : []),
    { part: 'shoes', name: 'Shoes' },
  ]
}

const button =
  'grid h-10 place-items-center rounded-xl text-base font-semibold hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring'

/**
 * The open closet, from close by. A click on something puts it on. The picture
 * itself is the flat's, with the camera moved.
 */
export function Dressing({
  look,
  problem,
  onOutfit,
  onColor,
  onClose,
}: {
  look: Look
  problem: string | null
  onOutfit: (id: Look['outfit']) => void
  onColor: (colors: Partial<Pick<Look, Part>>) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [over, setOver] = useState<{ thing: Thing; x: number; y: number }>()
  const [chosen, setChosen] = useState<Part>('top')
  const mouse = useRef<{ x: number; moved: number } | null>(null)
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    element.focus()
    return () => element.close()
  }, [])
  // What was under the mouse may be on you by now.
  useEffect(() => {
    closet.over = null
    setOver(undefined)
  }, [look.outfit, look.shoes])

  const parts = partsOf(look.outfit)
  const { part } = parts.find((one) => one.part === chosen) ?? parts[0]
  const step = (by: 1 | -1) => onOutfit(besideOn(IDS, look.outfit, by))
  const isPicture = (target: EventTarget) => target === dialog.current

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label="Closet"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onKeyDown={(event) => {
        const { code, repeat, target } = event
        if (event.ctrlKey || event.altKey || event.metaKey) return
        if (code === 'KeyE' && !repeat) onClose()
        // The colors use the arrow keys themselves.
        else if (target instanceof HTMLInputElement) return
        else if (code === 'ArrowRight' || code === 'KeyD') step(1)
        else if (code === 'ArrowLeft' || code === 'KeyA') step(-1)
        else return
        event.preventDefault()
      }}
      onPointerDown={({ target, clientX }) => {
        if (isPicture(target)) mouse.current = { x: clientX, moved: 0 }
      }}
      onPointerMove={({ clientX: x, clientY: y, target }) => {
        const { current: held } = mouse
        if (held) {
          walker.turn += (x - held.x) * TURN_PER_PIXEL
          held.moved += Math.abs(x - held.x)
          held.x = x
          if (held.moved > CLICK_WITHIN_PX) closet.over = null
          return
        }
        const thing = isPicture(target)
          ? (closet.thingAt?.(x, y) ?? null)
          : null
        if (isSame(closet.over, thing) && !thing) return
        closet.over = thing
        setOver(thing ? { thing, x, y } : undefined)
      }}
      onPointerUp={({ clientX, clientY, target }) => {
        const { current: held } = mouse
        mouse.current = null
        if (!held || held.moved > CLICK_WITHIN_PX || !isPicture(target)) return
        const thing = closet.thingAt?.(clientX, clientY)
        if (thing?.kind === 'outfit') onOutfit(thing.id)
        else if (thing) onColor({ shoes: thing.id })
      }}
      onPointerCancel={() => {
        mouse.current = null
      }}
      className={cn(
        'fixed inset-0 m-0 size-full max-h-none max-w-none touch-none overflow-hidden select-none bg-transparent p-0 text-foreground outline-none backdrop:bg-transparent',
        over ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing',
      )}
    >
      {over && (
        <p
          className="pointer-events-none absolute -translate-x-1/2 rounded-lg bg-card px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-card-foreground shadow-md"
          style={{ left: over.x, top: over.y - 44 }}
        >
          {nameOf(over.thing)}
        </p>
      )}
      <div className="absolute bottom-4 left-1/2 grid w-[min(792px,calc(100vw-2rem))] -translate-x-1/2 gap-2 rounded-2xl bg-card p-2.5 text-card-foreground shadow-lg">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous outfit"
            onClick={() => step(-1)}
            className={cn(button, 'w-10')}
          >
            <Arrow left />
          </button>
          <p role="status" className="w-32 text-center text-base font-semibold">
            {outfitOf(look.outfit).name}
          </p>
          <button
            type="button"
            aria-label="Next outfit"
            onClick={() => step(1)}
            className={cn(button, 'w-10')}
          >
            <Arrow />
          </button>
          <div className="mx-auto flex gap-1 rounded-xl bg-muted p-1">
            {parts.map(({ part: id, name }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === part}
                onClick={() => setChosen(id)}
                className="h-8 rounded-lg px-3 text-sm font-semibold hover:bg-card/60 focus-visible:outline-3 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:shadow-sm"
              >
                {name}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close the closet"
            onClick={onClose}
            className={cn(button, 'w-10')}
          >
            <CrossIcon />
          </button>
        </div>
        <Colors
          title={`Color: ${parts.find((one) => one.part === part)!.name}`}
          hidesTitle
          colors={CLOTHES_COLORS}
          chosen={look[part]}
          onChoose={(color) => onColor({ [part]: color })}
        />
        {problem && (
          <p role="alert" className="text-center text-sm font-medium">
            {problem}
          </p>
        )}
      </div>
    </dialog>
  )
}

const Arrow = ({ left = false }: { left?: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
)
