import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  SALAD_HEALS,
  SALAD_HURTS,
  saladKills,
} from '../../../../convex/lib/death'
import type { Cause, SaladStage } from '../../../../convex/lib/death'
import type { Look } from '../../../../convex/lib/look'
import { Fetching } from '../../ui/paws'
import { Sheet } from '../../ui/sheet'
import { hospitalLines, sceneOf } from './scenes'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

const Theatre = lazy(() => import('./theatre'))
const Ward = lazy(() => import('./ward'))
/** How long each line in the hospital stays. */
const LINE_MS = 9_000

const narrow = 'w-[min(380px,calc(100vw-2rem))]'
const left = new Intl.DateTimeFormat('en-GB', {
  minute: 'numeric',
  second: '2-digit',
  timeZone: 'UTC',
})

type Actor = { name: string; look: Look }

/**
 * While you are dead or in hospital, and once more when you are back: first how
 * it happened, and then the room where you wake up.
 */
export function Afterlife({
  cause,
  them,
  you,
  pet,
  deaths,
  saved,
  msLeft,
  bill,
  onUp,
}: {
  /** Null when nobody here remembers, because you died in another flat. */
  cause: Cause | null
  /** Whoever caused it, and their partner. */
  them: Actor
  you: Actor | null
  pet: { name: string; look: string; atGrandmas: boolean }
  deaths: number
  /** Somebody called in time. Then nobody died, and you lie there alone. */
  saved: { by: 'you' | 'partner' | 'neighbours'; visitor: Actor | null } | null
  /** Null once you are back. */
  msLeft: number | null
  bill: number
  onUp: () => void
}) {
  const [line, setLine] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  /** Counts the performances. */
  const [night, setNight] = useState(0)
  const scene = useMemo(
    () => cause && sceneOf(cause, { them: them.name, you: you?.name ?? null }),
    [cause, them.name, you?.name],
  )
  const isWaiting = msLeft !== null
  // Nobody has to see how it happened if they were there for all of it.
  const inWard = over || !scene || saved !== null
  const said = useLines(
    inWard,
    hospitalLines({
      isAwake: !isWaiting,
      isAlone: !you,
      saved: saved && { by: saved.by, name: saved.visitor?.name ?? null },
    }),
  )
  const facts: Array<ReactNode> = [
    isWaiting && pet.atGrandmas && `${pet.name} is with grandma.`,
    !isWaiting && bill > 0 && `The hospital took ${formatMoney(bill)}.`,
    !saved && deaths > 1 && `Death number ${deaths}.`,
  ].filter(Boolean)
  return (
    <Sheet
      title={
        !isWaiting
          ? saved
            ? 'You can go home'
            : 'Alive again'
          : saved
            ? 'You are in hospital'
            : you
              ? 'You are both dead'
              : 'You are dead'
      }
      className="w-[min(56rem,calc(100vw-2rem))] outline-none backdrop:bg-black/75"
      aside={
        isWaiting && (
          <p role="timer" className="font-semibold tabular-nums">
            {msLeft > 0
              ? `${saved ? 'Home' : 'Back'} in ${left.format(msLeft)}`
              : `${saved ? 'Home' : 'Back'} any moment now`}
          </p>
        )
      }
    >
      <div className="relative aspect-video max-h-[calc(100dvh-13rem)] w-full overflow-hidden rounded-xl bg-[#2a2c2b]">
        <Suspense fallback={<Fetching className="h-full text-white" />}>
          {inWard ? (
            <Ward
              patients={[them, ...(you && !saved ? [you] : [])].map(
                ({ look }) => ({
                  look,
                  heart: saved || !isWaiting ? 'beats' : 'still',
                }),
              )}
              visitor={saved?.visitor?.look ?? null}
              awake={!isWaiting}
            />
          ) : (
            <Theatre
              key={night}
              scene={scene}
              looks={{ them: them.look, you: (you ?? them).look }}
              pet={pet.look}
              onLine={setLine}
              onOver={() => setOver(true)}
            />
          )}
        </Suspense>
      </div>
      <p
        role="status"
        className="mt-4 min-h-7 text-lg font-medium text-balance"
      >
        {inWard ? said : line}
      </p>
      <div className="mt-2 flex min-h-11 flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-muted-foreground">
          {facts.join(' ')}
        </p>
        {over && !saved && (
          <Button
            variant="outline"
            className="h-11 px-4 text-base"
            onClick={() => {
              setOver(false)
              setLine(null)
              setNight((nights) => nights + 1)
            }}
          >
            Watch again
          </Button>
        )}
        {!isWaiting && (
          <Button className="h-11 px-4 text-base" onClick={onUp}>
            Go home
          </Button>
        )}
      </div>
    </Sheet>
  )
}

/** One line after the other, from the first one whenever they change. */
function useLines(isOn: boolean, lines: ReadonlyArray<string>) {
  const [index, setIndex] = useState(0)
  const all = lines.join()
  useEffect(() => {
    setIndex(0)
    if (!isOn) return
    const timer = setInterval(() => setIndex((now) => now + 1), LINE_MS)
    return () => clearInterval(timer)
  }, [isOn, all])
  return lines[index % lines.length]
}

export function SaladSheet({
  stage,
  health,
  warned,
  onEat,
  onBin,
  onClose,
}: {
  stage: Exclude<SaladStage, 'none'>
  health: number
  /** Their stomach has already said something about this bowl. */
  warned: boolean
  onEat: () => void
  onBin: () => void
  onClose: () => void
}) {
  const kills = saladKills(stage, health)
  const last = kills && warned
  return (
    <Sheet title="Grandma’s potato salad" className={narrow} onClose={onClose}>
      <div className="grid gap-4">
        <p>
          {last
            ? 'Your stomach said no. Out loud. Unless somebody calls an ambulance, this kills you, and your partner never lets you go alone.'
            : stage === 'fresh'
              ? `She made it today. Health +${SALAD_HEALS}.`
              : stage === 'smelly'
                ? kills
                  ? 'It smells like a swimming pool, and you feel weak already.'
                  : `It smells like a swimming pool. Health −${SALAD_HURTS}.`
                : 'It moved.'}
        </p>
        <div className="grid gap-2">
          <Button
            variant={
              last ? 'destructive' : stage === 'fresh' ? 'default' : 'outline'
            }
            className="h-12 text-base"
            onClick={onEat}
          >
            {last ? 'Eat it anyway' : 'Eat it'}
          </Button>
          <Button
            variant={stage === 'fresh' ? 'outline' : 'default'}
            className="h-12 text-base"
            onClick={onBin}
          >
            Throw it away
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

export function HealthSheet({
  health,
  onClose,
}: {
  health: number
  onClose: () => void
}) {
  return (
    <Sheet title="Health" className={narrow} onClose={onClose}>
      <div className="grid gap-4">
        <div className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
          <div
            role="meter"
            aria-label="Health"
            aria-valuenow={health}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-3.5 overflow-hidden rounded-full bg-white shadow-sm"
          >
            <div
              className="h-full origin-left bg-destructive"
              style={{ transform: `scaleX(${health / 100})` }}
            />
          </div>
          <span className="font-semibold tabular-nums">{health}%</span>
        </div>
        <p className="text-sm">
          Sleep, eat potato salad on the day it was made, or let your partner
          look after you.
        </p>
      </div>
    </Sheet>
  )
}
