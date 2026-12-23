import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { LOCK_PRICE } from '../../../../convex/lib/trouble'
import type { Trouble } from '../../../../convex/lib/trouble'
import { knock } from '../../sound'
import { FIXED, doorX } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { mover, walker } from '../../world/walker'
import type { Additions, FeatureGame, MapPin } from '../feature'
import { BellIcon, BikeIcon, DropIcon, MessageIcon, WalletIcon } from './icons'
import {
  CLUE_SPOTS,
  DOORS,
  HIDEOUT_SPOTS,
  PARCEL_SPOT,
  PUDDLE_SPOTS,
  RACK,
  WALLETS,
  before,
} from './places'
import type { Stand } from './places'
import { BikeSheet, TroubleSheet, ownerName } from './sheets'
import type { BikeNews, Choices } from './sheets'
import { BoxIcon } from '../../ui/icons'
import { formatMoney } from '~/lib/format'

const InTown = lazy(async () => ({ default: (await import('./scene')).InTown }))
const Leak = lazy(async () => ({ default: (await import('./scene')).Leak }))
const Caretaker = lazy(async () => ({
  default: (await import('./scene')).Caretaker,
}))
const StrangeParcel = lazy(async () => ({
  default: (await import('./scene')).StrangeParcel,
}))

/** What the two things to carry are called in both browsers. */
export const BIKE = 'trouble-bike'
export const PARCEL = 'trouble-parcel'

const SAID_MS = 7_000
const VALVE_MS = 1_500
const MOP_MS = 2_500
/** Close enough to home to lock the bike. */
const NEAR_HOME = 4

const at = <T,>(spots: Record<string, T>, id: string): T | undefined =>
  spots[id]
const away = (one: { x: number; z: number }, two: { x: number; z: number }) =>
  Math.hypot(one.x - two.x, one.z - two.z)

/** Something new that was said to both, for a few seconds. */
function useSaid(said: { text: string; at: number } | null | undefined) {
  const [text, setText] = useState<string | null>(null)
  const seen = useRef<number>(undefined)
  useEffect(() => {
    // Undefined means that the server has not answered yet.
    if (said === undefined) return
    const before = seen.current
    seen.current = said?.at ?? 0
    // What was said before you came is in the diary.
    if (before === undefined || !said || said.at === before) return
    setText(said.text)
    const timer = setTimeout(() => setText(null), SAID_MS)
    return () => clearTimeout(timer)
  }, [said?.at, said === undefined])
  return text
}

