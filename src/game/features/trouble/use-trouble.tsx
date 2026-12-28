import { ownerName } from './owner'
import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '~/lib/api'
import { FOLK } from '../../../../convex/lib/people'
import { NOTHING, isAtRack, kindOf } from '../../../../convex/lib/rental'
import type { Trouble } from '../../../../convex/lib/trouble'
import { knock } from '../../sound'
import { FRONT_DOOR, JOBS } from '../../outdoors/places'
import { besideTracks } from '../../outdoors/rails'
import { SHARED_PLACES, beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { canStand, mover, useRide, walker } from '../../world/walker'
import { handsFree } from '../feature'
import type { Additions, FeatureGame, MapPin } from '../feature'
import { behindRegular } from '../friday/places'
import { ARRIVAL } from '../heidepark/layout'
import { bodyOf } from '../people/folk'
import { BellIcon, BikeIcon, DropIcon, MessageIcon, WalletIcon } from './icons'
import {
  BIKE,
  CALLER,
  CLUE_SPOTS,
  HALF_BIKE_M,
  PARCEL_SPOT,
  PUDDLE_SPOTS,
  RACK,
  WALLETS,
  before,
  whereStolen,
} from './places'
import type { Stand } from './places'
import type { BikeNews, Choices } from './sheets'
import { BoxIcon, SearchIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const BikeSheet = onDemand(async () => (await import('./sheets')).BikeSheet)
const LockSheet = onDemand(async () => (await import('./sheets')).LockSheet)
const TroubleSheet = onDemand(
  async () => (await import('./sheets')).TroubleSheet,
)

const InTown = lazy(async () => ({ default: (await import('./scene')).InTown }))
const Leak = lazy(async () => ({ default: (await import('./scene')).Leak }))
const Caretaker = lazy(async () => ({
  default: (await import('./scene')).Caretaker,
}))
const StrangeParcel = lazy(async () => ({
  default: (await import('./scene')).StrangeParcel,
}))

export const parcelFor = (owner: string) => `trouble-parcel-${owner}`
const isParcel = (item: string | null) => /^trouble-parcel/.test(item ?? '')
const LOCK = 'lock'

const SAID_MS = 7_000
const VALVE_MS = 1_500
const MOP_MS = 2_500
const LOCKS_BIKE_WITHIN_M = 4
const SAVE_BIKE_EVERY_M = 20

const at = <T,>(spots: Record<string, T>, id: string): T | undefined =>
  spots[id]
const away = (one: { x: number; z: number }, two: { x: number; z: number }) =>
  Math.hypot(one.x - two.x, one.z - two.z)

const standBeside = (you: Stand): Stand => {
  const { x, z } = beside(you, 1)
  return { x, z, turn: you.turn }
}

const isCrowded = (to: { x: number; z: number }) =>
  [FRONT_DOOR, ...Object.values(JOBS)].some((one) => away(one, to) < 32)
const LOW = -5

function useSaid(said: { text: string; at: number } | null | undefined) {
  const [text, setText] = useState<string | null>(null)
  const seen = useRef<number>(undefined)
  useEffect(() => {
    if (said === undefined) {
      seen.current = undefined
      setText(null)
      return
    }
    const before = seen.current
    seen.current = said?.at ?? 0
    if (before === undefined || !said || said.at === before) return
    setText(said.text)
  }, [said?.at, said === undefined])
  useEffect(() => {
    if (!text) return
    const timer = setTimeout(() => setText(null), SAID_MS)
    return () => clearTimeout(timer)
  }, [text])
  return [text, setText] as const
}

function useWork(pose: FeatureGame['pose'] | undefined) {
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (ms: number, done: () => void) => {
    if (!pose) return
    pose('bend')
    clearTimeout(timer.current)
    const { doing } = mover
    timer.current = window.setTimeout(() => {
      if (mover.doing !== doing) return
      pose(null)
      done()
    }, ms)
  }
}

export function useTrouble(game: FeatureGame | null): Additions | null {
  const news = useHome(
    'trouble',
    game ? { householdId: game.house._id } : 'skip',
  )
  const pickUpWallet = useMutation(api.trouble.pickUpWallet)
  const settleWallet = useMutation(api.trouble.settleWallet)
  const turnOffWater = useMutation(api.trouble.turnOffWater)
  const mop = useMutation(api.trouble.mop)
  const callPlumber = useMutation(api.trouble.callPlumber)
  const settleParcel = useMutation(api.trouble.settleParcel)
  const answerDoor = useMutation(api.trouble.answerDoor)
  const answerScam = useMutation(api.trouble.answerScam)
  const followClue = useMutation(api.trouble.followClue)
  const getBikeBack = useMutation(api.trouble.getBikeBack)
  const putBikeDown = useMutation(api.trouble.putBikeDown)
  const lockBike = useMutation(api.trouble.lockBike)
  const buyLock = useMutation(api.trouble.buyLock)
  const town = useHome(
    'people',
    game ? { householdId: game.house._id } : 'skip',
  )
  const police = useHome(
    'police',
    game ? { householdId: game.house._id } : 'skip',
  )
  const rental = useHome(
    'rental',
    game ? { householdId: game.house._id } : 'skip',
  )
  const isRiding = useRide()?.move === 'bike'
  const there = game?.partner?.spot
  const isPartnerRiding =
    there?.place === 'town' && kindOf(there.gesture?.id) === 'bike'
  const isRidden = isRiding || isPartnerRiding
  const [about, setAbout] = useState<{ id: string; atBike: boolean } | null>(
    null,
  )
  const work = useWork(game?.pose)
  const [notice, say] = useSaid(news?.said)

  const now = news?.now ?? null
  const bike = news?.bike ?? null

  const knocked = useRef<string>(undefined)
  const knocking = now?.kind === 'complaint' ? now.id : null
  useEffect(() => {
    if (!knocking || knocked.current === knocking) return
    knocked.current = knocking
    knock()
  }, [knocking])

  const shown =
    about?.id === now?.id ? now : about?.id === bike?.id ? bike : null
  const asksLock = about?.id === LOCK && !bike && !news?.lock
  const isOpen = game?.isOpen ?? false
  const close = game?.close
  useEffect(() => {
    if (isOpen && !shown && !asksLock) close?.()
  }, [isOpen, shown, asksLock, close])

  const carrying = game?.carrying ?? null
  const partnerCarries = game?.partner?.spot?.carrying ?? null
  const place = game?.place
  const isTheirs =
    (carrying === BIKE || isParcel(carrying)) && partnerCarries === carrying
  const letGo =
    news !== undefined &&
    ((isParcel(carrying) &&
      !(now?.kind === 'parcel' && parcelFor(now.owner) === carrying)) ||
      (carrying === BIKE && (!bike?.back || place !== 'town' || isRidden)) ||
      (isTheirs && game?.outfit === 1))
  const carry = game?.carry
  useEffect(() => {
    if (letGo) carry?.(null)
  }, [letGo, carry])

  const heldAt = useRef<Stand | null>(null)
  const savedAt = useRef<Stand | null>(null)
  const bikeId = bike?.id
  const walking = place === 'town' && game?.doing.state === 'free'
  const here = standBeside(walker)
  useEffect(() => {
    const last = heldAt.current
    const save = (spot: Stand) => {
      savedAt.current = spot
      if (!bikeId) return
      const at = besideTracks(spot, HALF_BIKE_M, canStand)
      void putBikeDown({ id: bikeId, ...at }).catch(console.error)
    }
    if (carrying === BIKE) {
      if (!walking) return
      heldAt.current = here
      if (!savedAt.current) savedAt.current = here
      else if (away(here, savedAt.current) > SAVE_BIKE_EVERY_M) save(here)
      return
    }
    if (!last) return
    heldAt.current = null
    savedAt.current = null
    save(walking && away(here, last) < 9 ? here : last)
  })

  if (!game || !news) return null
  const { run, house, doing } = game
  const free = doing.state === 'free'
  const open = (id: string, atBike = false) => {
    setAbout({ id, atBike })
    game.open()
  }
  const choose = (move: () => Promise<unknown>) => {
    game.close()
    void run(move)
  }

  const known = now ?? bike
  const id = known?.id ?? ''
  const takeBike = async (pay: boolean) => {
    game.close()
    if (bike) await run(() => getBikeBack({ id: bike.id, pay }))
  }
  const nameOf = (person: string) =>
    town?.changed[person]?.name ?? ownerName(person)
  const lookOf = (person: string) =>
    town?.changed[person]?.look ?? FOLK[person].look
  const showTheWay = (person: string) =>
    say(`${nameOf(person)} is on your map.`)
  const choices: Choices = {
    bringWallet: () => {
      game.close()
      if (now?.kind === 'wallet') showTheWay(now.owner)
    },
    buyLock: () => choose(() => buyLock()),
    settleWallet: (keep) => choose(() => settleWallet({ id, keep })),
    callPlumber: () => choose(() => callPlumber({ id })),
    openParcel: () => choose(() => settleParcel({ id, open: true })),
    answerDoor: (answer) => choose(() => answerDoor({ id, answer })),
    answerScam: (answer) => choose(() => answerScam({ id, answer })),
    getBike: (pay) => void takeBike(pay),
  }

  const spots: Array<Spot> = []
  const pins: Array<MapPin> = []
  const added: Additions = {
    notice,
    spots,
    pins,
    pending: now?.kind === 'complaint',
  }

  const wallet = now?.kind === 'wallet' ? now : null
  const parcel = now?.kind === 'parcel' ? now : null
  const somebodyHas = (item: string) =>
    carrying === item || partnerCarries === item
  const box = parcel && parcelFor(parcel.owner)
  const boxIsOut = box !== null && somebodyHas(box)
  const owner =
    (wallet?.found && wallet.owner) || (boxIsOut && parcel?.owner) || null
  const lostAt = wallet && !wallet.found ? at(WALLETS, wallet.place) : null

  const nextPlace = bike?.places.at(-1)
  const clue =
    nextPlace && bike && !bike.found ? at(CLUE_SPOTS, nextPlace) : null
  const isOnTheWay = somebodyHas(BIKE) || isRidden
  const bikeStands =
    bike?.found && !(bike.back && isOnTheWay) ? whereStolen(bike) : null

  if (free && game.place === 'town') {
    if (lostAt)
      spots.push({
        id: 'trouble-wallet',
        x: lostAt.x,
        z: lostAt.z,
        y: 0.6,
        label: 'Pick up the wallet',
        run: () =>
          void run(() => pickUpWallet({ id: wallet!.id })).then((ok) => {
            if (ok) open(wallet!.id)
          }),
      })
    if (owner) {
      const to = {
        group: `people-${owner}`,
        name: nameOf(owner),
        get x() {
          return bodyOf(owner).x
        },
        get z() {
          return bodyOf(owner).z
        },
        y: 0.3,
        reach: 2.1,
      }
      const add = (id: string, label: string, act: () => void) =>
        spots.push(Object.assign(to, { id, label, run: act }))
      if (wallet)
        add(
          'trouble-return',
          'Give back the wallet',
          () => void run(() => settleWallet({ id: wallet.id, keep: false })),
        )
      else if (parcel && carrying === box)
        add(
          'trouble-deliver',
          'Hand over the parcel',
          () => void run(() => settleParcel({ id: parcel.id, open: false })),
        )
    }
    const ownBike = { group: 'own-bike', name: 'Your bike' }
    const rack = {
      ...before({ ...RACK, turn: -Math.PI / 2 }, 0.8),
      ...ownBike,
      y: 1.3,
    }
    if (!bike) {
      const { group, name, ...alone } = rack
      if (!news.lock)
        spots.push({
          ...(isAtRack(rental ?? NOTHING, Date.now()) ? rack : alone),
          id: 'trouble-lock',
          label: 'Get a better lock',
          run: () => open(LOCK),
        })
    } else if (bike.places.length === 0)
      spots.push({
        ...rack,
        id: 'trouble-look',
        label: 'Look at the lock',
        run: () =>
          void run(() => followClue({ id: bike.id, step: 0 })).then((ok) => {
            if (ok) open(bike.id)
          }),
      })
    else if (
      bike.back &&
      (carrying === BIKE ||
        (bikeStands && away(bikeStands, RACK) < LOCKS_BIKE_WITHIN_M))
    )
      spots.push({
        ...rack,
        id: 'trouble-home',
        reach: 3,
        label: 'Lock the bike',
        run: () => void run(() => lockBike({ id: bike.id })),
      })
    if (clue && bike)
      spots.push({
        ...before(clue, 0.5),
        id: 'trouble-clue',
        y: 1.5,
        label: clue.label,
        run: () =>
          void run(() =>
            followClue({ id: bike.id, step: bike.places.length }),
          ).then((ok) => {
            if (ok) open(bike.id)
          }),
      })
    if (bikeStands && bike && handsFree(carrying))
      spots.push({
        ...(bike.back
          ? { ...bikeStands, ...ownBike }
          : before(bikeStands, 0.8)),
        id: 'trouble-bike',
        y: 1.4,
        label: bike.back ? 'Push the bike' : 'Look at the bike',
        run: () => (bike.back ? game.carry(BIKE) : open(bike.id, true)),
      })
  }

  const pin = (
    id: string,
    name: string,
    to: { x: number; z: number },
    from: { x: number; z: number },
    detail: string,
    Icon: MapPin['Icon'],
    label = to,
  ) =>
    pins.push({
      id,
      name,
      detail,
      Icon,
      x: label.x,
      z: label.z,
      y: isCrowded(label) ? LOW : undefined,
      strong: true,
      run: () =>
        game.go(
          'town',
          beside(
            { ...from, turn: Math.atan2(to.x - from.x, to.z - from.z) },
            game.outfit,
          ),
        ),
    })
  if (lostAt)
    pin(
      'trouble-wallet',
      'Something on the ground',
      lostAt,
      lostAt.near,
      'About here',
      SearchIcon,
      lostAt.near,
    )
  if (owner) {
    const body = bodyOf(owner)
    pin(
      'trouble-owner',
      nameOf(owner),
      body,
      body.rides
        ? ARRIVAL
        : body.sits
          ? behindRegular(body)
          : before(body, 1.8),
      wallet ? 'Lost a wallet' : 'Waits for a parcel',
      wallet ? WalletIcon : BoxIcon,
    )
  }
  if (clue)
    pin(
      'trouble-clue',
      'Next clue',
      clue,
      before(clue),
      'Your bike',
      SearchIcon,
    )
  if (bikeStands)
    pin(
      'trouble-bike',
      bike?.back ? 'Your bike' : 'Your bike?',
      bikeStands,
      before(bikeStands),
      bike?.back ? 'Bring it home' : 'Take a look',
      BikeIcon,
    )
  if (bike && !bike.places.length)
    pin(
      'trouble-rack',
      'A cut lock',
      RACK,
      before({ ...RACK, turn: -Math.PI / 2 }),
      'Your bike is gone',
      BikeIcon,
    )

  if (now?.kind === 'leak' && free && game.place === 'flat') {
    if (now.open)
      spots.push({
        ...SHARED_PLACES.window,
        name: 'Sink',
        y: 1.3,
        id: 'trouble-valve',
        label: 'Turn the water off',
        run: () =>
          work(VALVE_MS, () => void run(() => turnOffWater({ id: now.id }))),
      })
    for (const puddle of now.puddles) {
      if (now.open && puddle === 0) continue
      const { x, z } = PUDDLE_SPOTS[puddle]
      spots.push({
        id: `trouble-mop-${puddle}`,
        x,
        z,
        y: 0.5,
        label: 'Mop',
        run: () =>
          work(MOP_MS, () => void run(() => mop({ id: now.id, puddle }))),
      })
    }
  }
  if (parcel && free && game.place === 'flat' && !boxIsOut) {
    const floor = { ...PARCEL_SPOT, y: 0.85, group: 'trouble-parcel' }
    const name = `For ${nameOf(parcel.owner)}`
    if (!carrying)
      spots.push({
        ...floor,
        name,
        id: 'trouble-take',
        label: 'Take it there',
        run: () => {
          game.carry(parcelFor(parcel.owner))
          showTheWay(parcel.owner)
        },
      })
    spots.push({
      ...floor,
      name,
      id: 'trouble-open',
      label: 'Open it',
      run: () => void run(() => settleParcel({ id: parcel.id, open: true })),
    })
  }

  const caller = now?.kind === 'complaint' ? now : null
  const isInHall = caller !== null && !police?.visit?.opened
  if (isInHall && free && game.place === 'flat')
    spots.push({
      x: CALLER.x + 0.45,
      z: CALLER.z,
      y: 0.9,
      id: 'trouble-caller',
      label: `Talk to ${nameOf('caretaker')}`,
      run: () => open(caller!.id),
    })

  added.scenes = {
    town: (
      <InTown
        wallet={lostAt ?? null}
        owner={owner}
        isStolen={Boolean(bike)}
        bikeAt={bikeStands}
        forSale={Boolean(bike?.found && !bike.back)}
        clue={clue ? { id: nextPlace!, at: clue } : null}
        rackCalls={Boolean(
          bike && (bike.places.length === 0 || carrying === BIKE),
        )}
      />
    ),
    flat:
      now?.kind === 'leak' ? (
        <Leak open={now.open} puddles={now.puddles} />
      ) : parcel && !boxIsOut ? (
        <StrangeParcel name={nameOf(parcel.owner)} />
      ) : isInHall ? (
        <Caretaker look={lookOf('caretaker')} />
      ) : null,
  }
  added.blocks = {
    town: [{ x: RACK.x, z: RACK.z, w: 0.5, d: 1.7 }],
    flat: [
      ...(isInHall ? [{ ...CALLER, w: 0.4, d: 0.4 }] : []),
      ...(parcel && !boxIsOut ? [{ ...PARCEL_SPOT, w: 0.6, d: 0.66 }] : []),
    ],
  }

  const bikeStep = () => ({
    Icon: BikeIcon,
    ...(bike?.back
      ? { label: 'Lock your bike', detail: 'It is by your front door.' }
      : bike?.found
        ? { label: 'Get your bike back', detail: 'The map shows where it is.' }
        : bike?.places.length
          ? { label: 'Find your bike', detail: 'The next clue is on the map.' }
          : {
              label: 'Your bike is gone',
              detail: 'Look at the lock outside.',
            }),
  })
  if (now?.kind === 'scam') added.strangersMessage = () => open(now.id)
  if (known)
    added.icon = {
      ...(now ? ICONS[now.kind] : bikeStep()),
      run: () => open(known.id),
    }
  const partnerName = game.partner?.name ?? null
  if (game.isOpen && asksLock)
    added.sheet = <LockSheet onBuy={choices.buyLock} onClose={game.close} />
  if (game.isOpen && shown)
    added.sheet =
      shown === now ? (
        <TroubleSheet
          now={now!}
          owner={now && 'owner' in now ? nameOf(now.owner) : ''}
          atHome={game.place === 'flat'}
          carrying={box !== null && carrying === box}
          carrier={box !== null && partnerCarries === box ? partnerName : null}
          alone={!game.partner}
          petName={house.petName}
          species={house.species}
          choices={choices}
          onClose={game.close}
          onBike={bike ? () => open(bike.id) : undefined}
        />
      ) : (
        <BikeSheet
          bike={shown as BikeNews}
          atBike={about!.atBike}
          has={
            isRiding
              ? 'you ride'
              : carrying === BIKE
                ? 'you push'
                : isPartnerRiding
                  ? 'they ride'
                  : partnerCarries === BIKE
                    ? 'they push'
                    : null
          }
          partnerName={partnerName ?? 'Your partner'}
          choices={choices}
          onClose={game.close}
        />
      )
  return added
}

const ICONS = {
  wallet: {
    label: 'Return the lost wallet',
    detail: 'The map shows where to go.',
    Icon: WalletIcon,
  },
  leak: {
    label: 'Fix the leaking sink',
    detail: 'Turn the water off, then mop.',
    Icon: DropIcon,
    urgent: true,
  },
  parcel: {
    label: 'Deal with the wrong parcel',
    detail: 'It is by your front door.',
    Icon: BoxIcon,
  },
  complaint: {
    label: 'Answer the door',
    detail: 'A neighbour wants to complain.',
    Icon: BellIcon,
    urgent: true,
  },
  scam: {
    label: 'Read the new message',
    detail: 'You do not know the number.',
    Icon: MessageIcon,
  },
} satisfies Record<Trouble['kind'], object>
