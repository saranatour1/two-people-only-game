import { getRouteApi } from '@tanstack/react-router'
import {
  useConvexAuth,
  useConvexConnectionState,
  useMutation,
  useQuery,
} from 'convex/react'
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { api } from '../../convex/_generated/api'
import { NEED_ALARM_LEVEL, boxesOf, needLevel } from '../../convex/lib/catalog'
import { defaultLook } from '../../convex/lib/look'
import { PET_LOOKS } from '../../convex/lib/petLooks'
import type { Renamed } from '../../convex/lib/names'
import { waitingIn } from '../../convex/lib/post'
import { codeFrom } from './invite'
import { SceneBoundary } from './scene-boundary'
import { doorbell, knock, throughDoor } from './sound'
import { Loading } from './loading'
import { OnTheWay } from './on-the-way'
import { FRONT_DOOR, jobAt } from './outdoors/places'
import { surname } from './surname'
import {
  complaints,
  staysInHandsOutside,
  nextStep,
  parcelsOf,
  useSpots,
} from './spots'
import type { Seat } from './world/seats'
import type { House, Me } from './types'
import { serverNow } from './clock'
import { useAction } from './use-action'
import { useCurrent, useMemory } from './use-current'
import { prizeOf } from './goals'
import type { Goal } from './goals'
import { useNewVersion } from './new-version'
import { useGoal } from './use-goal'
import { useNow } from './use-now'
import { noWork } from '../../convex/lib/hours'
import { usePresence } from './use-presence'
import { newFollowers } from './followers'
import { behindBars, beside, inCell, inHall } from './world/levels'
import type { Place } from './world/levels'
import { SEATS, freeSeat, seatAt } from './world/seats'
import { actionsAt } from './world/spot'
import type { Spot } from './world/spot'
import { MovePicker } from './features/moves/picker'
import {
  getUp,
  makeMove,
  mover,
  sitOn,
  standAt,
  stopWalking,
  strike,
  useKeys,
  useSeat,
  walker,
} from './world/walker'
import { allSeats, isFeature, useFeatures } from './features'
import type { FeatureName } from './features'
import { toDo } from './features/gather'
import type { App, FeatureIcon, Icon, Partner } from './features/feature'
import { SofaIcon } from './features/anger/icons'
import { PawIcon } from './features/walkies/icons'
import { spotOf, useSleepwalkers } from './features/sleepwalk/use-sleepwalker'
import { OUTSIDE } from './features/offices/places'
import { ENTRANCE as MUSEUM } from './features/museum/places'
import { ENTRANCE } from './features/store/places'
import { useDoing } from './use-doing'
import { isGone } from '../../convex/lib/doing'
import { Apps } from './ui/apps'
import { Adopt } from './ui/adopt'
import { Diary } from './ui/diary'
import { Card, OneField, SignIn } from './ui/entry'
import { Hud, IconButton, Note, WalkKeys } from './ui/hud'
import {
  BowlIcon,
  DiaryIcon,
  DoorIcon,
  FoodIcon,
  HangerIcon,
  LinkIcon,
  PinIcon,
  PlayIcon,
  RunIcon,
  ShopIcon,
  WorkIcon,
} from './ui/icons'
import { Hands } from './ui/in-hand'
import { Leave } from './ui/leave'
import { EveningSheet, InviteSheet, RenamedSheet } from './ui/welcome'
import { Shop } from './ui/shop'
import { TownMap } from './ui/town-map'
import { Wardrobe } from './ui/wardrobe'
import { Button } from '~/components/ui/button'
import { formatSignedMoney } from '~/lib/format'
import { useHome } from './use-home'

const Stage = lazy(() => import('./world/stage'))
const Outdoors = lazy(() => import('./outdoors/outdoors'))
const route = getRouteApi('/')
const HAS_WALKED_KEY = 'has-walked'
const TITLE = 'Two people, one pet'
const ABOUT = 'Share a flat with someone, and a pet that likes only one of you.'
/** The flat whose first card you have closed already, by the card's name. */
const CLOSED_CARD_KEYS = {
  invite: 'closed-invite',
  evening: 'closed-evening',
} as const
const LATE_AFTER_MS = 2_000
/** With less than this, the list says how to earn some. */
const SHORT_OF_MONEY = 15

const GOAL_ICONS: Record<Goal['about'], Icon> = {
  food: BowlIcon,
  play: PlayIcon,
  pet: PawIcon,
  sofa: SofaIcon,
  cook: FoodIcon,
  money: WorkIcon,
  invite: LinkIcon,
  new: PinIcon,
}

type Sheet =
  | 'phone'
  | 'computer'
  | 'shop'
  | 'diary'
  | 'wardrobe'
  | 'leave'
  | 'name'
  | 'code'
  | 'invite'
  | 'evening'
  | FeatureName
/** For someone who lies in bed without a browser to say so. */
const LYING_ASLEEP = { gesture: { id: 'lie', count: 0 }, carrying: null }