/** Bends down for a while. Walking off, or anything else, means not doing it. */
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
  const news = useQuery(
    api.trouble.current,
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
  const landing = useQuery(
    api.neighbours.landing,
    game && news?.now?.kind === 'complaint' && game.place === 'stairs'
      ? { householdId: game.house._id }
      : 'skip',
  )
  /** Which of the two the sheet is about, and whether you stand at the bike. */
  const [about, setAbout] = useState<{ id: string; atBike: boolean } | null>(
    null,
  )
  const work = useWork(game?.pose)
  const notice = useSaid(news === null ? null : news?.said)

  const now = news?.now ?? null
  const bike = news?.bike ?? null

  // Somebody at the door is heard as well.
  const knocked = useRef<string>(undefined)
  const knocking = now?.kind === 'complaint' ? now.id : null
  useEffect(() => {
    if (!knocking || knocked.current === knocking) return
    knocked.current = knocking
    knock()
  }, [knocking])

  // It is over, perhaps because your partner was faster: the sheet goes too.
  const shown =
    about?.id === now?.id ? now : about?.id === bike?.id ? bike : null
  const isOpen = game?.isOpen ?? false
  const close = game?.close
  useEffect(() => {
    if (isOpen && !shown) close?.()
  }, [isOpen, shown, close])

  // Hands let go of what is no longer there, or what your partner holds.
  const carrying = game?.carrying ?? null
  const partnerCarries = game?.partner?.spot?.carrying ?? null
  const place = game?.place
  const isTheirs =
    (carrying === BIKE || carrying === PARCEL) && partnerCarries === carrying
  const letGo =
    news !== undefined &&
    ((carrying === PARCEL && now?.kind !== 'parcel') ||
      (carrying === BIKE && (!bike?.back || place !== 'town')) ||
      (isTheirs && game?.outfit === 1))
  const carry = game?.carry
  useEffect(() => {
    if (letGo) carry?.(null)
  }, [letGo, carry])

  // Wherever you let go of the bike, whatever the reason, there it stays.
  const heldAt = useRef<{ x: number; z: number } | null>(null)
  const bikeId = bike?.id
  const walking = place === 'town' && game?.doing.state === 'free'
  useEffect(() => {
    const here = { x: walker.x, z: walker.z }
    const last = heldAt.current
    if (carrying === BIKE) {
      if (walking) heldAt.current = here
      return
    }
    if (!last) return
    heldAt.current = null
    // Being taken to work or to a cell is not where the bike was.
    const spot = walking && away(here, last) < 9 ? here : last
    if (bikeId) void putBikeDown({ id: bikeId, ...spot }).catch(console.error)
  })

  if (!game || !news) return null
  const { run, house, doing } = game
  const free = doing.state === 'free'
  const open = (id: string, atBike = false) => {
    setAbout({ id, atBike })
    game.open()
  }
  /** Closes the sheet first, so that a refusal can be read. */
  const choose = (move: () => Promise<unknown>) => {
    game.close()
    void run(move)
  }

  const known = now ?? bike
  const id = known?.id ?? ''
  const takeBike = async (pay: boolean) => {
    game.close()
    if (bike && (await run(() => getBikeBack({ id: bike.id, pay })))) {
      if (!carrying) game.carry(BIKE)
    }
  }
  const choices: Choices = {
    settleWallet: (keep) => choose(() => settleWallet({ id, keep })),
    callPlumber: () => choose(() => callPlumber({ id })),
    openParcel: () => choose(() => settleParcel({ id, open: true })),
    answerDoor: (answer) => choose(() => answerDoor({ id, answer })),
    answerScam: (answer) => choose(() => answerScam({ id, answer })),
    getBike: (pay) => void takeBike(pay),
  }

  const spots: Array<Spot> = []
  const pins: Array<MapPin> = []
  const added: Additions = { notice, spots, pins }

  const wallet = now?.kind === 'wallet' ? now : null
  const parcel = now?.kind === 'parcel' ? now : null
  const somebodyHas = (item: string) =>
    carrying === item || partnerCarries === item
  /** The door that a found wallet or a parcel belongs to. */
  const door =
    (wallet?.found && at(DOORS, wallet.owner)) ||
    (parcel && somebodyHas(PARCEL) && at(DOORS, parcel.owner)) ||
    null
  const lostAt = wallet && !wallet.found ? at(WALLETS, wallet.place) : null

  const nextPlace = bike?.places.at(-1)
  const hideout = bike?.found ? at(HIDEOUT_SPOTS, bike.places.at(-1)!) : null
  const clue =
    nextPlace && bike && !bike.found ? at(CLUE_SPOTS, nextPlace) : null
  const bikeStands: Stand | null =
    bike?.back && !somebodyHas(BIKE)
      ? bike.at
        ? { ...bike.at, turn: 0 }
        : (hideout ?? null)
      : bike && !bike.back
        ? (hideout ?? null)
        : null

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
    if (door) {
      const to = { ...before(door, 0.7), y: 1.6, reach: 2.6 }
      if (wallet)
        spots.push({
          ...to,
          id: 'trouble-return',
          label: 'Give back the wallet',
          run: () =>
            void run(() => settleWallet({ id: wallet.id, keep: false })),
        })
      else if (parcel && carrying === PARCEL)
        spots.push({
          ...to,
          id: 'trouble-deliver',
          label: 'Hand over the parcel',
          run: () =>
            void run(() => settleParcel({ id: parcel.id, open: false })),
        })
    }
    const rack = { ...before({ ...RACK, turn: -Math.PI / 2 }, 0.8), y: 1.3 }
    if (!bike) {
      if (!news.lock)
        spots.push({
          ...rack,
          id: 'trouble-lock',
          label: `Better lock, ${formatMoney(LOCK_PRICE)}`,
          run: () => void run(() => buyLock()),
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
      (carrying === BIKE || (bikeStands && away(bikeStands, RACK) < NEAR_HOME))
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
    if (bikeStands && bike && !carrying)
      spots.push({
        ...(bike.back ? bikeStands : before(bikeStands, 0.8)),
        id: 'trouble-bike',
        y: 1.4,
        label: bike.back ? 'Push the bike' : 'Look at the bike',
        run: () => (bike.back ? game.carry(BIKE) : open(bike.id, true)),
      })
  }

  if (lostAt)
    pins.push({
      id: 'trouble-wallet',
      name: 'Something on the ground',
      detail: 'about here',
      y: 2,
      ...lostAt.near,
    })
  if (door)
    pins.push({
      id: 'trouble-door',
      name: ownerName((wallet ?? parcel)!.owner),
      detail: wallet ? 'wallet' : 'parcel',
      ...before(door),
    })
  if (clue) pins.push({ id: 'trouble-clue', name: 'A clue', ...before(clue) })
  if (bikeStands)
    pins.push({
      id: 'trouble-bike',
      name: bike?.back ? 'Your bike' : 'Your bike?',
      ...(bike?.back
        ? { x: bikeStands.x, z: bikeStands.z }
        : before(bikeStands)),
    })
  if (bike && !bike.places.length)
    pins.push({
      id: 'trouble-rack',
      name: 'A cut lock',
      // Low and to the side, so that “Home” does not cover it.
      x: RACK.x - 7,
      z: RACK.z - 4,
      y: 2,
    })

  if (now?.kind === 'leak' && free && game.place === 'flat') {
    if (now.open)
      spots.push({
        ...FIXED.window,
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
  if (parcel && free && game.place === 'flat' && !somebodyHas(PARCEL)) {
    const box = { ...PARCEL_SPOT, y: 0.85, group: 'trouble-parcel' }
    const name = `For ${ownerName(parcel.owner)}`
    if (!carrying)
      spots.push({
        ...box,
        name,
        id: 'trouble-take',
        label: 'Take it there',
        run: () => game.carry(PARCEL),
      })
    spots.push({
      ...box,
      name,
      id: 'trouble-open',
      label: 'Open it',
      run: () => void run(() => settleParcel({ id: parcel.id, open: true })),
    })
  }

  const caller = now?.kind === 'complaint' ? now : null
  const callerAt = landing && {
    x: doorX(landing.myFlat) + (landing.myFlat === 3 ? -1.15 : 1.15),
    z: -0.75,
  }
  if (caller && free) {
    const talk = {
      id: 'trouble-door',
      label: 'Talk to Herr Brammer',
      run: () => open(caller.id),
    }
    if (game.place === 'flat') spots.push({ ...FIXED.door, ...talk })
    if (game.place === 'stairs' && callerAt)
      spots.push({ ...callerAt, y: 2.05, ...talk })
  }

  added.scenes = {
    town: (
      <InTown
        wallet={lostAt ?? null}
        door={
          door ? { at: door, name: ownerName((wallet ?? parcel)!.owner) } : null
        }
        bike={!bike ? 'home' : 'gone'}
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
      ) : parcel && !somebodyHas(PARCEL) ? (
        <StrangeParcel name={ownerName(parcel.owner)} />
      ) : null,
    stairs: caller && callerAt ? <Caretaker {...callerAt} /> : null,
  }
  added.blocks = {
    town: [{ x: RACK.x, z: RACK.z, w: 0.5, d: 1.7 }],
    stairs: caller && callerAt ? [{ ...callerAt, w: 0.4, d: 0.4 }] : [],
  }

  if (now?.kind === 'scam')
    added.apps = [
      {
        id: 'messages',
        label: 'Messages',
        Icon: MessageIcon,
        on: 'phone',
        run: () => open(now.id),
      },
    ]
  if (known)
    added.icon = {
      ...iconOf(now),
      run: () => open(known.id),
    }
  if (game.isOpen && shown)
    added.sheet =
      shown === now ? (
        <TroubleSheet
          now={now!}
          atHome={game.place === 'flat' || game.place === 'stairs'}
          carrying={carrying === PARCEL}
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
          riding={carrying === BIKE}
          choices={choices}
          onClose={game.close}
        />
      )
  return added
}

const ICONS = {
  wallet: { label: 'A lost wallet', Icon: WalletIcon },
  leak: { label: 'The sink leaks', Icon: DropIcon, urgent: true },
  parcel: { label: 'Not your parcel', Icon: BoxIcon },
  complaint: { label: 'Somebody at the door', Icon: BellIcon, urgent: true },
  scam: { label: 'New message', Icon: MessageIcon },
} satisfies Record<Trouble['kind'], object>
/** Without a trouble that is going on now, it is about the bike. */
const iconOf = (now: Trouble | null) =>
  now ? ICONS[now.kind] : { label: 'Your bike', Icon: BikeIcon }
