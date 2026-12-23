import { useMutation, useQuery } from 'convex/react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  FURIOUS,
  HUG_OFFER_MS,
  SHOW_MS,
  angerNow,
  isSilent,
} from '../../../../convex/lib/anger'
import type { GiftId, Scene } from '../../../../convex/lib/anger'
import { PEOPLE, defaultLook } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { useNow } from '../../use-now'
import { FIXED, FLAT_LEVEL, onLanding } from '../../world/levels'
import type { Seat } from '../../world/seats'
import type { Spot } from '../../world/spot'
import { mover, solid, standAt, strike, walker } from '../../world/walker'
import type { Feature, FeatureGame } from '../feature'
import type { MoveId } from '../moves/moves'
import { HeartIcon } from '../../ui/icons'
import { landing } from './aim'
import {
  ArmsIcon,
  MasksIcon,
  PillowIcon,
  SilentIcon,
  SlamIcon,
  SofaIcon,
  StormIcon,
} from './icons'
import { Phone } from './phone'
import type { Act } from './phone'
import type { Temper } from './scene'

const AngerScene = lazy(() => import('./scene'))
const Theatre = lazy(() => import('./theatre'))

/** How long a scene is acted out, and its news stays up. */
const SCENE_MS = 4_500
const HUG_MS = 3_600
/** Everyone needs both arms for this. */
const HUGS: ReadonlyArray<string> = ['hug-over', 'hug-under']

/** Lengthways on the sofa, for one, with the head away from the pillows. */
const SOFA_BED: Seat = {
  id: 'sofa-night',
  place: 'flat',
  group: 'sofa-night',
  pose: 'lie',
  x: 1.06,
  // Out of reach of both places to sit, or the game takes it for one of them.
  z: 2.3,
  turn: Math.PI,
  y: 0.44,
  leave: [
    { x: 1.72, z: 2.75 },
    { x: 1.72, z: 1.85 },
  ],
}

type Show = Extract<Scene, { kind: 'show' }>

/** Getting angry at your partner, acting it out and making up. */
export const anger: Feature = {
  use: useAnger,
  seats: [SOFA_BED],
  items: {
    flowers: { width: 0.08, Body: gift('flowers') },
    chocolates: { width: 0.27, Body: gift('chocolates') },
  },
}

function gift(id: GiftId) {
  return lazy(async () => ({ default: (await import('./gifts')).gifts[id] }))
}

/** Only what happens while you watch. The past is not acted out again. */
function useFresh(scene: Scene | null | undefined) {
  const [fresh, setFresh] = useState<Scene | null>(null)
  const seen = useRef<string | null>(undefined)
  const latest = useRef(scene)
  latest.current = scene
  const id = scene === undefined ? undefined : (scene?.id ?? null)
  useEffect(() => {
    const before = seen.current
    seen.current = id
    if (id === undefined || before === undefined || !latest.current) return
    setFresh(latest.current)
    const timer = setTimeout(() => setFresh(null), SCENE_MS)
    return () => clearTimeout(timer)
  }, [id])
  return fresh
}

const tallness = ({ person, height }: Look) =>
  (PEOPLE.find(({ id }) => id === person)?.build === 'a' ? 5 : 0) + height

