import { cn } from 'cn'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Result } from '../../../../convex/lib/settle'
import type { Look } from '../../../../convex/lib/look'
import { card } from '../../ui/hud'
import type { House } from '../../types'
import { stopWalking } from '../../world/walker'
import { handsOf } from './colors'
import { Coin, Die, Hand, Treat } from './drawings'
import type { HandColors, HandShape } from './drawings'
import { flip, lost, rattle, thump, won } from './sound'
import { PICK_NAMES, answer, question } from './words'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Three times up and down, and out they come. */
const BEAT_MS = 460
const BEATS = 3
const COUNT = ['Rock', 'Paper', 'Scissors'] as const
/** How long the end of it stays, to be proud of or to argue with. */
const SHOWN_MS = 3_200
const TIE_MS = 1_900

type Player = { id: Result['by']; name: string; look: Look }

/** Acts out a round that is over, the same for both of them. */
export default function Show({
  result,
  house,
  you,
  partner,
  onCount,
  onShown,
  onDone,
}: {
  result: Result
  house: House
  you: Player
  partner: Player
  /** The fists go up. */
  onCount: () => void
  /** Now everybody can see how it ended. */
  onShown: () => void
  onDone: () => void
}) {
  const [beat, setBeat] = useState(() => (calm() ? BEATS : 0))
  const shown = beat >= BEATS
  const { way, job, loser, picks } = result
  const latest = useRef({ onCount, onShown, onDone })
  latest.current = { onCount, onShown, onDone }

  useEffect(() => {
    stopWalking()
    latest.current.onCount()
  }, [])
  useEffect(() => {
    if (shown) return
    if (way === 'hands') thump()
    if (way === 'coin' && beat === 0) flip()
    const timer = setTimeout(() => setBeat(beat + 1), BEAT_MS)
    return () => clearTimeout(timer)
  }, [beat, shown, way])
  useEffect(() => {
    if (!shown) return
    latest.current.onShown()
    if (!loser) thump()
    else if (loser === you.id) lost()
    else won()
    const timer = setTimeout(
      () => latest.current.onDone(),
      loser ? SHOWN_MS : TIE_MS,
    )
    return () => clearTimeout(timer)
  }, [shown, loser, you.id])
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (shown && event.key === 'Escape') latest.current.onDone()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [shown])

  const colors = useMemo(
    () => ({
      [you.id]: handsOf(you.look),
      [partner.id]: handsOf(partner.look),
    }),
    [you, partner],
  )
  const both = [you, partner].map((player) => ({
    player,
    colors: colors[player.id],
    pick: picks[player.id],
    won: shown && loser !== undefined && loser !== player.id,
    label: player === you ? 'You' : player.name,
  }))
  const caller = result.by === you.id ? partner : you

  return (
    <section
      aria-label={question(job, house.petName)}
      className={cn(
        card,
        'absolute bottom-6 left-1/2 z-30 grid w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 justify-items-center gap-1 overflow-hidden px-5 pt-4 pb-5',
      )}
    >
      <h2 className="text-lg font-semibold">{question(job, house.petName)}</h2>
      {way === 'hands' && (
        <div className="-mx-5 flex w-[calc(100%+2.5rem)] justify-between">
          {both.map(({ player, colors, pick, won, label }, index) => (
            <Side key={player.id} label={label} won={won}>
              <Pumping on={!shown}>
                <Hand
                  shape={shown ? (pick as HandShape) : 'rock'}
                  {...colors}
                  className={cn('h-36 w-auto', index === 1 && '-scale-x-100')}
                />
              </Pumping>
            </Side>
          ))}
        </div>
      )}
      {way === 'dice' && (
        <div className="flex gap-12 pt-2">
          {both.map(({ player, colors, pick, won, label }) => (
            <Side key={player.id} label={label} won={won}>
              <Tumbling on={!shown} value={Number(pick)} color={colors.skin} />
            </Side>
          ))}
        </div>
      )}
      {way === 'coin' && (
        <div className="grid justify-items-center gap-2 pt-2">
          <Spinning
            on={!shown}
            landed={result.landed === 'tails' ? 'tails' : 'heads'}
            house={house}
          />
          <p className="text-[0.9375rem] font-semibold">
            {caller === you ? 'You' : caller.name} called{' '}
            {PICK_NAMES[picks[caller.id]]?.toLowerCase()}
          </p>
        </div>
      )}
      {way === 'guess' && (
        <Fists
          open={shown}
          hidden={picks[result.by]}
          guessed={picks[caller.id]}
          who={caller === you ? 'You' : caller.name}
          colors={colors[result.by]}
          species={house.species}
        />
      )}
      <p
        role="status"
        className={cn(
          'grid min-h-9 place-items-center text-center text-xl font-semibold',
          shown && loser === you.id && 'text-destructive',
        )}
      >
        {!shown
          ? way === 'hands' && COUNT[beat]
          : loser
            ? answer(job, house.petName, loser === you.id ? null : partner.name)
            : 'A tie. Again!'}
      </p>
    </section>
  )
}