export function Game() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const known = useCurrent()
  useMemory(known)
  const { current, isLive } = known
  const { join: joinCode } = route.useSearch()
  const navigate = route.useNavigate()
  const invite = useQuery(
    api.households.invite,
    joinCode ? { joinCode } : 'skip',
  )
  const create = useMutation(api.households.create)
  const join = useMutation(api.households.join)
  const { problem, run } = useAction()

  const [place, setPlace] = useState<Place>('flat')
  const [carrying, setCarrying] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  /** The new names you have not heard about yet. */
  const [renamed, setRenamed] = useState<Renamed | null>(null)
  const [movesOpen, setMovesOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [nearId, setNearId] = useState<string | null>(null)
  /** The spot whose choice of actions is open. */
  const [choosingAt, setChoosingAt] = useState<string | null>(null)
  const [petLook, setPetLook] = useState(PET_LOOKS[0].id)
  const [walked, setWalked] = useState(
    () => localStorage.getItem(HAS_WALKED_KEY) !== null,
  )
  const main = useRef<HTMLElement>(null)

  const me = current?.me ?? null
  const house = current?.house ?? null
  const homeless = me !== null && house === null
  const home = me && house ? { me, house } : null
  /** The same, once it can be trusted. Whatever you do needs this one. */
  const liveHome = isLive ? home : null
  const isLate = useIsLate(home !== null && !isLive)
  const alreadyIn = invite?.status === 'yours'
  // An invite waits for an answer, except the one to your own flat.
  const outfit = home && home.house.players[0]?._id !== home.me._id ? 1 : 0
  const otherOutfit = outfit ? 0 : 1
  const look = me?.look ?? defaultLook(outfit)
  const deciding = Boolean(joinCode) && !alreadyIn
  const playing = (homeless || home !== null) && !deciding
  const working = Boolean(home?.me.shift)
  const now = useNow()
  const doingOf = useDoing(home?.house, now)
  const doing = doingOf(home?.me._id)
  const inJail = doing.state === 'jail'
  const isDown = doing.state === 'down'
  const mapFrom = home?.me.shift ? jobAt(home.me.shift) : DOORS_ON_MAP[place]
  // The map opens anywhere, but there is only one way out of a cell.
  const canLeave = doing.state === 'free' && place !== 'jail'
  const overTown =
    home !== null && ((mapOpen && canLeave) || (place === 'town' && working))
  const seat = useSeat()
  const petAt =
    useHome('pet', home ? { householdId: home.house._id } : 'skip') ?? null
  const petHome = petAt === null || petAt.at === 'flat' || petAt.at === 'lap'
  // Nobody is given a look: the first thing you do is choose one.
  const arriving = playing && me !== null && !me?.look
  const dressing = arriving || (playing && sheet === 'wardrobe')

  const forgetInvite = useCallback(
    () => void navigate({ search: {}, replace: true }),
    [navigate],
  )
  useEffect(() => {
    if (alreadyIn) forgetInvite()
  }, [alreadyIn, forgetInvite])

  const hearNames = useCallback((names: Renamed) => {
    if (names.player || names.pet) setRenamed(names)
  }, [])

  // Signing up from an invite moves you in as well: one form, one button.
  const joinOnArrival = useRef(false)
  useEffect(() => {
    if (!homeless || !joinCode || !joinOnArrival.current) return
    joinOnArrival.current = false
    void run(async () => hearNames(await join({ joinCode })))
  }, [homeless, joinCode, join, run, hearNames])

  // Everyone comes in through the front door.
  const homeId = home?.house._id ?? (homeless ? 'empty' : null)
  useEffect(() => {
    standAt(inHall(outfit))
    setPlace('flat')
    setCarrying(null)
    setSheet(null)
    // Only when the flat changes, not when the partner list does.
  }, [homeId])
  /** The flat you live in, while you are at work. */
  const workedFrom = useRef<string | null>(null)
  // Work happens in town and jail in a cell. After work you are still in town,
  // and go home when you like. Jail ends in your own hallway.
  useEffect(() => {
    // Not if you moved out, or died while you were there.
    const staysOut =
      !working &&
      !inJail &&
      doing.state === 'free' &&
      workedFrom.current !== null &&
      workedFrom.current === homeId
    workedFrom.current = working ? homeId : null
    setMapOpen(false)
    if (inJail) {
      setSheet(null)
      standAt(inCell(outfit))
      setPlace('jail')
    } else if (home?.me.shift) {
      standAt(beside(jobAt(home.me.shift), outfit))
      setPlace('town')
    } else if (!staysOut) {
      setPlace((now) => (now === 'town' || now === 'jail' ? 'flat' : now))
      standAt(inHall(outfit))
    }
    setCarrying(null)
    // Moving house does not get anyone out of jail.
  }, [homeId, working, inJail])

  const partner = home?.house.players.find((one) => one._id !== home.me._id)
  const { partnerSpot, partnerNow, setAudience } = usePresence(
    liveHome?.house._id,
    place,
    carrying,
    home?.house.players.find((one) => one._id === home.me._id)?.online ?? false,
    partner?.online ?? false,
  )
  const visits = useHome(
    'visits',
    home ? { householdId: home.house._id } : 'skip',
  )
  const partnerLook = partner?.look ?? defaultLook(otherOutfit)
  const partnerTag = partner && {
    name: partner.name,
    second: otherOutfit === 1,
  }
  const partnerDoing = doingOf(partner?._id)
  const partnerHere =
    partner?.online &&
    !partner.shift &&
    !isGone(partnerDoing.state) &&
    // A place from before they were locked up or let out. Visitors are free.
    (partnerDoing.state === 'jail') ===
      (partnerSpot?.place === 'jail' && behindBars(partnerSpot)) &&
    // You may each be visiting somebody else.
    !(
      partnerSpot?.place === 'visit' && visits?.partnerIn !== visits?.mine?.flat
    )
      ? partnerSpot
      : null
  // Whoever closes the game in a cell lies on a bunk there.
  const onBunk = partnerDoing.state === 'jail' && !partner?.online
  // Whoever closes the game or falls asleep is in bed, on their own side.
  const inBed =
    partner &&
    (onBunk ||
      partnerDoing.state === 'asleep' ||
      (partnerDoing.state === 'free' && !partner.online))
  const sleepwalkerOf = useSleepwalkers(home?.house._id, now)
  const sleepwalker =
    place === 'flat'
      ? sleepwalkerOf(home?.me._id, doing.state === 'asleep')
      : null
  const partnerWalks =
    place === 'flat'
      ? sleepwalkerOf(partner?._id, partnerDoing.state === 'asleep')
      : null
  const partnerStep = partnerWalks?.live()
  /** Where the partner is on every frame, up to the moment they lie down. */
  const partnerAsleep = () => {
    const step = partnerWalks?.live()
    return step ? spotOf(step) : null
  }
  const partnerInRoom = partnerWalks
    ? partnerStep && !partnerWalks.isOut
      ? { ...spotOf(partnerStep), carrying: partnerWalks.carrying }
      : null
    : inBed && place === (onBunk ? 'jail' : 'flat')
      ? {
          ...SEATS.find(
            ({ id }) => id === (onBunk ? 'bunk-0' : `bed-${otherOutfit}`),
          )!,
          place,
          ...LYING_ASLEEP,
        }
      : !inBed && partnerHere?.place === place
        ? partnerHere
        : null
  const partnerInTown =
    !inBed && partnerHere?.place === 'town' ? partnerHere : null
  const takenId = partnerInRoom && seatAt(allSeats(), place, partnerInRoom)?.id
  // Both sat down at the same moment: the second player gets up again.
  useEffect(() => {
    if (outfit && seat && seat.id === takenId) getUp()
  }, [outfit, seat, takenId])
  const seatIn = (group: string) =>
    freeSeat(allSeats(), {
      group,
      place,
      outfit,
      at: walker,
      takenId: takenId ?? null,
    })
  const landing = useQuery(
    api.neighbours.landing,
    liveHome && place === 'stairs'
      ? { householdId: liveHome.house._id }
      : 'skip',
  )
  const isOut = place === 'stairs' || place === 'town'
  const people = useQuery(
    api.neighbours.people,
    liveHome && isOut ? { householdId: liveHome.house._id } : 'skip',
  )
  // Apart, because this changes with every step, and the others hardly ever.
  const steps = useQuery(api.neighbours.steps, people?.length ? {} : 'skip')
  const about = useMemo(() => {
    const stepOf = new Map(steps?.map((one) => [one.userId, one]))
    return new Map(
      people?.flatMap(({ userId, ...one }) => {
        const step = stepOf.get(userId)
        const id = `${one.flat}-${one.resident}`
        return step ? [[id, { ...one, ...step }] as const] : []
      }),
    )
  }, [people, steps])
  const [followers] = useState(newFollowers)
  useEffect(() => followers.hear(about), [followers, about])
  const neighbours = [...about]
    .filter(([, { spot }]) => spot.place === place)
    .map(([id, { flat, resident, look, spot }]) => ({
      id,
      spot,
      live: () => followers.now(id),
      look: look ?? defaultLook(resident ? 1 : 0),
      tag: {
        // What it says on their door.
        name: surname(home?.house.building ?? 0, flat),
        second: resident === 1,
      },
      carrying: spot.carrying,
    }))
  setAudience(
    partnerHere?.place === place
      ? 'close'
      : partner?.online
        ? 'apart'
        : 'alone',
    place === 'visit' || (place === 'flat' && visits?.guests.length)
      ? 'close'
      : neighbours.length
        ? 'passing'
        : petAt?.at === 'out' && petAt.userId === me?._id
          ? 'led'
          : 'alone',
  )
  const news = useNews(
    liveHome?.house,
    partner?.name,
    liveHome?.me.shift ?? null,
  )

  const parcels = parcelsOf(home?.house, [
    carrying,
    partnerHere?.carrying ?? null,
  ])
  const sit = (on: Seat) => {
    // Nobody takes a parcel to bed.
    if (on.pose === 'lie') setCarrying(null)
    sitOn(on)
  }
  const go = (
    to: Place,
    at: { x: number; z: number; turn: number },
    how?: 'silently',
  ) => {
    // Of what the shop sells, nothing comes along into town.
    if (to === 'town' && place !== 'town' && !staysInHandsOutside(carrying))
      setCarrying(null)
    standAt(at)
    if (!how) throughDoor(place, to)
    setPlace(to)
    setMapOpen(false)
    if (to !== place) setNearId(null)
  }
  const openMap = () => {
    if (!home || !canLeave || looksOut) return
    stopWalking()
    setChoosingAt(null)
    setMapOpen(true)
  }
  const others: Partner | null = partner
    ? {
        id: partner._id,
        name: partner.name,
        look: partnerLook,
        online: partner.online,
        doing: partnerDoing,
        spot: partnerHere,
        now: partnerNow,
      }
    : null
  const kitchen = useHome(
    'kitchen',
    home ? { householdId: home.house._id } : 'skip',
  )
  const post = useHome('post', home ? { householdId: home.house._id } : 'skip')
  const tonight = useHome(
    'favourite',
    home ? { householdId: home.house._id } : 'skip',
  )
  const goal = useGoal(home, { partner: others, petAt, seat, carrying, now })
  const added = useFeatures(
    (name) =>
      liveHome && {
        ...liveHome,
        partner: others,
        neighbours,
        doing,
        petAt,
        place,
        outfit,
        carrying,
        seat,
        run,
        go,
        carry: setCarrying,
        sit: (group) => {
          const free = seatIn(group)
          if (free) sit(free)
        },
        getUp: () => getUp(),
        pose: strike,
        isOpen: sheet === name,
        open: () => setSheet(name),
        close: () => setSheet((now) => (now === name ? null : now)),
        openMap,
      },
  )
  /** The sheet that shows, if it is one of the game's own. */
  const ownSheet = isFeature(sheet) ? null : sheet
  const covered = ownSheet !== null || renamed !== null || Boolean(added.sheet)
  const looksOut = place === 'flat' && Boolean(added.lookout)
  const apps: Array<App> = [
    {
      id: 'shop',
      label: 'Shop',
      Icon: ShopIcon,
      on: 'both',
      run: () => setSheet('shop'),
    },
    {
      id: 'diary',
      label: 'Diary',
      Icon: DiaryIcon,
      on: 'both',
      run: () => setSheet('diary'),
    },
    ...added.apps,
    {
      id: 'clothes',
      label: 'Wardrobe',
      Icon: HangerIcon,
      on: 'phone',
      group: 'you',
      run: () => setSheet('wardrobe'),
    },
    {
      id: 'moves',
      label: 'Moves',
      Icon: RunIcon,
      on: 'phone',
      group: 'you',
      run: () => {
        setMapOpen(false)
        setMovesOpen(true)
        main.current?.focus()
      },
    },
    {
      id: 'leave',
      label: 'Leave',
      Icon: DoorIcon,
      on: 'phone',
      group: 'you',
      run: () => setSheet('leave'),
    },
  ]
  const onPhone = added.onPhone ?? (() => setSheet('phone'))
  const latestPhone = useRef(onPhone)
  latestPhone.current = onPhone
  const latestBeckon = useRef(added.beckon)
  latestBeckon.current = added.beckon
  const ownSpots = useSpots({
    house: home?.house ?? null,
    landing: landing ?? null,
    place,
    outfit,
    carrying,
    parcels,
    seat,
    petHome,
    run,
    seatIn,
    onSit: sit,
    onGetUp: () => getUp(),
    go,
    onCarry: setCarrying,
    onComputer: () => setSheet('computer'),
    onPhone,
    onCarrier: () => setSheet('name'),
  })
  const spots = added.alone ? added.spots : [...ownSpots, ...added.spots]
  mover.handsFull = carrying !== null
  const latestSpots = useRef(spots)
  latestSpots.current = spots
  const near: Spot | null =
    covered || overTown || looksOut || isDown
      ? null
      : (spots.find((spot) => spot.id === nearId) ?? null)
  const lookingAtMap = useRef(overTown)
  lookingAtMap.current = overTown
  const actions = near ? actionsAt(spots, near, walker) : []
  const choosing = near !== null && actions.length > 1 && choosingAt === near.id
  const offer = near && {
    at: near,
    actions,
    open: choosing,
    onOpen: (open: boolean) => setChoosingAt(open ? near.id : null),
  }
  // Closed for good once you walk away from it, or something covers it.
  useEffect(() => {
    if (!choosing) setChoosingAt(null)
  }, [choosing])
  const hasHome = useRef(false)
  hasHome.current = home !== null
  // At home, with empty hands and nothing going on. A reload puts you in the hall.
  const isIdle =
    home !== null &&
    place === 'flat' &&
    doing.state === 'free' &&
    !carrying &&
    !seat &&
    !covered &&
    !overTown &&
    !looksOut &&
    !dressing &&
    !added.alone &&
    !added.panel &&
    !added.call
  const isOutdated = useNewVersion(isIdle)
  // A new flat first asks for its second person. Once both have a face, it says
  // what the evening is about, until the pet has picked a lap for the first time.
  const intro =
    !liveHome || !me?.look || tonight?.last !== null
      ? null
      : !partner
        ? 'invite'
        : partner.look
          ? 'evening'
          : null
  const introFor =
    intro && isIdle && localStorage.getItem(CLOSED_CARD_KEYS[intro]) !== homeId
      ? intro
      : null
  useEffect(() => {
    if (introFor) setSheet(introFor)
  }, [introFor])
  const closeIntro = (card: keyof typeof CLOSED_CARD_KEYS) => {
    if (homeId) localStorage.setItem(CLOSED_CARD_KEYS[card], homeId)
    setSheet(null)
  }
  // Somebody came in while you were still looking at the link, or left again.
  const isShared = partner !== undefined
  useEffect(() => {
    const isOver = isShared ? 'invite' : 'evening'
    setSheet((now) => (now === isOver ? null : now))
  }, [isShared])
  const toggleMap = () => (mapOpen ? setMapOpen(false) : openMap())
  const latestMap = useRef(toggleMap)
  latestMap.current = toggleMap
  const latestOffer = useRef(offer)
  latestOffer.current = offer
  useEffect(() => {
    if (playing && !covered && !choosing && !looksOut) main.current?.focus()
  }, [playing, isLive, place, covered, choosing, looksOut])
  // Your body looks at the phone while you do.
  const usesPhone = sheet === 'phone'
  useEffect(() => {
    if (!usesPhone) return
    strike('text')
    return () => {
      // Unless the app you opened has given you something else to do.
      if (mover.doing?.id.endsWith('text')) strike(null)
    }
  }, [usesPhone])
  useKeys(
    playing &&
      isLive &&
      !covered &&
      !choosing &&
      !arriving &&
      !looksOut &&
      !isDown
      ? place
      : null,
    useRef({
      onUse: () => {
        const now = latestOffer.current
        if (!now) return
        if (now.actions.length > 1) now.onOpen(true)
        else now.at.run()
      },
      onDrop: () => !lookingAtMap.current && setCarrying(null),
      onMap: () => latestMap.current(),
      onMoves: () => setMovesOpen((open) => !open),
      canMove: () => !lookingAtMap.current,
      onPhone: () => hasHome.current && latestPhone.current(),
      onBeckon: () => latestBeckon.current?.run(),
    }).current,
  )

  const closeMoves = useCallback(() => setMovesOpen(false), [])

  const { isWebSocketConnected, hasEverConnected } = useConvexConnectionState()
  const step =
    // The carrier is all there is to walk to, so it shows from the start.
    (walked || homeless) && playing && !covered && !arriving
      ? nextStep({ home, place, carrying, parcels, spots })
      : null
  /** What the game itself has to say, before what the features have. */
  const ownIcons = (): Array<FeatureIcon> => {
    if (!home || !canLeave) return []
    const about = step
      ? [step]
      : petHome && !carrying
        ? complaints(
            home.house,
            parcels,
            kitchen?.away ?? {},
            waitingIn(post ?? {}),
            now,
          ).filter(
            // Out of the flat there is enough to do that is close by.
            ({ urgent }) => place === 'flat' || urgent,
          )
        : []
    const icons: Array<FeatureIcon> = about.map((one) => ({
      label: one.label,
      detail: one.detail,
      Icon: !('need' in one)
        ? PawIcon
        : one.need === 'food'
          ? BowlIcon
          : PlayIcon,
      run:
        one.opens && (one.opens === 'map' ? openMap : () => setSheet('shop')),
      urgent: 'urgent' in one,
      leads: !('need' in one) || one.need === 'food',
    }))
    if (petAt?.at === 'grandma')
      icons.push({
        label: `Fetch ${home.house.petName}`,
        detail: 'Grandma has it, on your landing.',
        Icon: PawIcon,
        leads: true,
      })
    if (partner && home.house.wallet < SHORT_OF_MONEY && !noWork(now))
      icons.push({
        label: 'Earn some money',
        detail: 'Pick a job on the map.',
        Icon: WorkIcon,
        leads: true,
        run: openMap,
      })
    return icons
  }
  const goalOpens = goal?.opens
  const toward: FeatureIcon | null =
    goal && canLeave && !step
      ? {
          label: goal.label,
          detail: goal.why,
          Icon: GOAL_ICONS[goal.about],
          run:
            goalOpens === 'map'
              ? openMap
              : goalOpens && (() => setSheet(goalOpens)),
        }
      : null

  const outside = place === 'town' || overTown || looksOut
  const hasBeenOut = useRef(false)
  if (home && outside) hasBeenOut.current = true

  if (!current && (isLoading || (isAuthenticated && !isLive)))
    return <Loading />

  // A pet that is lost or with grandma does not come along.
  const onTheWay = (
    <OnTheWay
      to={
        overTown
          ? 'map'
          : looksOut
            ? 'window'
            : place === 'town'
              ? 'town'
              : 'room'
      }
      room={ROOMS[place === 'town' ? 'flat' : place]}
      look={look}
      pet={
        place !== 'town' || !petHome || !home
          ? null
          : home.house.species === 'dog'
            ? 'dog'
            : 'cat'
      }
    />
  )

  return (
    <main
      ref={main}
      tabIndex={-1}
      // What you saw last time is only there to look at.
      inert={home !== null && !isLive}
      aria-label={
        playing
          ? place === 'town'
            ? 'Soltau. Walk with W, A, S, D or the arrow keys, use things with E, open the map with M.'
            : `${ROOMS[place]}. Walk with W, A, S, D or the arrow keys, use things with E, put them down with Q.`
          : TITLE
      }
      className="relative h-dvh overflow-hidden bg-[#232625] text-foreground outline-none"
    >
      <SceneBoundary>
        <Suspense
          fallback={!playing || place === 'flat' ? <Loading /> : onTheWay}
        >
          <Stage
            playing={playing}
            paused={dressing || looksOut}
            hidden={overTown}
            place={place}
            added={added}
            petHome={petHome}
            lap={
              petAt?.at !== 'lap'
                ? null
                : petAt.userId === me?._id
                  ? 'mine'
                  : 'partner'
            }
            flat={{
              boxes: Math.max(
                0,
                (home?.house.boxes ?? 0) -
                  [carrying, partnerHere?.carrying].filter((id) => id === 'box')
                    .length,
              ),
              floorBox: home?.house.floorBox ?? null,
              parcels,
              lovedToys: lovedToys(home?.house),
              bowl: hasFoodOut(home?.house, now) ? 'full' : 'empty',
            }}
            cat={
              !home || !playing
                ? null
                : {
                    petName: home.house.petName,
                    look: home.house.look,
                    lastReaction: home.house.lastReaction,
                    hungry:
                      !home.house.learned.some(
                        ({ verdict }) => verdict !== 'no',
                      ) ||
                      needLevel('food', home.house.needs.food, now) <=
                        NEED_ALARM_LEVEL,
                    bored:
                      needLevel('fun', home.house.needs.fun, now) <=
                      NEED_ALARM_LEVEL,
                  }
            }
            choosing={
              playing
                ? homeless && sheet === 'name'
                  ? petLook
                  : null
                : invite?.status === 'open'
                  ? invite.look
                  : // Not some other pet, while the invite is still loading.
                    joinCode && !invite
                    ? null
                    : PET_LOOKS[0].id
            }
            carrier={
              homeless && playing
                ? sheet === 'name'
                  ? 'open'
                  : 'closed'
                : null
            }
            landing={landing ?? null}
            look={look}
            carrying={carrying}
            partner={
              partnerInRoom && place !== 'town'
                ? {
                    spot: partnerInRoom,
                    live: partnerWalks
                      ? partnerAsleep
                      : inBed
                        ? undefined
                        : partnerNow,
                    // Nobody sleeps with their glasses on.
                    look: inBed
                      ? { ...partnerLook, glasses: null }
                      : partnerLook,
                    tag: partnerTag,
                    carrying: partnerInRoom.carrying,
                    inBed: Boolean(inBed) && !partnerWalks,
                    isAsleep: partnerWalks !== null,
                  }
                : null
            }
            sleepwalker={sleepwalker}
            neighbours={place === 'stairs' ? neighbours : []}
            spots={() => latestSpots.current}
            offer={place === 'town' ? null : offer}
            next={step}
            waiting={onTheWay}
            furnishing={<Loading />}
            onNear={setNearId}
            onWalked={() => {
              localStorage.setItem(HAS_WALKED_KEY, 'yes')
              setWalked(true)
            }}
          />
        </Suspense>
        {home && hasBeenOut.current && (
          <Suspense fallback={outside && onTheWay}>
            <Outdoors
              hidden={!outside}
              waiting={onTheWay}
              view={looksOut ? 'window' : overTown ? 'map' : 'walk'}
              from={mapFrom}
              hasList={!home.me.shift}
              paused={dressing}
              look={look}
              carrying={carrying}
              scenes={added.scenes.town}
              blocks={added.blocks.town}
              partner={
                partnerInTown
                  ? {
                      spot: partnerInTown,
                      live: partnerNow,
                      look: partnerLook,
                      tag: partnerTag,
                      carrying: partnerInTown.carrying,
                    }
                  : null
              }
              neighbours={neighbours}
              spots={() => latestSpots.current}
              offer={offer}
              onNear={setNearId}
            />
          </Suspense>
        )}
      </SceneBoundary>

      {home && looksOut && added.lookout}
      {home && overTown && (
        <TownMap
          {...home}
          from={mapFrom}
          partnerSpot={partnerInTown}
          outfit={outfit}
          pins={added.pins}
          run={run}
          go={(at) => go('town', at)}
          onHome={() =>
            place === 'flat' ? setMapOpen(false) : go('flat', inHall(outfit))
          }
        />
      )}
      {home && !deciding && (
        <Hud
          house={home.house}
          partner={others}
          place={place}
          {...toDo([...ownIcons(), ...added.icons], toward)}
          prize={tonight?.last === null ? prizeOf(home.house.petName) : null}
          wishesMet={tonight?.met ?? 0}
          mood={added.mood}
          mapOpen={overTown}
          phoneOpen={sheet === 'phone'}
          onMap={canLeave && !looksOut ? toggleMap : null}
          onPhone={onPhone}
          beckon={
            covered || overTown || looksOut || !added.beckon
              ? null
              : {
                  ...added.beckon,
                  run: () => {
                    added.beckon?.run()
                    // Or Space would call again instead of jumping.
                    main.current?.focus()
                  },
                }
          }
        >
          {!covered && added.call}
        </Hud>
      )}
      {home &&
        !deciding &&
        !covered &&
        !overTown &&
        !looksOut &&
        (added.panel ?? (
          <Hands
            house={home.house}
            place={place}
            carrying={carrying}
            more={added.inHand}
            hasCall={Boolean(added.call)}
            onPutBack={() => {
              setCarrying(null)
              main.current?.focus()
            }}
          />
        ))}
      {playing && movesOpen && walked && !covered && !overTown && !looksOut && (
        <MovePicker
          onGesture={(id) => {
            makeMove(id)
            // Back to the game, so that the keys keep working.
            main.current?.focus()
          }}
          onClose={closeMoves}
        />
      )}
      {playing &&
        place !== 'town' &&
        !walked &&
        !covered &&
        !overTown &&
        !carrying && (
          <WalkKeys
            why={homeless ? 'Somebody is waiting in the carrier' : null}
          />
        )}
      {homeless && !sheet && !deciding && (
        <div className="absolute top-4 right-4 z-20 flex gap-3.5">
          <Button
            className="h-11 px-4"
            variant="outline"
            onClick={() => setSheet('code')}
          >
            Enter invite code
          </Button>
          <IconButton label="Wardrobe" onClick={() => setSheet('wardrobe')}>
            <HangerIcon />
          </IconButton>
          <IconButton label="Leave" onClick={() => setSheet('leave')}>
            <DoorIcon />
          </IconButton>
        </div>
      )}

      {!isAuthenticated && !current && (!joinCode || invite) && (
        <SignIn
          title={
            invite?.status === 'open'
              ? `${invite.hostName} and ${invite.petName} are waiting`
              : joinCode && invite
                ? NO_ENTRY[invite.status === 'full' ? 'full' : 'missing']
                : TITLE
          }
          about={
            invite?.status === 'open'
              ? `Live with them. Every evening ${invite.petName} picks one lap: yours or ${invite.hostName}’s.`
              : joinCode
                ? 'Ask for a new link, or adopt a pet of your own.'
                : ABOUT
          }
          onSubmit={() => {
            joinOnArrival.current = invite?.status === 'open'
          }}
        />
      )}
      {isAuthenticated && deciding && invite && !alreadyIn && (
        <Card
          title={
            invite.status === 'open'
              ? home
                ? `Leave ${home.house.petName} for ${invite.petName}?`
                : `${invite.hostName} and ${invite.petName} are waiting`
              : NO_ENTRY[invite.status === 'full' ? 'full' : 'missing']
          }
        >
          <div className="grid gap-3.5">
            {invite.status === 'open' && (
              <Button
                className="h-12 text-base"
                onClick={() =>
                  void run(async () =>
                    hearNames(
                      await join({ joinCode: joinCode!, leaveCurrent: true }),
                    ),
                  )
                }
              >
                Move in
              </Button>
            )}
            <Button
              variant="outline"
              className="h-12 text-base"
              onClick={forgetInvite}
            >
              {home ? 'Stay home' : 'Adopt your own pet'}
            </Button>
          </div>
        </Card>
      )}

      {sheet === 'name' && homeless && (
        <Adopt
          look={petLook}
          onLook={setPetLook}
          problem={problem}
          onSubmit={(petName) =>
            void run(async () =>
              hearNames(await create({ petName, look: petLook })),
            )
          }
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'code' && homeless && (
        <OneField
          title="Move in"
          label="Code or link"
          button="Move in"
          empty="Paste the code first."
          problem={problem}
          onSubmit={(pasted) => {
            setSheet(null)
            void navigate({ search: { join: codeFrom(pasted) } })
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {home && (sheet === 'phone' || sheet === 'computer') && (
        <Apps
          key={sheet}
          on={sheet}
          apps={apps}
          onClose={() => setSheet(null)}
        />
      )}
      {home && renamed && !ownSheet && !arriving && (
        <RenamedSheet renamed={renamed} onClose={() => setRenamed(null)} />
      )}
      {home && !ownSheet && !renamed && !arriving && added.sheet}
      {home && sheet === 'shop' && (
        <Shop
          house={home.house}
          run={run}
          problem={problem}
          onClose={() => setSheet(null)}
        />
      )}
      {dressing && (
        <Wardrobe
          worn={me?.look ?? null}
          run={run}
          problem={problem}
          {...(arriving && { title: 'Pick your look' })}
          onClose={() => setSheet(null)}
        />
      )}
      {home && sheet === 'invite' && (
        <InviteSheet house={home.house} onClose={() => closeIntro('invite')} />
      )}
      {home && partner && sheet === 'evening' && (
        <EveningSheet
          house={home.house}
          partnerName={partner.name}
          onClose={() => closeIntro('evening')}
        />
      )}
      {home && sheet === 'diary' && <Diary onClose={() => setSheet(null)} />}
      {playing && me && sheet === 'leave' && (
        <Leave me={me} house={house} run={run} onClose={() => setSheet(null)} />
      )}
      {isOutdated && !covered && !dressing && (
        <Button
          className="absolute bottom-4 left-4 z-30 h-11 px-4"
          onClick={() => window.location.reload()}
        >
          Load the new version
        </Button>
      )}
      <Note
        waits={(hasEverConnected && !isWebSocketConnected) || isLate}
        text={
          hasEverConnected && !isWebSocketConnected
            ? 'Reconnecting'
            : isLate
              ? 'Connecting'
              : covered
                ? null
                : (problem ?? added.notice ?? news)
        }
      />
    </main>
  )
}

/** Whether something has taken long enough to say so. */
function useIsLate(isWaiting: boolean) {
  const [isLate, setIsLate] = useState(false)
  useEffect(() => {
    if (!isWaiting) return setIsLate(false)
    const timer = setTimeout(() => setIsLate(true), LATE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [isWaiting])
  return isLate
}

/** Where the map shows you while you are indoors. */
const DOORS_ON_MAP: Record<Place, { x: number; z: number } | null> = {
  town: null,
  flat: FRONT_DOOR,
  visit: FRONT_DOOR,
  stairs: FRONT_DOOR,
  jail: FRONT_DOOR,
  store: ENTRANCE,
  // The train takes you to this one, so it starts at the station.
  'permit-office': OUTSIDE.permit,
  'work-office': OUTSIDE.work,
  museum: MUSEUM,
  'museum-up': MUSEUM,
  'museum-top': MUSEUM,
}

const ROOMS = {
  flat: 'Your flat',
  visit: 'The neighbours’ flat',
  stairs: 'The stairs',
  jail: 'A cell',
  store: 'The supermarket',
  'permit-office': 'The Ausländerbehörde',
  'work-office': 'The Agentur für Arbeit',
  museum: 'The Spielmuseum',
  'museum-up': 'The Spielmuseum, upstairs',
  'museum-top': 'The Spielmuseum, in the yellow box',
}

const NO_ENTRY = {
  full: 'Two people already live there',
  missing: 'That invite does not work',
}

/** A finished bowl is soon empty. A refused one stays, as a reproach. */
function hasFoodOut(house: House | undefined, now: number) {
  const last = house?.lastReaction
  if (!last) return false
  if (last.kind === 'refused') return true
  return (last.kind === 'ate' || last.kind === 'loved') && now - last.at < 7_000
}

const lovedToys = (house?: House) =>
  house?.learned
    .filter(
      ({ itemId, verdict }) => verdict === 'loves' && house.inventory[itemId],
    )
    .map(({ itemId }) => itemId) ?? []

/** Things that happen by themselves: someone moving in, the courier, the bell, payday. */
function useNews(
  house: House | undefined,
  partnerName: string | undefined,
  shift: Me['shift'],
) {
  const [news, setNews] = useState<string | null>(null)
  const seen = useRef<{
    id: string
    partner?: string
    parcels: number
    rang: number
  }>(undefined)

  const id = house?._id
  const parcels = boxesOf(house?.deliveries ?? []).length
  const rang = house?.bell?.at ?? 0
  useEffect(() => {
    if (!id || !house) {
      seen.current = undefined
      return
    }
    const before = seen.current
    seen.current = { id, partner: partnerName, parcels, rang }
    if (before?.id !== id) return
    if (partnerName && !before.partner) setNews(`${partnerName} moved in`)
    else if (!partnerName && before.partner)
      setNews(`${before.partner} moved out`)
    else if (rang > before.rang && house.bell && house.building !== null) {
      doorbell()
      setNews(`${surname(house.building, house.bell.fromFlat)} rang`)
    }
    if (parcels < before.parcels) knock()
    // The rest of `house` changes all the time and is not news.
  }, [id, partnerName, parcels, rang])

  const worked = useRef<Me['shift']>(null)
  useEffect(() => {
    const before = worked.current
    worked.current = shift
    // Whoever leaves early or is locked up gets nothing.
    if (before && !shift && serverNow() >= before.endsAt)
      setNews(`${before.name} is done. ${formatSignedMoney(before.pay)}`)
  }, [shift])

  useEffect(() => {
    if (!news) return
    const timer = setTimeout(() => setNews(null), 4_000)
    return () => clearTimeout(timer)
  }, [news])
  return news
}