function useAnger(game: FeatureGame | null) {
  const state = useQuery(
    api.anger.current,
    game ? { householdId: game.house._id } : 'skip',
  )
  const getAngry = useMutation(api.anger.getAngry)
  const sulk = useMutation(api.anger.sulk)
  const slamDoor = useMutation(api.anger.slamDoor)
  const throwPillow = useMutation(api.anger.throwPillow)
  const pickUpPillow = useMutation(api.anger.pickUpPillow)
  const setSilent = useMutation(api.anger.setSilent)
  const show = useMutation(api.anger.show)
  const hug = useMutation(api.anger.hug)
  const saySorry = useMutation(api.anger.saySorry)
  const answerSorry = useMutation(api.anger.answerSorry)
  const buyGift = useMutation(api.anger.buyGift)
  const giveGift = useMutation(api.anger.giveGift)

  const now = useNow()
  const fresh = useFresh(state === undefined ? undefined : state?.scene)
  /** The play that is on, and one the partner would like you to see. */
  const [watching, setWatching] = useState<Show | null>(null)
  const [invited, setInvited] = useState<Show | null>(null)

  const latest = useRef(game)
  latest.current = game
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const running = timers.current
    return () => running.forEach(clearTimeout)
  }, [])
  const later = (ms: number, then: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      then()
    }, ms)
    timers.current.add(timer)
  }
  /** Lets go of a pose, unless they have moved on to something else. */
  const letGo = (...poses: Array<MoveId>) => {
    if (mover.doing && poses.includes(mover.doing.id)) strike(null)
  }

  // Your own body plays its part in what just happened.
  useEffect(() => {
    const { me, partner } = latest.current ?? {}
    if (!fresh || !me || !partner) return
    const mine = fresh.by === me._id
    if (fresh.kind === 'arms' && mine) {
      const { x, z } = partner.spot ?? walker
      if (partner.spot) walker.turn = Math.atan2(x - walker.x, z - walker.z)
      strike('arms')
      later(HUG_OFFER_MS, () => letGo('arms'))
    }
    if (fresh.kind === 'hug') {
      const stand = fresh.stands[me._id]
      if (!stand || !partner.spot) return
      standAt(stand)
      const own = me.look ?? defaultLook(latest.current!.outfit)
      const gap = tallness(own) - tallness(partner.look)
      strike(gap > 0 || (gap === 0 && !mine) ? 'hug-over' : 'hug-under')
      later(HUG_MS, () => letGo('hug-over', 'hug-under'))
    }
    if (fresh.kind === 'show' && !mine) {
      setInvited(fresh)
      later(SHOW_MS, () => setInvited((now) => (now === fresh ? null : now)))
    }
  }, [fresh])

  // Whoever wants to sit down where the other one sleeps thinks again.
  const sofaTaken =
    game?.place === 'flat' &&
    game.partner?.spot?.place === 'flat' &&
    game.partner.spot.gesture?.id === 'lie' &&
    Math.hypot(
      game.partner.spot.x - SOFA_BED.x,
      game.partner.spot.z - SOFA_BED.z,
    ) < 0.1
  const onSofa = game?.seat?.group === 'sofa'
  useEffect(() => {
    if (sofaTaken && onSofa) latest.current?.getUp()
  }, [sofaTaken, onSofa])

  if (!game || !state) return null
  const { partner, place, carrying, seat, house, me, run } = game
  const { mine, theirs, pillow } = state
  const angry = angerNow(mine, now)
  const theirAngry = angerNow(theirs, now)
  const silent = isSilent(mine, now)
  const free = game.doing.state === 'free'
  const here =
    partner?.online &&
    partner.doing.state === 'free' &&
    partner.spot?.place === place
      ? partner.spot
      : null
  const atHome = place === 'flat' && free

  const slam = async () => {
    if (!(await run(() => slamDoor()))) return
    if (carrying && carrying !== state.gift) game.carry(null)
    if (house.flat !== null)
      game.go('stairs', onLanding(house.flat, game.outfit))
  }
  const hurl = async () => {
    const from = { x: walker.x, z: walker.z }
    const to = landing({ ...from, turn: walker.turn }, here, solid(FLAT_LEVEL))
    if (here) walker.turn = Math.atan2(here.x - from.x, here.z - from.z)
    game.pose('windup')
    const thrown = await run(() => throwPillow({ from, to }))
    if (!thrown) return letGo('windup')
    later(350, () => mover.doing?.id === 'windup' && strike('throw'))
    later(900, () => letGo('throw', 'windup'))
  }
  const sleepOnSofa = () => {
    if (sofaTaken) return
    game.sit(SOFA_BED.group)
    void run(() => sulk({ how: 'sofa' }))
  }

  const acts: Array<Act | false> = [
    angry > 0 &&
      free && {
        id: 'sulk',
        label: 'Cross your arms',
        Icon: ArmsIcon,
        run: () => {
          game.pose('crossed')
          void run(() => sulk({ how: 'sulk' }))
        },
      },
    angry > 0 &&
      atHome &&
      house.flat !== null && {
        id: 'slam',
        label: 'Slam the door',
        Icon: SlamIcon,
        run: () => void slam(),
      },
    angry > 0 &&
      atHome &&
      !pillow &&
      !carrying && {
        id: 'pillow',
        label: 'Throw a pillow',
        Icon: PillowIcon,
        run: () => void hurl(),
      },
    silent
      ? {
          id: 'talk',
          label: 'Talk again',
          Icon: SilentIcon,
          run: () => {
            letGo('crossed')
            void run(() => setSilent({ silent: false }))
          },
        }
      : angry > 0 &&
        free && {
          id: 'silent',
          label: 'Stop talking',
          Icon: SilentIcon,
          run: () => void run(() => setSilent({ silent: true })),
        },
    angry > 0 &&
      atHome &&
      !sofaTaken &&
      seat?.id !== SOFA_BED.id && {
        id: 'sofa',
        label: 'Sleep on the sofa',
        Icon: SofaIcon,
        run: sleepOnSofa,
      },
  ]
  const open = acts.filter((act) => act !== false)
  const act = (id: string) => open.find((one) => one.id === id)

  const spots: Array<Spot> = []
  const [slamIt, throwIt, sleepHere] = ['slam', 'pillow', 'sofa'].map(act)
  if (slamIt) spots.push({ ...FIXED.door, ...slamIt })
  if (throwIt) spots.push({ ...FIXED.sofa, ...throwIt, id: 'throw-pillow' })
  if (sleepHere)
    spots.push({ ...FIXED.sofa, ...sleepHere, label: 'Sleep here' })
  if (seat?.id === SOFA_BED.id)
    spots.push({
      ...FIXED.sofa,
      id: 'up-sofa-night',
      x: seat.x,
      z: seat.z,
      y: 1.6,
      group: undefined,
      label: 'Get up',
      run: () => game.getUp(),
    })
  if (atHome && pillow && fresh?.kind !== 'pillow' && !seat)
    spots.push({
      id: 'pillow-floor',
      ...pillow,
      y: 0.6,
      label: 'Pick up pillow',
      run: () => void run(() => pickUpPillow()),
    })
  // Whatever you bought and put down again waits on the coffee table.
  const waiting = state.gift && carrying !== state.gift ? state.gift : null
  const theirWaiting =
    state.theirGift && partner?.spot?.carrying !== state.theirGift
      ? state.theirGift
      : null
  if (atHome && waiting && !carrying && !seat)
    spots.push({
      id: 'gift',
      x: 2.4,
      z: 2.1,
      y: 1,
      label: waiting === 'flowers' ? 'Take flowers' : 'Take chocolates',
      run: () => game.carry(waiting),
    })
  const armsOpen = here?.gesture?.id === 'arms'
  const hugging =
    fresh?.kind === 'hug' ||
    (mover.doing !== null && ['arms', ...HUGS].includes(mover.doing.id))
  if (here && free && !seat && !hugging && !isResting(here.gesture?.id)) {
    const beside = {
      group: 'partner',
      name: partner!.name,
      x: here.x,
      z: here.z,
      y: 2.05,
      reach: 1.1,
    }
    if (carrying && carrying === state.gift)
      spots.push({
        ...beside,
        id: 'give',
        label: carrying === 'flowers' ? 'Give flowers' : 'Give chocolates',
        run: async () => {
          if (await run(() => giveGift())) game.carry(null)
        },
      })
    else if (!carrying)
      spots.push({
        ...beside,
        id: 'hug',
        label: armsOpen ? 'Hug back' : 'Hug',
        run: () => void run(() => hug()),
      })
  }

  const close = () => {
    setWatching(null)
    game.close()
  }
  const watch = (scene: Show) => {
    setInvited(null)
    setWatching(scene)
    game.open()
  }
  const name = partner?.name ?? 'Someone'
  const self = { name: 'You', look: me.look ?? defaultLook(game.outfit) }
  const ownName = house.players.find(({ _id }) => _id === me._id)?.name ?? 'You'
  const temper = (level: number, quiet: boolean): Temper =>
    quiet ? 'silent' : level >= FURIOUS ? 'cloud' : null

  const sheet =
    game.isOpen &&
    (watching && partner ? (
      <Suspense>
        <Theatre
          key={watching.id}
          grudge={watching.grudge}
          you={
            watching.by === me._id
              ? { ...self, name: ownName }
              : { name, look: partner.look }
          }
          them={
            watching.by === me._id
              ? { name, look: partner.look }
              : { ...self, name: ownName }
          }
          pet={{
            name: house.petName,
            look: house.look,
            species: house.species,
          }}
          onClose={close}
        />
      </Suspense>
    ) : (
      <Phone
        partnerName={partner?.name ?? null}
        species={house.species}
        anger={angry}
        theirAnger={theirAngry}
        grudges={mine.grudges}
        sorry={mine.sorry ?? null}
        acts={open.map((one) => ({
          ...one,
          run: () => {
            close()
            one.run()
          },
        }))}
        canSaySorry={theirAngry > 0 && !theirs.sorry}
        canBuy={free && !state.gift && !carrying && place !== 'jail'}
        onAngry={() => void run(() => getAngry())}
        onShow={(grudge) => {
          setWatching({
            id: grudge.id,
            by: me._id,
            at: now,
            kind: 'show',
            grudge,
          })
          void run(() => show({ grudgeId: grudge.id }))
        }}
        onAnswer={(forgive) => void run(() => answerSorry({ forgive }))}
        onSorry={(sorry) => {
          close()
          void run(() => saySorry({ sorry }))
        }}
        onBuy={async (id) => {
          close()
          if (await run(() => buyGift({ gift: id }))) game.carry(id)
        }}
        onClose={close}
      />
    ))

  return {
    spots,
    scenes: {
      [place]: (
        <AngerScene
          place={place}
          partner={here}
          mine={temper(angry, silent)}
          theirs={temper(theirAngry, isSilent(theirs, now))}
          silent={silent && !seat && !hugging}
          scene={fresh}
          pillow={pillow}
          waiting={waiting ?? theirWaiting}
          flowers={state.flowers}
          asleep={seat?.id === SOFA_BED.id || sofaTaken}
        />
      ),
    },
    apps: [
      {
        id: 'anger',
        label: 'Anger',
        Icon: StormIcon,
        on: 'phone' as const,
        run: game.open,
      },
    ],
    icon: mine.sorry
      ? {
          label: `${name} says sorry`,
          Icon: HeartIcon,
          run: game.open,
        }
      : invited
        ? {
            label: `See what ${name} says you did`,
            Icon: MasksIcon,
            run: () => watch(invited),
            urgent: true,
          }
        : angry > 0 || theirAngry > 0
          ? {
              label: angry > 0 ? 'You are angry' : `${name} is angry`,
              Icon: StormIcon,
              run: game.open,
            }
          : null,
    sheet: sheet || null,
    notice: fresh && tell(fresh, fresh.by === me._id, name),
  }
}