function Side({
  label,
  won,
  children,
}: {
  label: string
  won: boolean
  children: ReactNode
}) {
  return (
    <figure className="grid justify-items-center gap-1.5">
      {children}
      <figcaption
        className={cn(
          'max-w-40 truncate rounded-lg px-2.5 py-0.5 text-[0.9375rem] font-semibold',
          won && 'bg-accent text-accent-foreground',
        )}
      >
        {label}
      </figcaption>
    </figure>
  )
}

/** Runs an animation for as long as it is `on`, and never for the easily dizzy. */
function useMotion(
  on: boolean,
  frames: Array<Keyframe>,
  timing: KeyframeAnimationOptions,
) {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!on || calm()) return
    const running = element.current?.animate(frames, timing)
    return () => running?.cancel()
    // The frames are the same every time.
  }, [on])
  return element
}

function Pumping({ on, children }: { on: boolean; children: ReactNode }) {
  const element = useMotion(
    on,
    [
      { transform: 'translateY(6%)', easing: 'ease-out' },
      { transform: 'translateY(-24%)', easing: 'ease-in' },
      { transform: 'translateY(6%)' },
    ],
    { duration: BEAT_MS, iterations: BEATS },
  )
  return <div ref={element}>{children}</div>
}

function Tumbling({
  on,
  value,
  color,
}: {
  on: boolean
  value: number
  color: string
}) {
  const [face, setFace] = useState(value)
  useEffect(() => {
    if (!on) return setFace(value)
    const timer = setInterval(() => {
      rattle()
      setFace((now) => (now % 6) + 1)
    }, 90)
    return () => clearInterval(timer)
  }, [on, value])
  const element = useMotion(
    on,
    [
      { transform: 'translateY(-40%) rotate(-300deg)', easing: 'ease-in' },
      { transform: 'translateY(0) rotate(-120deg)', easing: 'ease-out' },
      { transform: 'translateY(-22%) rotate(-50deg)', easing: 'ease-in' },
      { transform: 'translateY(0) rotate(0deg)' },
    ],
    { duration: BEAT_MS * BEATS },
  )
  return (
    <div ref={element}>
      <Die value={on ? face : value} color={color} className="size-26" />
    </div>
  )
}

function Spinning({
  on,
  landed,
  house,
}: {
  on: boolean
  landed: 'heads' | 'tails'
  house: House
}) {
  const element = useMotion(
    on,
    [
      { transform: 'translateY(0) rotateX(0deg)', easing: 'ease-out' },
      { transform: 'translateY(-26%) rotateX(1080deg)', easing: 'ease-in' },
      { transform: 'translateY(0) rotateX(2160deg)' },
    ],
    { duration: BEAT_MS * BEATS },
  )
  const other = landed === 'heads' ? 'tails' : 'heads'
  return (
    <div className="perspective-midrange">
      <div ref={element} className="relative size-32 transform-3d">
        {[landed, other].map((side, index) => (
          <Coin
            key={side}
            side={side === 'tails' ? 'tails' : 'heads'}
            look={house.look}
            species={house.species}
            className={cn(
              'absolute inset-0 size-full backface-hidden',
              index === 1 && 'rotate-x-180',
            )}
          />
        ))}
      </div>
    </div>
  )
}

/** Left and right are the same for both of them: as you see them. */
function Fists({
  open,
  hidden,
  guessed,
  who,
  colors,
  species,
}: {
  open: boolean
  hidden: string
  guessed: string
  who: string
  colors: HandColors
  species: string
}) {
  const element = useMotion(
    !open,
    [-1, 1, -1, 1, 0].map((way) => ({
      transform: `translateX(${way * 2}%)`,
    })),
    { duration: BEAT_MS, iterations: BEATS },
  )
  return (
    <div ref={element} className="flex gap-10">
      {['left', 'right'].map((side) => (
        <Side
          key={side}
          label={side === guessed ? who : ' '}
          won={open && side === guessed && hidden === guessed}
        >
          <Hand
            shape={open ? 'paper' : 'rock'}
            {...colors}
            inPalm={open && side === hidden && <Treat species={species} />}
            className={cn(
              'h-32 w-auto -rotate-90',
              // The thumbs look at each other.
              side === 'right' ? 'scale-y-100' : '-scale-y-100',
            )}
          />
        </Side>
      ))}
    </div>
  )
}
