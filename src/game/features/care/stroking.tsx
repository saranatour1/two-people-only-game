import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { PLACES, STROKE_MS } from '../../../../convex/lib/care'
import type { Feeling, Place } from '../../../../convex/lib/care'
import { CrossIcon, HeartIcon } from '../../ui/icons'
import { catSpot, stopWalking, walker } from '../../world/walker'
import type { FeatureGame } from '../feature'
import { hand, placeAt } from './hand'

const NAMES: Record<Place, string> = {
  chin: 'Chin',
  cheeks: 'Cheeks',
  back: 'Back',
  belly: 'Belly',
  tail: 'Tail',
}
const MEANS: Record<Feeling, string> = {
  loves: 'loves this',
  likes: 'likes this',
  hates: 'hates this',
  enough: 'has had enough',
}
/** How far the mouse goes in one stroke, in pixels. */
const STROKE_LENGTH = 90
/** How long you see that it has had enough. */
const LEAVES_MS = 1_300

/**
 * The pet from close by. Moving the mouse over it strokes it, and so do the
 * buttons. The picture itself is the flat's, with the camera moved.
 */
export function Stroking({
  game,
  affection,
  cross,
  onClose,
}: {
  game: FeatureGame
  affection: number
  /** It has had enough, of either of you. */
  cross: boolean
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stroke = useMutation(api.care.stroke)
  const [over, setOver] = useState<Place | null>(null)
  const [felt, setFelt] = useState<{
    feels: Feeling
    x: number
    y: number
    count: number
  } | null>(null)
  const mouse = useRef({ x: 0, y: 0, length: 0, place: null as Place | null })
  const sentAt = useRef(0)

  const { seat, pose } = game
  const latest = useRef({ pose, onClose })
  latest.current = { pose, onClose }
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => {
    if (!cross) return
    const timer = setTimeout(() => latest.current.onClose(), LEAVES_MS)
    return () => clearTimeout(timer)
  }, [cross])
  // Down to its height, unless one of you is on something.
  const kneels = !seat && !catSpot.on
  useEffect(() => {
    if (!kneels) return
    walker.turn = Math.atan2(catSpot.x - walker.x, catSpot.z - walker.z)
    latest.current.pose('bend')
    return () => latest.current.pose(null)
  }, [kneels])

  const send = async (place: Place) => {
    const now = performance.now()
    if (cross || now - sentAt.current < STROKE_MS + 50) return
    sentAt.current = now
    try {
      const feels = await stroke({ place })
      const at = hand.places[place]
      if (!feels || !at) return
      setFelt((before) => ({ feels, ...at, count: (before?.count ?? 0) + 1 }))
    } catch {
      // It went out, or you were called away.
      latest.current.onClose()
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`Stroke ${game.house.petName}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (dialog.current?.open === false) onClose()
      }}
      onPointerMove={({ clientX: x, clientY: y, target }) => {
        const { current: last } = mouse
        const isPet = target === dialog.current
        const place = isPet ? placeAt(x, y) : null
        if (place !== over) setOver(place)
        last.length =
          place && place === last.place
            ? last.length + Math.hypot(x - last.x, y - last.y)
            : 0
        Object.assign(last, { x, y, place })
        if (!place || last.length < STROKE_LENGTH) return
        last.length = 0
        void send(place)
      }}
      className={cn(
        'fixed inset-0 m-0 size-full max-h-none max-w-none touch-none overflow-hidden bg-transparent p-0 text-foreground outline-none backdrop:bg-transparent',
        over && 'cursor-grab',
      )}
    >
      {felt && (
        <p
          key={felt.count}
          role="status"
          className="pointer-events-none absolute grid size-12 -translate-x-1/2 -translate-y-full animate-in place-items-center rounded-full bg-card text-card-foreground shadow-md fade-in slide-in-from-bottom-4 motion-reduce:animate-none"
          style={{ left: felt.x, top: felt.y }}
        >
          {felt.feels === 'loves' ? (
            <HeartIcon className="size-8" />
          ) : felt.feels === 'likes' ? (
            <HeartIcon className="size-4" />
          ) : (
            <CrossIcon className="size-7" />
          )}
          <span className="sr-only">
            {game.house.petName} {MEANS[felt.feels]}
          </span>
        </p>
      )}
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-2xl bg-card p-1.5 text-card-foreground shadow-lg">
        <span
          role="meter"
          aria-label={`How much ${game.house.petName} loves you two`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(affection)}
          title={`${Math.round(affection)}%`}
          className="flex items-center gap-2 px-2.5"
        >
          <HeartIcon className="size-5" />
          <span className="block h-2 w-20 overflow-hidden rounded-full bg-border">
            <span
              className="block h-full origin-left bg-primary"
              style={{ transform: `scaleX(${affection / 100})` }}
            />
          </span>
        </span>
        {PLACES.map((place) => (
          <button
            key={place}
            type="button"
            onClick={() => void send(place)}
            className={cn(
              'h-10 rounded-xl px-3 text-base font-semibold hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring',
              over === place && 'bg-muted',
            )}
          >
            {NAMES[place]}
          </button>
        ))}
        <button
          type="button"
          aria-label="Stop"
          onClick={onClose}
          className="grid size-10 place-items-center rounded-xl hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
        >
          <CrossIcon />
        </button>
      </div>
    </dialog>
  )
}
