import { cn } from 'cn'
import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { PLACES, STROKE_MS } from '../../../../convex/lib/care'
import type { Feeling, Place } from '../../../../convex/lib/care'
import { isBig } from '../../../../convex/lib/petLooks'
import { CrossIcon, HeartIcon, PhoneIcon } from '../../ui/icons'
import { FLAT_EITHER_WAY } from '../../world/levels'
import { catSpot, standAt, stopWalking, walker } from '../../world/walker'
import type { FeatureGame } from '../feature'
import { hand, placeAt } from './hand'
import { besideBox, floorWith, kneelAt } from './kneel'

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

/** Beside its shoulder, on the side where you are, so that all of it is in reach. */
function atItsSide() {
  const { x, z, turn } = hand.at
  const right =
    (walker.x - x) * Math.cos(turn) - (walker.z - z) * Math.sin(turn)
  const way = turn + (right < 0 ? -1 : 1) * 1.35
  return { x: x + Math.sin(way), z: z + Math.cos(way) }
}

/**
 * The pet from close by. Moving the mouse over it strokes it, and so do the
 * buttons. The picture itself is the flat's, with the camera moved.
 */
export function Stroking({
  game,
  affection,
  cross,
  onAnswer,
  onClose,
}: {
  game: FeatureGame
  affection: number
  /** It has had enough, of either of you. */
  cross: boolean
  /** While the phone rings. */
  onAnswer: (() => void) | null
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
  const { look } = game.house
  const latest = useRef({ pose, onClose })
  latest.current = { pose, onClose }
  useEffect(() => {
    const element = dialog.current!
    stopWalking()
    element.showModal()
    return () => {
      hand.mouse = null
      element.close()
    }
  }, [])
  useEffect(() => {
    // It has gone from under your hand.
    if (!cross) return
    hand.mouse = null
    hand.doing.own.stroke = null
  }, [cross])
  useEffect(() => {
    if (!cross) return
    const timer = setTimeout(() => latest.current.onClose(), LEAVES_MS)
    return () => clearTimeout(timer)
  }, [cross])
  // Down to its height, unless one of you is on something.
  const kneels = !seat && (!catSpot.on || catSpot.on === 'box')
  useEffect(() => {
    if (!kneels) return
    const { box } = hand.at
    const at = kneelAt(box ? floorWith(box) : FLAT_EITHER_WAY, hand.at, {
      you: atItsSide(),
      partner: hand.partner,
      away: box ? besideBox(box) : isBig(look) ? 0.68 : 0.6,
    })
    standAt(
      at ?? {
        ...walker,
        turn: Math.atan2(catSpot.x - walker.x, catSpot.z - walker.z),
      },
    )
    latest.current.pose('kneel')
    return () => latest.current.pose(null)
  }, [kneels, look])

  const send = async (place: Place) => {
    const now = performance.now()
    if (cross || now - sentAt.current < STROKE_MS + 50) return
    sentAt.current = now
    // The mouse shows where the hand goes. A button does not.
    if (!hand.mouse) hand.doing.own.stroke = { place, at: now }
    try {
      const feels = await stroke({ place })
      const { cheeks, back } = hand.places
      if (!feels || !cheeks || !back) return
      // Beside its head, and not over its face.
      const side = cheeks.x < back.x ? -1 : 1
      const x = cheeks.x + side * hand.reach * 1.25
      setFelt((before) => ({
        feels,
        x: Math.max(40, Math.min(innerWidth - 40, x)),
        y: cheeks.y,
        count: (before?.count ?? 0) + 1,
      }))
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
      onKeyDown={({ code, repeat }) => {
        if (code === 'KeyP' && !repeat) onAnswer?.()
      }}
      onPointerLeave={() => (hand.mouse = null)}
      onPointerMove={({ clientX: x, clientY: y, target }) => {
        const { current: last } = mouse
        const isPet = target === dialog.current
        const place = isPet ? placeAt(x, y) : null
        hand.mouse = isPet && !cross ? { x, y } : null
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
        'fixed inset-0 m-0 size-full max-h-none max-w-none touch-none overflow-hidden select-none bg-transparent p-0 text-foreground outline-none backdrop:bg-transparent',
        over && 'cursor-grab',
      )}
    >
      {felt && (
        <p
          key={felt.count}
          role="status"
          className="pointer-events-none absolute grid size-12 -translate-x-1/2 -translate-y-1/2 animate-out place-items-center rounded-full bg-card fill-mode-forwards text-card-foreground opacity-100 shadow-md delay-700 duration-500 fade-out"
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
      <div className="absolute bottom-6 left-1/2 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-1 rounded-2xl bg-card p-2 max-sm:bottom-29 max-sm:w-max max-sm:justify-center text-card-foreground shadow-lg">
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
          <span className="block h-3 w-20 overflow-hidden rounded-full bg-white shadow-sm">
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
        {onAnswer && (
          <button
            type="button"
            onClick={onAnswer}
            className="flex h-10 shrink-0 items-center gap-2 press mx-1.5 rounded-xl bg-accent px-3 whitespace-nowrap text-base font-semibold text-accent-foreground focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
          >
            <PhoneIcon className="size-5 shrink-0" /> Answer the boss
          </button>
        )}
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