const isResting = (id: string | undefined) =>
  id !== undefined && ['lie', 'sit', 'sit-phone', 'sit-text'].includes(id)

/** What just happened, in one line. Null when your own eyes are enough. */
function tell(scene: Scene, mine: boolean, name: string): string | null {
  switch (scene.kind) {
    case 'sulk':
      return mine ? null : `${name} is waiting for you to ask what is wrong`
    case 'slam':
      return mine ? null : `${name} slammed the door`
    case 'silent':
      return mine
        ? `You are not talking to ${name}`
        : `${name} is not talking to you`
    case 'sofa':
      return mine ? null : `${name} sleeps on the sofa`
    case 'pillow':
      return mine ? null : `${name} threw a pillow at you`
    case 'arms':
      return mine
        ? `Waiting for ${name} to hug you back`
        : `${name} wants a hug`
    case 'hug':
      return `You hugged ${name}`
    case 'gift':
      return mine ? `${name} likes it` : `${name} gave you ${scene.gift}`
    case 'sorry':
      return mine ? `Now wait for ${name}` : `${name} says sorry`
    case 'forgiven':
      return mine ? null : `${name} forgave you`
    case 'refused':
      return mine ? null : `${name} is not ready yet`
    case 'show':
      return mine ? null : `${name} has put on a play about you`
  }
}
