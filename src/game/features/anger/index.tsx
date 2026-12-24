import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  ARMS_LENGTH,
  FURIOUS_FROM,
  HUG_OFFER_MS,
  REPLAY_SHOWN_MS,
  angerNow,
  grudgeTitle,
  isSilent,
} from '../../../../convex/lib/anger'
import type { GiftId, Grudge, Scene } from '../../../../convex/lib/anger'
import {
  PET_FURIOUS,
  petAngerNow,
  petGrudgeTitle,
} from '../../../../convex/lib/petAnger'
import { defaultLook } from '../../../../convex/lib/look'
import { useNow } from '../../use-now'
import { SHARED_PLACES, FLAT_EITHER_WAY, onLanding } from '../../world/levels'
import type { Place } from '../../world/levels'
import { petSpot } from '../../world/pet-spot'
import type { Seat } from '../../world/seats'
import type { Spot } from '../../world/spot'
import {
  canStand,
  catSpot,
  makeMove,
  mover,
  solid,
  standAt,
  stopWalking,
  strike,
  walker,
} from '../../world/walker'
import { hand } from '../care/hand'
import { handsFree } from '../feature'
import type { Feature, FeatureGame } from '../feature'
import { isResting } from '../moves/moves'
import type { MoveId } from '../moves/moves'
import { HeartIcon } from '../../ui/icons'
import { FetchingSheet } from '../../ui/paws'
import { landing } from './aim'
import {
  ArmsIcon,
  ChocolatesIcon,
  FlowersIcon,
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
import { useHome } from '../../use-home'

const AngerScene = lazy(() => import('./scene'))
const Theatre = lazy(() => import('./theatre'))

/** How long a scene is acted out, and its news stays up. */
const SCENE_LASTS_MS = 4_500
const HUG_MS = 3_600
/** How long you shout at the pet, which stops listening much earlier. */
const SCOLDING_LASTS_MS = 3_800
/** By then the other browser has shown that they hug you too. */
const PARTNER_SHOWS_HUG_AFTER_MS = 1_500
/** By then their open arms have arrived here too. */
const PARTNER_POSE_ARRIVES_MS = 2_000
/** How long someone looks at their gift. */
const LOOKS_AT_GIFT_MS = 2_500
/** Whatever happened before this is no news, however slow the connection was. */
const STILL_NEWS_MS = 60_000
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

const PRESENT = {
  hint: 'Give them to your partner in person.',
  putBack: 'Put it down',
}

/** Getting angry at your partner, acting it out and making up. */
export const anger: Feature = {
  use: useAnger,
  seats: [SOFA_BED],
  items: {
    flowers: {
      name: 'Flowers',
      ...PRESENT,
      Icon: FlowersIcon,
      width: 0.08,
      Body: gift('flowers'),
    },
    chocolates: {
      name: 'Chocolates',
      ...PRESENT,
      Icon: ChocolatesIcon,
      width: 0.27,
      Body: gift('chocolates'),
    },
  },
}

function gift(id: GiftId) {
  return lazy(async () => ({ default: (await import('./gifts')).gifts[id] }))
}

/** Only what happens while you watch. The past is not acted out again. */
function useFresh<News extends { id: string; at: number }>(
  news: News | null | undefined,
) {
  const [fresh, setFresh] = useState<News | null>(null)
  const seen = useRef<string | null>(undefined)
  const latest = useRef(news)
  latest.current = news
  const id = news === undefined ? undefined : (news?.id ?? null)
  useEffect(() => {
    const before = seen.current
    seen.current = id
    const now = latest.current
    if (id === undefined || before === undefined || !now) return
    if (Date.now() - now.at > STILL_NEWS_MS) return
    setFresh(now)
    const timer = setTimeout(() => setFresh(null), SCENE_LASTS_MS)
    return () => {
      clearTimeout(timer)
      setFresh(null)
    }
  }, [id])
  return fresh
}

/** A spot that comes along with you for as long as the partner is in reach. */
function between(
  there: { x: number; z: number },
  rest: Omit<Spot, 'x' | 'z'>,
): Spot {
  const near = () =>
    Math.hypot(walker.x - there.x, walker.z - there.z) < ARMS_LENGTH - 0.1
  return {
    ...rest,
    get x() {
      return near() ? walker.x : there.x
    },
    get z() {
      return near() ? walker.z : there.z
    },
  }
}

function useAnger(game: FeatureGame | null) {
  const state = useHome(
    'anger',
    game ? { householdId: game.house._id } : 'skip',
  )
  const getAngry = useMutation(api.anger.getAngry)
  const actOutAtPet = useMutation(api.anger.actOutAtPet)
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
  const newGrudge = useFresh(
    state === undefined ? undefined : (state?.mine.grudges.at(-1) ?? null),
  )
  const theirNewGrudge = useFresh(
    state === undefined ? undefined : state?.theirGrudge,
  )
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
    return timer
  }
  /** Lets go of a pose, unless they have moved on to something else. */
  const letGo = (...poses: Array<MoveId>) => {
    if (mover.doing && poses.includes(mover.doing.id)) strike(null)
  }
  /** Holds a pose for a while. One struck again later has its own while. */
  const holdFor = (ms: number, pose: MoveId, then?: () => void) => {
    strike(pose)
    const held = mover.doing?.count
    later(ms, () => {
      if (mover.doing?.id !== pose || mover.doing.count !== held) return
      strike(null)
      then?.()
    })
  }
  // A new flatmate knows nothing of the old one's plays, and a closed theatre
  // does not open again by itself.
  const partnerId = game?.house.players.find(
    ({ _id }) => _id !== game.me._id,
  )?._id
  const isOpen = game?.isOpen
  useEffect(() => {
    setInvited(null)
    setWatching(null)
  }, [partnerId])
  useEffect(() => {
    if (!isOpen) setWatching(null)
  }, [isOpen])

  // Your own body plays its part in what just happened.
  useEffect(() => {
    const { me, partner } = latest.current ?? {}
    if (!fresh || !me || !partner) return
    const mine = fresh.by === me._id
    if (fresh.kind === 'arms' && mine) {
      const { x, z } = partner.spot ?? walker
      if (partner.spot) walker.turn = Math.atan2(x - walker.x, z - walker.z)
      // Or the key that brought you here would take it back again.
      stopWalking()
      holdFor(HUG_OFFER_MS, 'arms', () => {
        offering.current = false
      })
      offering.current = true
      setWalkedOff(false)
    }
    if (fresh.kind === 'hug') {
      offering.current = false
      stopWalking()
      const stand = fresh.stands[me._id]
      if (!stand || !partner.spot) return
      const from = { x: walker.x, z: walker.z }
      // As close as the wall behind you allows.
      const share = [0, 0.25, 0.5, 0.75].find((part) =>
        canStand(
          stand.x + (from.x - stand.x) * part,
          stand.z + (from.z - stand.z) * part,
        ),
      )
      const { x, z } = share === undefined ? from : stand
      standAt({
        x: x + (from.x - x) * (share ?? 0),
        z: z + (from.z - z) * (share ?? 0),
        turn: stand.turn,
      })
      const own = me.look ?? defaultLook(latest.current!.outfit)
      const gap = own.height - partner.look.height
      holdFor(
        HUG_MS,
        gap > 0 || (gap === 0 && !mine) ? 'hug-over' : 'hug-under',
        () => mine && stepBack(),
      )
      setHugSeen(false)
      const timer = later(PARTNER_SHOWS_HUG_AFTER_MS, () => setHugSeen(true))
      return () => clearTimeout(timer)
    }
    if (fresh.kind === 'gift' && !mine) {
      const { carrying, seat, carry } = latest.current!
      if (carrying || seat) return
      carry(fresh.gift)
      later(LOOKS_AT_GIFT_MS, () => {
        if (latest.current?.carrying !== fresh.gift) return
        latest.current.carry(null)
        makeMove('cheer')
      })
    }
    if (fresh.kind === 'show' && !mine) {
      setInvited(fresh)
      later(REPLAY_SHOWN_MS, () =>
        setInvited((now) => (now === fresh ? null : now)),
      )
    }
  }, [fresh])

  /** Your arms are open, and whether you walked off before they answered. */
  const offering = useRef(false)
  const [walkedOff, setWalkedOff] = useState(false)
  useEffect(() => {
    if (!offering.current || mover.doing?.id === 'arms') return
    offering.current = false
    setWalkedOff(true)
    later(SCENE_LASTS_MS, () => setWalkedOff(false))
  }, [now])

  // A hug takes two: when they walk off, you are not left holding the air.
  const [hugSeen, setHugSeen] = useState(false)
  const theyHug = HUGS.includes(game?.partner?.spot?.gesture?.id ?? '')
  useEffect(() => {
    if (!hugSeen || theyHug || !HUGS.includes(mover.doing?.id ?? '')) return
    strike(null)
    if (fresh?.by === latest.current?.me._id) stepBack()
  }, [hugSeen, theyHug])
  /** A small step, so that nobody talks into the other one's nose. */
  const stepBack = (steps = 8) => {
    const x = walker.x - Math.sin(walker.turn) * 0.04
    const z = walker.z - Math.cos(walker.turn) * 0.04
    if (!steps || walker.walking || mover.doing || !canStand(x, z)) return
    Object.assign(walker, { x, z })
    later(20, () => stepBack(steps - 1))
  }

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
  const sayTaken = () =>
    void latest.current?.run(() =>
      Promise.reject(
        new ConvexError(`${latest.current?.partner?.name} is asleep there.`),
      ),
    )
  useEffect(() => {
    if (!sofaTaken || !onSofa) return
    latest.current?.getUp()
    sayTaken()
  }, [sofaTaken, onSofa])

  const atPet = state ? petAngerNow(state.atPet, now) : 0
  const theirsAtPet = state ? petAngerNow(state.theirsAtPet, now) : 0
  const [glares, theyGlare] = [atPet > 0, theirsAtPet > 0]
  useEffect(() => {
    hand.angry = { own: glares, partner: theyGlare }
    return () => {
      hand.angry = { own: false, partner: false }
    }
  }, [glares, theyGlare])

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
      // The slam is all there is to hear.
      game.go('stairs', onLanding(house.flat, game.outfit), 'silently')
  }
  const hurl = async () => {
    const from = { x: walker.x, z: walker.z }
    const to = landing(
      { ...from, turn: walker.turn },
      here,
      solid(FLAT_EITHER_WAY),
    )
    if (here) walker.turn = Math.atan2(here.x - from.x, here.z - from.z)
    game.pose('windup')
    const thrown = await run(() => throwPillow({ from, to }))
    if (!thrown) return letGo('windup')
    later(350, () => mover.doing?.id === 'windup' && strike('throw'))
    later(900, () => letGo('throw', 'windup'))
  }
  const sleepOnSofa = () => {
    if (sofaTaken) return sayTaken()
    game.sit(SOFA_BED.group)
    void run(() => sulk({ how: 'sofa' }))
  }

  const { petName } = house
  /** Its back, or its face, depending on what you do to it. */
  const turnToPet = (away: boolean) => {
    stopWalking()
    const [x, z] = [catSpot.x - walker.x, catSpot.z - walker.z]
    walker.turn = away ? Math.atan2(-x, -z) : Math.atan2(x, z)
  }
  const petIsHere = atHome && (!game.petAt || game.petAt.at === 'flat')
  const scold = async () => {
    turnToPet(false)
    holdFor(SCOLDING_LASTS_MS, 'argue')
    if (!(await run(() => actOutAtPet({ how: 'scold' })))) letGo('argue')
  }
  const petActs: Array<Act> =
    atPet > 0 && free && !seat && handsFree(carrying)
      ? [
          ...(petIsHere
            ? [
                {
                  id: 'scold',
                  label: `Tell ${petName} off`,
                  Icon: StormIcon,
                  run: () => void scold(),
                },
              ]
            : []),
          {
            id: 'sulk-pet',
            label: petIsHere ? 'Turn your back' : 'Cross your arms',
            Icon: ArmsIcon,
            run: () => {
              if (petIsHere) turnToPet(true)
              game.pose('crossed')
              void run(() => actOutAtPet({ how: 'sulk' }))
            },
          },
        ]
      : []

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
  const tellOff = petActs.find(({ id }) => id === 'scold')
  if (tellOff)
    spots.push(
      petSpot(petName, { id: 'scold', label: 'Tell off', run: tellOff.run }),
    )
  const [slamIt, throwIt, sleepHere] = ['slam', 'pillow', 'sofa'].map(act)
  if (slamIt) spots.push({ ...SHARED_PLACES.door, ...slamIt })
  if (throwIt)
    spots.push({ ...SHARED_PLACES.sofa, ...throwIt, id: 'throw-pillow' })
  if (sleepHere)
    spots.push({ ...SHARED_PLACES.sofa, ...sleepHere, label: 'Sleep here' })
  if (seat?.id === SOFA_BED.id)
    spots.push({
      ...SHARED_PLACES.sofa,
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
  const hugging = HUGS.includes(mover.doing?.id ?? '')
  // Yours are open already. Theirs may be too.
  const waits = mover.doing?.id === 'arms' && !armsOpen
  if (here && free && !hugging && !waits && !isResting(here.gesture?.id)) {
    const beside = { group: 'partner', name: partner!.name, y: 2.05 }
    if (carrying && carrying === state.gift && !seat)
      spots.push(
        between(here, {
          ...beside,
          id: 'give',
          label: carrying === 'flowers' ? 'Give flowers' : 'Give chocolates',
          run: async () => {
            if (await run(() => giveGift())) game.carry(null)
          },
        }),
      )
    // They stand there with open arms, so this goes before everything else.
    if (armsOpen)
      spots.push(
        between(here, {
          ...beside,
          id: 'hug',
          label: 'Hug back',
          run: () => {
            if (carrying) game.carry(null)
            void run(() => hug())
          },
        }),
      )
    else if (handsFree(carrying) && !seat)
      spots.push({
        ...beside,
        id: 'hug',
        x: here.x,
        z: here.z,
        reach: 1.1,
        label: 'Hug',
        run: () => {
          if (carrying) game.carry(null)
          void run(() => hug())
        },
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
  const temper = (level: number, quiet: boolean, pet: number): Temper =>
    quiet
      ? 'silent'
      : level >= FURIOUS_FROM || pet >= PET_FURIOUS
        ? 'cloud'
        : null
  const lastFromPet = state.atPet.grudges.at(-1)
  /** It has done something so nice that there is nothing left to be angry about. */
  const melted =
    state.atPet.at > 0 &&
    state.atPet.level === 0 &&
    now - state.atPet.at < SCENE_LASTS_MS

  const sheet =
    game.isOpen &&
    (watching && partner ? (
      <Suspense fallback={<FetchingSheet />}>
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
          onSorry={
            watching.by !== me._id && theirAngry > 0 && !theirs.sorry
              ? () => setWatching(null)
              : undefined
          }
          onClose={close}
        />
      </Suspense>
    ) : (
      <Phone
        partnerName={partner?.name ?? null}
        pet={{
          name: petName,
          anger: atPet,
          grudges: state.atPet.grudges,
          acts: petActs.map((one) => ({
            ...one,
            run: () => {
              close()
              one.run()
            },
          })),
        }}
        species={house.species}
        anger={angry}
        theirAnger={theirAngry}
        grudges={mine.grudges}
        yours={theirAngry > 0 ? state.theirGrudge : null}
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
          mine={temper(angry, silent, atPet)}
          theirs={temper(theirAngry, isSilent(theirs, now), theirsAtPet)}
          silent={silent && !seat && !hugging}
          scene={fresh}
          pillow={pillow}
          waiting={waiting ?? theirWaiting}
          // Not in two places at once.
          flowers={
            state.flowers &&
            !(fresh?.kind === 'gift' && fresh.gift === 'flowers')
          }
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
        group: 'together' as const,
        run: game.open,
      },
    ],
    icon: mine.sorry
      ? {
          label: `Answer ${name}`,
          detail: 'They said sorry.',
          Icon: HeartIcon,
          leads: true,
          run: game.open,
        }
      : invited
        ? {
            label: `Watch ${name}`,
            detail: 'They act out what you did.',
            Icon: MasksIcon,
            run: () => watch(invited),
            urgent: true,
          }
        : angry > 0
          ? {
              label: `You are angry at ${name}`,
              detail: 'Let it out, or forgive them.',
              Icon: StormIcon,
              run: game.open,
            }
          : atPet > 0 && lastFromPet
            ? {
                label: `You are angry at ${petName}`,
                detail: petGrudgeTitle(
                  lastFromPet,
                  house.species,
                  partner?.name,
                ),
                Icon: StormIcon,
                run: game.open,
              }
            : null,
    mood:
      theirAngry > 0
        ? {
            text: isSilent(theirs, now) ? 'Not talking' : 'Angry',
            run: game.open,
          }
        : theirsAtPet > 0
          ? { text: `Angry at ${petName}`, run: game.open }
          : null,
    sheet: sheet || null,
    notice:
      (walkedOff && `You walked off, so ${name} cannot hug you back`) ||
      // They have thought better of it.
      (fresh &&
        !(
          fresh.kind === 'arms' &&
          fresh.by !== me._id &&
          !armsOpen &&
          now - fresh.at > PARTNER_POSE_ARRIVES_MS
        ) &&
        tell(
          fresh,
          fresh.by === me._id,
          name,
          free || game.doing.state === 'asleep' ? place : null,
          petName,
        )) ||
      (melted && `Nobody stays angry at ${petName}. You forgot why.`) ||
      (newGrudge && accuse(newGrudge, house.species, name)) ||
      (theirNewGrudge && blame(theirNewGrudge, house.species, name)),
  }
}

/** Already told by the scene that came with it. */
const TOLD_BY_SCENE: ReadonlyArray<Grudge['kind']> = ['slam', 'pillow']

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1)

/** What the partner just did to you. */
const accuse = (grudge: Grudge, species: string, name: string) =>
  grudge.kind === 'nothing' || TOLD_BY_SCENE.includes(grudge.kind)
    ? null
    : `${name} ${lowerFirst(grudgeTitle(grudge, species))}`

/** What you just did to them. */
const blame = (grudge: Grudge, species: string, name: string) =>
  TOLD_BY_SCENE.includes(grudge.kind)
    ? null
    : `${name} is angry. ${grudgeTitle(grudge, species, 'culprit')}`

/** What just happened, in one line. Null when your own eyes are enough. */
function tell(
  scene: Scene,
  mine: boolean,
  name: string,
  /** Where you are, unless you are too busy to notice. */
  place: Place | null,
  petName: string,
): string | null {
  switch (scene.kind) {
    case 'sulk':
      return mine ? null : `${name} is waiting for you to ask what is wrong`
    case 'slam':
      return mine || (place !== 'flat' && place !== 'stairs')
        ? null
        : `${name} slammed the door`
    case 'silent':
      return mine
        ? `You are not talking to ${name}`
        : `${name} is not talking to you`
    case 'sofa':
      return mine ? null : `${name} sleeps on the sofa`
    case 'pillow':
      return mine || place !== 'flat' ? null : `${name} threw a pillow at you`
    case 'arms':
      return mine
        ? `Stand still until ${name} hugs you back`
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
    case 'scold':
      return mine
        ? `${petName} looked at you, and then at the wall`
        : `${name} told ${petName} off`
  }
}
