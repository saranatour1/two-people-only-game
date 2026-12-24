import { ownerName } from './owner'
import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { FOLK } from '../../../../convex/lib/people'
import type { Trouble } from '../../../../convex/lib/trouble'
import { knock } from '../../sound'
import { FRONT_DOOR, JOBS } from '../../outdoors/places'
import { SHARED_PLACES, beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { mover, walker } from '../../world/walker'
import { handsFree } from '../feature'
import type { Additions, FeatureGame, MapPin } from '../feature'
import { bodyOf } from '../people/folk'
import { BellIcon, BikeIcon, DropIcon, MessageIcon, WalletIcon } from './icons'
import {
  CALLER,
  CLUE_SPOTS,
  HIDEOUT_SPOTS,
  PARCEL_SPOT,
  PUDDLE_SPOTS,
  RACK,
  WALLETS,
  before,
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

/** What the two things to carry are called in both browsers. */
export const BIKE = 'trouble-bike'
export const parcelFor = (owner: string) => `trouble-parcel-${owner}`
const isParcel = (item: string | null) => /^trouble-parcel/.test(item ?? '')
/** Tells the question about a better lock apart from a trouble. */
const LOCK = 'lock'

const SAID_MS = 7_000
const VALVE_MS = 1_500
const MOP_MS = 2_500
/** Close enough to home to lock the bike. */
const LOCKS_BIKE_WITHIN_M = 4
/** How far the bike is pushed before the server hears where it is. */
const SAVE_BIKE_EVERY_M = 20

const at = <T,>(spots: Record<string, T>, id: string): T | undefined =>
  spots[id]
const away = (one: { x: number; z: number }, two: { x: number; z: number }) =>
  Math.hypot(one.x - two.x, one.z - two.z)

const standBeside = (you: Stand): Stand => {
  const { x, z } = beside(you, 1)
  return { x, z, turn: you.turn }
}

/** Where the map already has a label. Ours goes under it. */
const isCrowded = (to: { x: number; z: number }) =>
  [FRONT_DOOR, ...Object.values(JOBS)].some((one) => away(one, to) < 32)
const LOW = -5

/** Something new that was said to both, for a few seconds. */
function useSaid(said: { text: string; at: number } | null | undefined) {
  const [text, setText] = useState<string | null>(null)
  const seen = useRef<number>(undefined)
  useEffect(() => {
    // Undefined means that the server has not answered yet.
    if (said === undefined) {
      // On the way to another flat, whose news is not this one's.
      seen.current = undefined
      setText(null)
      return
    }
    const before = seen.current
    seen.current = said?.at ?? 0
    // What was said before you came is in the diary.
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
  // The players may have renamed them. This is the people feature's own query.
  const town = useHome(
    'people',
    game ? { householdId: game.house._id } : 'skip',
  )
  // The police stand where Herr Brammer does. This is their own query too.
  const police = useHome(
    'police',
    game ? { householdId: game.house._id } : 'skip',
  )
  /** Which of the two the sheet is about, and whether you stand at the bike. */
  const [about, setAbout] = useState<{ id: string; atBike: boolean } | null>(
    null,
  )
  const work = useWork(game?.pose)
  const [notice, say] = useSaid(news?.said)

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
  const asksLock = about?.id === LOCK && !bike && !news?.lock
  const isOpen = game?.isOpen ?? false
  const close = game?.close
  useEffect(() => {
    if (isOpen && !shown && !asksLock) close?.()
  }, [isOpen, shown, asksLock, close])

  // Hands let go of what is no longer there, or what your partner holds.
  const carrying = game?.carrying ?? null
  const partnerCarries = game?.partner?.spot?.carrying ?? null
  const place = game?.place
  const isTheirs =
    (carrying === BIKE || isParcel(carrying)) && partnerCarries === carrying
  const letGo =
    news !== undefined &&
    ((isParcel(carrying) &&
      !(now?.kind === 'parcel' && parcelFor(now.owner) === carrying)) ||
      (carrying === BIKE && (!bike?.back || place !== 'town')) ||
      (isTheirs && game?.outfit === 1))
  const carry = game?.carry
  useEffect(() => {
    if (letGo) carry?.(null)
  }, [letGo, carry])

  // Wherever you let go of the bike, whatever the reason, there it stays.
  const heldAt = useRef<Stand | null>(null)
  const savedAt = useRef<Stand | null>(null)
  const bikeId = bike?.id
  const walking = place === 'town' && game?.doing.state === 'free'
  // Read together with `place`: an effect may run when you are already home, and
  // take your hallway for a spot in town. Beside you, not through your legs.
  const here = standBeside(walker)
  useEffect(() => {
    const last = heldAt.current
    const save = (spot: Stand) => {
      savedAt.current = spot
      if (bikeId) void putBikeDown({ id: bikeId, ...spot }).catch(console.error)
    }
    if (carrying === BIKE) {
      if (!walking) return
      heldAt.current = here
      // Now and then on the way too, in case the page is closed.
      if (!savedAt.current) savedAt.current = here
      else if (away(here, savedAt.current) > SAVE_BIKE_EVERY_M) save(here)
      return
    }
    if (!last) return
    heldAt.current = null
    savedAt.current = null
    // Being taken to work or to a cell is not where the bike was.
    save(walking && away(here, last) < 9 ? here : last)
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
      if (handsFree(carrying)) game.carry(BIKE)
    }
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
    // He comes because of loud music as well, before any other trouble does.
    pending: now?.kind === 'complaint',
  }

  const wallet = now?.kind === 'wallet' ? now : null
  const parcel = now?.kind === 'parcel' ? now : null
  const somebodyHas = (item: string) =>
    carrying === item || partnerCarries === item
  const box = parcel && parcelFor(parcel.owner)
  const boxIsOut = box !== null && somebodyHas(box)
  /** Who a found wallet or a parcel has to go to. They walk about. */
  const owner =
    (wallet?.found && wallet.owner) || (boxIsOut && parcel?.owner) || null
  const lostAt = wallet && !wallet.found ? at(WALLETS, wallet.place) : null

  const nextPlace = bike?.places.at(-1)
  const hideout = bike?.found ? at(HIDEOUT_SPOTS, bike.places.at(-1)!) : null
  const clue =
    nextPlace && bike && !bike.found ? at(CLUE_SPOTS, nextPlace) : null
  const bikeStands: Stand | null =
    bike?.back && !somebodyHas(BIKE)
      ? bike.at
        ? bike.at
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
    if (owner) {
      // Together with everything else you can do with them.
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
        // Assigned, because spreading would read where they are only once.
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
    const rack = { ...before({ ...RACK, turn: -Math.PI / 2 }, 0.8), y: 1.3 }
    if (!bike) {
      if (!news.lock)
        spots.push({
          ...rack,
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
        ...(bike.back ? bikeStands : before(bikeStands, 0.8)),
        id: 'trouble-bike',
        y: 1.4,
        label: bike.back ? 'Push the bike' : 'Look at the bike',
        run: () => (bike.back ? game.carry(BIKE) : open(bike.id, true)),
      })
  }

  /** Shows a place on the map, and takes you there with your eyes on it. */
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
      // Finding it is still up to you.
      lostAt.near,
    )
  if (owner) {
    const body = bodyOf(owner)
    pin(
      'trouble-owner',
      nameOf(owner),
      body,
      before(body, 1.8),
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
  /** He makes room for the police, and is only a bell in the corner then. */
  const isInHall = caller !== null && !police?.visit?.opened
  // He stands in the way, so he comes before the door behind him.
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

  /** What there is to do about the bike, once nothing else is wrong. */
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
  if (now?.kind === 'scam')
    added.apps = [
      {
        id: 'messages',
        label: 'Messages',
        Icon: MessageIcon,
        count: 1,
        on: 'phone',
        run: () => open(now.id),
      },
    ]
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
          riding={carrying === BIKE}
          rider={partnerCarries === BIKE ? partnerName : null}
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
