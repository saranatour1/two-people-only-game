import { cn } from 'cn'
import { getRouteApi } from '@tanstack/react-router'
import {
  useConvex,
  useConvexAuth,
  useConvexConnectionState,
  useMutation,
} from 'convex/react'
import { useNeededQuery, useQuery } from './use-query'
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { api } from '~/lib/api'
import {
  NEED_ALARM_LEVEL,
  boxesOf,
  findItem,
  needLevel,
} from '../../convex/lib/catalog'
import { foodLevel } from '../../convex/lib/food'
import { MAX_HEALTH } from '../../convex/lib/health'
import { defaultLook } from '../../convex/lib/look'
import { PET_LOOKS, findPetLook } from '../../convex/lib/petLooks'
import type { Renamed } from '../../convex/lib/names'
import { waitingIn } from '../../convex/lib/post'
import { track } from './databuddy'
import { startSearch, stopSearch } from './flatmate-search'
import { codeFrom, inviteAbout, inviteAt, inviteTitle } from './invite'
import { useCallWhileClosing } from './use-call-while-closing'
import { SceneBoundary } from './scene-boundary'
import { doorbell, greet, knock, throughDoor } from './sound'
import { Loading } from './loading'
import { OnTheWay } from './on-the-way'
import { FRONT_DOOR, jobAt } from './outdoors/places'
import { landingOf } from './landing'
import { surname } from './surname'
import { complaints, staysInHandsOutside, parcelsOf, useSpots } from './spots'
import type { Seat } from './world/seats'
import type { House, Me } from './types'
import { serverNow } from './clock'
import { useAction } from './use-action'
import { useCurrent, useMemory } from './use-current'
import { prizeOf } from './goals'
import type { Goal } from './goals'
import { useNewVersion } from './new-version'
import { useGoal } from './use-goal'
import { nearestTo } from './nearby'
import { useNow } from './use-now'
import { usePlayers } from './use-players'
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
  isTyping,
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
import { ENTRANCE as BOWLING } from './features/bowling/places'
import { ENTRANCE as MUSEUM } from './features/museum/places'
import { ENTRANCE } from './features/store/places'
import { useDoing } from './use-doing'
import { isGone } from '../../convex/lib/doing'
import { Apps } from './ui/apps'
import { Adopt } from './ui/adopt'
import { Diary } from './ui/diary'
import { Card, OneField, SignIn } from './ui/entry'
import { FindFlatmate } from './ui/find-flatmate'
import { Hud, IconButton, Note, WalkKeys } from './ui/hud'
import { TouchControls } from './ui/touch-controls'
import { TouchHud } from './ui/touch-hud'
import { useTouch } from './touch'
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
import { EmailSheet } from './features/email'
import { PasskeysSheet } from './ui/passkeys-sheet'
import { EveningSheet, InviteSheet, RenamedSheet } from './ui/welcome'
import { useSheetsAhead } from './ui/on-demand'
import { Shop } from './ui/shop'
import { TownMap } from './ui/town-map'
import { Wardrobe } from './ui/wardrobe'
import { Button } from '~/components/ui/button'
import { formatSignedMoney } from '~/lib/format'
import { useHome } from './use-home'

const loadStage = () => import('./world/stage')
if (!import.meta.env.SSR) void loadStage().catch(() => undefined)
const Stage = lazy(loadStage)
const Outdoors = lazy(() => import('./outdoors/outdoors'))
const route = getRouteApi('/')
const HAS_WALKED_KEY = 'has-walked'
const TITLE = 'Two people, one pet'
const ABOUT = 'Share a flat with someone, and a pet that likes only one of you.'
const CLOSED_CARD_KEYS = {
  invite: 'closed-invite',
  evening: 'closed-evening',
} as const
const LATE_AFTER_MS = 2_000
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
  | 'passkeys'
  | 'name'
  | 'code'
  | 'flatmate'
  | 'invite'
  | 'evening'
  | 'add-email'
  | FeatureName
const LYING_ASLEEP = { gesture: { id: 'lie', count: 0 }, carrying: null }

export function Game() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const known = useCurrent()
  useMemory(known)
  const { current, isLive } = known
  const { join: joinCode } = route.useSearch()
  const navigate = route.useNavigate()
  const now = useNow()
  const sentInvite = useNeededQuery(
    api.households.invite,
    joinCode ? { joinCode } : 'skip',
  )
  const invite = inviteAt(sentInvite, now)
  const create = useMutation(api.households.create)
  const join = useMutation(api.households.join)
  const renewCode = useMutation(api.households.renewCode)
  const skipEmail = useMutation(api.email.skip)
  const convex = useConvex()
  const callWhileClosing = useCallWhileClosing()
  const { problem, run } = useAction()

  const [place, setPlace] = useState<Place>('flat')
  const [carrying, setCarrying] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [renamed, setRenamed] = useState<Renamed | null>(null)
  const [movesOpen, setMovesOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [nearId, setNearId] = useState<string | null>(null)
  const [choosingAt, setChoosingAt] = useState<string | null>(null)
  const [petLook, setPetLook] = useState(PET_LOOKS[0].id)
  const [walked, setWalked] = useState(
    () => localStorage.getItem(HAS_WALKED_KEY) !== null,
  )
  const main = useRef<HTMLElement>(null)
  const touch = useTouch()

  const me = current?.me ?? null
  const house = current?.house ?? null
  const homeless = me !== null && house === null
  const home = me && house ? { me, house } : null
  const liveHome = isLive ? home : null
  const isLate = useIsLate(home !== null && !isLive)
  useSheetsAhead(liveHome !== null)
  const alreadyIn = invite?.status === 'yours'
  const outfit = home && home.house.players[0]?._id !== home.me._id ? 1 : 0
  const otherOutfit = outfit ? 0 : 1
  const look = me?.look ?? defaultLook(outfit)
  const deciding = Boolean(joinCode) && !alreadyIn
  const playing = (homeless || home !== null) && !deciding
  const working = Boolean(home?.me.shift)
  const doingOf = useDoing(home?.house, now)
  const doing = doingOf(home?.me._id)
  const inJail = doing.state === 'jail'
  const isDown = doing.state === 'down'
  const mapFrom = home?.me.shift ? jobAt(home.me.shift) : DOORS_ON_MAP[place]
  const canLeave = doing.state === 'free' && place !== 'jail'
  const overTown =
    home !== null && ((mapOpen && canLeave) || (place === 'town' && working))
  const seat = useSeat()
  const petAt =
    useHome('pet', home ? { householdId: home.house._id } : 'skip') ?? null
  const petHome = petAt === null || petAt.at === 'flat' || petAt.at === 'lap'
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

  const joinOnArrival = useRef(false)
  useEffect(() => {
    if (!homeless || !joinCode || !joinOnArrival.current) return
    joinOnArrival.current = false
    void run(async () => {
      hearNames(await join({ joinCode }))
      track('flat_joined', { via: 'invite' })
    })
  }, [homeless, joinCode, join, run, hearNames])

  const homeId = home?.house._id ?? (homeless ? 'empty' : null)
  useEffect(() => {
    standAt(inHall(outfit))
    setPlace('flat')
    setCarrying(null)
    setSheet(null)
  }, [homeId])
  const workedFrom = useRef<string | null>(null)
  useEffect(() => {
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
  }, [homeId, working, inJail])

  const partner = home?.house.players.find((one) => one._id !== home.me._id)
  const onlineUntil = useQuery(api.presence.onlineUntil, liveHome ? {} : 'skip')
  const { partnerSpot, partnerNow, setAudience } = usePresence(
    liveHome?.house._id,
    place,
    carrying,
    onlineUntil ?? null,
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
  const partnerSeen =
    partner?.online &&
    !partner.shift &&
    !isGone(partnerDoing.state) &&
    (partnerDoing.state === 'jail') ===
      (partnerSpot?.place === 'jail' && behindBars(partnerSpot))
      ? partnerSpot
      : null
  const isPartnerNextDoor =
    partnerSeen?.place === 'visit' && visits?.partnerIn !== visits?.mine?.flat
  const partnerHere = isPartnerNextDoor ? null : partnerSeen
  const onBunk = partnerDoing.state === 'jail' && !partner?.online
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
  const partnerDoor =
    partnerSeen &&
    partnerDoing.state === 'free' &&
    !['flat', 'jail'].includes(partnerSeen.place)
      ? DOORS_ON_MAP[partnerSeen.place]
      : null
  const takenId = partnerInRoom && seatAt(allSeats(), place, partnerInRoom)?.id
  useEffect(() => {
    if (outfit && seat && seat.id === takenId) getUp()
  }, [outfit, seat, takenId])
  const seatIn = (group: string) =>
    freeSeat(allSeats(), {
      group,
      place,
      outfit,
      at: walker,
      taken: [partnerInRoom, ...neighbours.map(({ spot }) => spot)].flatMap(
        (at) => (at && seatAt(allSeats(), place, at)?.id) ?? [],
      ),
    })
  const toldLanding = useQuery(
    api.neighbours.landing,
    liveHome && place === 'stairs'
      ? { householdId: liveHome.house._id }
      : 'skip',
  )
  const landing = home && landingOf(toldLanding, home.house)
  const people = useQuery(
    api.neighbours.people,
    liveHome && place === 'stairs'
      ? { householdId: liveHome.house._id }
      : 'skip',
  )
  const steps = useQuery(api.neighbours.steps, people?.length ? {} : 'skip')
  const players = usePlayers(
    liveHome !== null && place === 'town',
    liveHome !== null && overTown,
    now,
  )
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
  const inTown = (players ?? []).flatMap(({ step, ...one }) =>
    step && one.isUp && one.doing.state === 'free' ? [{ ...one, ...step }] : [],
  )
  const [followers] = useState(newFollowers)
  followers.hear([...about, ...inTown.map((one) => [one.id, one] as const)])
  const neighbours =
    place === 'town'
      ? nearestTo(walker, inTown, ({ spot }) => spot).map(
          ({ id, name, second, look, spot }) => ({
            id,
            spot,
            live: () => followers.now(id),
            look,
            tag: { name, second },
            carrying: spot.carrying,
          }),
        )
      : [...about]
          .filter(
            ([, { spot, awayUntil }]) =>
              spot.place === place && awayUntil <= now,
          )
          .map(([id, { flat, resident, look, spot }]) => ({
            id,
            spot,
            live: () => followers.now(id),
            look: look ?? defaultLook(resident ? 1 : 0),
            tag: {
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
          : place === 'town' && players?.length
            ? 'apart'
            : 'alone',
  )
  const news = useNews(liveHome?.house, partner, liveHome?.me.shift ?? null)

  const parcels = parcelsOf(home?.house, [
    carrying,
    partnerHere?.carrying ?? null,
  ])
  const sit = (on: Seat) => {
    if (on.pose === 'lie') setCarrying(null)
    sitOn(on)
  }
  const go = (
    to: Place,
    at: { x: number; z: number; turn: number },
    how?: 'silently',
  ) => {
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
        place: partnerSeen?.place ?? null,
        spot: partnerHere,
        now: partnerNow,
      }
    : null
  const kitchen = useHome(
    'kitchen',
    home ? { householdId: home.house._id } : 'skip',
  )
  const conditions = useHome(
    'players',
    home ? { householdId: home.house._id } : 'skip',
  )
  const conditionOf = (id: string | undefined) => {
    const one = conditions?.find(({ _id }) => _id === id)
    return {
      health: one?.health ?? MAX_HEALTH,
      food: foodLevel(one?.food, one?.asleepSince, now),
    }
  }
  const post = useHome('post', home ? { householdId: home.house._id } : 'skip')
  const tonight = useHome(
    'favourite',
    home ? { householdId: home.house._id } : 'skip',
  )
  const goal = useGoal(home, {
    partner: others,
    petAt,
    seat,
    carrying,
    parcels,
    now,
  })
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
  const chat =
    home && !deciding && !looksOut && (!overTown || working) ? added.chat : null
  const latestChat = useRef(chat)
  latestChat.current = chat
  const ownSpots = useSpots({
    house: home?.house ?? null,
    landing,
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
  useEffect(() => {
    if (!choosing) setChoosingAt(null)
  }, [choosing])
  const hasHome = useRef(false)
  hasHome.current = home !== null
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
  const myEmail = useQuery(api.email.mine, liveHome ? {} : 'skip')
  const hadCard = useRef(false)
  if (homeless || introFor) hadCard.current = true
  const asksEmail =
    playing &&
    isIdle &&
    liveHome !== null &&
    tonight !== undefined &&
    Boolean(me?.look) &&
    Boolean(myEmail?.asks) &&
    !hadCard.current
  useEffect(() => {
    if (!asksEmail) return
    hadCard.current = true
    setSheet('add-email')
  }, [asksEmail])
  const closeIntro = (card: keyof typeof CLOSED_CARD_KEYS) => {
    if (homeId) localStorage.setItem(CLOSED_CARD_KEYS[card], homeId)
    setSheet(null)
  }
  const isShared = partner !== undefined
  useEffect(() => {
    const isOver = isShared ? 'invite' : 'evening'
    setSheet((now) => (now === isOver ? null : now))
  }, [isShared])
  const toggleMap = () => {
    if (!mapOpen) return openMap()
    setMapOpen(false)
    main.current?.focus()
  }
  const latestMap = useRef(toggleMap)
  latestMap.current = toggleMap
  const latestOffer = useRef(offer)
  latestOffer.current = offer
  useEffect(() => {
    if (!playing || covered || choosing || looksOut) return
    if (!isTyping(document.activeElement)) main.current?.focus()
  }, [playing, isLive, place, covered, choosing, looksOut])
  const usesPhone = sheet === 'phone'
  useEffect(() => {
    if (!usesPhone) return
    strike('text')
    return () => {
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
      onWrite: () => latestChat.current?.write(),
      onSwap: () => latestChat.current?.swap(),
    }).current,
  )

  const closeMoves = useCallback(() => setMovesOpen(false), [])

  const { isWebSocketConnected, hasEverConnected } = useConvexConnectionState()
  const feeds =
    goal?.about === 'food' ||
    goal?.hasNoFood ||
    findItem(partnerHere?.carrying ?? '')?.kind === 'food'
  const ownIcons = (): Array<FeatureIcon> => {
    if (!home || !canLeave) return []
    const about =
      petHome && !carrying
        ? complaints(
            home.house,
            parcels,
            kitchen?.away ?? {},
            waitingIn(post ?? {}),
            now,
          ).filter(
            ({ need, urgent }) =>
              (place === 'flat' || urgent) &&
              !(need === 'food' ? feeds : goal?.about === 'play'),
          )
        : []
    const icons: Array<FeatureIcon> = about.map((one) => ({
      label: one.label,
      detail: one.detail,
      Icon: one.need === 'food' ? BowlIcon : PlayIcon,
      run:
        one.opens && (one.opens === 'map' ? openMap : () => setSheet('shop')),
      urgent: one.urgent,
      leads: one.need === 'food',
    }))
    if (petAt?.at === 'grandma')
      icons.push({
        label: `Fetch ${home.house.petName}`,
        detail: 'Grandma has it, on your landing.',
        Icon: PawIcon,
        leads: true,
      })
    if (home.house.wallet < SHORT_OF_MONEY && !noWork(now))
      icons.push({
        label: 'Earn some money',
        detail: 'Pick a job on the map.',
        Icon: WorkIcon,
        run: openMap,
      })
    return icons
  }
  const isGoalAtHome = goal?.at !== undefined && place !== 'flat'
  const goalOpens = isGoalAtHome && goal.opens !== 'shop' ? 'map' : goal?.opens
  const toward: FeatureIcon | null =
    goal && canLeave
      ? {
          label: goal.label,
          detail:
            isGoalAtHome && goalOpens === 'map'
              ? 'Go home first.'
              : ((touch ? goal.whyOnTouch : undefined) ?? goal.why),
          Icon: GOAL_ICONS[goal.about],
          run:
            goalOpens === 'map'
              ? openMap
              : goalOpens && (() => setSheet(goalOpens)),
        }
      : null
  const list = toDo([...ownIcons(), ...added.icons], toward)
  const goalSpot =
    toward !== null && list.next === toward && tonight?.last === null
      ? spots.find(({ id }) => id === goal?.at)
      : undefined
  const marked =
    !playing || covered || arriving
      ? undefined
      : homeless
        ? spots.find(({ id }) => id === 'carrier')
        : goalSpot
  const isThere =
    marked !== undefined && actions.some(({ id }) => id === marked.id)

  const outside = (place === 'town' && !working) || looksOut
  const hasBeenOut = useRef(false)
  if (home && outside) hasBeenOut.current = true

  if (!current && (isLoading || (isAuthenticated && !isLive)))
    return <Loading />

  const beckon =
    covered || overTown || looksOut || !added.beckon
      ? null
      : {
          ...added.beckon,
          run: () => {
            added.beckon?.run()
            main.current?.focus()
          },
        }
  const you = home && {
    look,
    second: home.house.players[1]?._id === home.me._id,
    ...conditionOf(home.me._id),
  }
  const hud = (house: House) => ({
    house,
    partner: others,
    partnerHealth: conditionOf(others?.id).health,
    place,
    ...list,
    prize: tonight?.last === null ? prizeOf(house.petName) : null,
    wishesMet: tonight?.met ?? 0,
    mood: added.mood,
    meter: added.meter,
    mapOpen: overTown,
    onMap: canLeave && !looksOut ? toggleMap : null,
    onPhone,
    onRenewCode: () => {
      void run(() => renewCode())
      main.current?.focus()
    },
  })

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
      inert={home !== null && !isLive}
      aria-label={
        playing
          ? touch
            ? place === 'town'
              ? 'Soltau'
              : ROOMS[place]
            : place === 'town'
              ? 'Soltau. Walk with W, A, S, D or the arrow keys, use things with E, open the map with M.'
              : `${ROOMS[place]}. Walk with W, A, S, D or the arrow keys, use things with E, put them down with Q.`
          : TITLE
      }
      className="relative h-full text-foreground outline-none"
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
                  : joinCode && !invite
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
            landing={landing}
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
            offer={place === 'town' || touch ? null : offer}
            next={marked && !isThere ? marked : null}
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
              view={looksOut ? 'window' : 'walk'}
              isBehindMap={overTown}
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
              offer={touch ? null : offer}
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
          partnerStatus={others}
          partnerSpot={partnerInTown}
          partnerDoor={partnerDoor}
          players={players}
          playerNow={followers.now}
          doors={DOORS_ON_MAP}
          outfit={outfit}
          pins={added.pins}
          run={run}
          go={(at) => go('town', at)}
          onHome={() =>
            place === 'flat' ? setMapOpen(false) : go('flat', inHall(outfit))
          }
          waiting={onTheWay}
        />
      )}
      {home && !deciding && touch && (
        <TouchHud
          {...hud(home.house)}
          unread={added.chat?.unread ?? 0}
          onChat={() => chat?.write()}
        >
          {!covered && added.call}
        </TouchHud>
      )}
      {home && you && !deciding && !touch && (
        <Hud
          {...hud(home.house)}
          you={you}
          phoneOpen={sheet === 'phone'}
          beckon={beckon}
        >
          {!covered && added.call}
        </Hud>
      )}
      {home &&
        !deciding &&
        !covered &&
        !overTown &&
        !looksOut &&
        (added.panel ??
          added.dash ??
          (touch ? null : (
            <Hands
              house={home.house}
              place={place}
              carrying={carrying}
              more={added.inHand}
              yields={Boolean(added.call) || (chat?.isOpen ?? false)}
              onPutBack={() => {
                setCarrying(null)
                main.current?.focus()
              }}
            />
          )))}
      {touch &&
        playing &&
        !arriving &&
        !covered &&
        !overTown &&
        !looksOut &&
        !isDown &&
        !added.panel && (
          <TouchControls
            house={home?.house ?? null}
            you={you}
            offer={offer}
            walked={walked}
            carrying={carrying}
            inHand={added.inHand}
            tricks={added.tricks}
            beckon={beckon}
            work={added.work}
            chatOpen={chat?.isOpen ?? false}
            onMap={home && canLeave ? toggleMap : null}
            onPhone={home && onPhone}
            onPutBack={() => setCarrying(null)}
          />
        )}
      {playing &&
        movesOpen &&
        (walked || touch) &&
        !covered &&
        !overTown &&
        !looksOut && (
          <MovePicker
            onGesture={(id) => {
              makeMove(id)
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
        <div className="pointer-events-none absolute top-4 right-4 left-4 z-20 flex flex-wrap-reverse justify-end gap-3.5 *:pointer-events-auto *:flex *:gap-3.5">
          <div>
            <Button
              className="h-11 px-4"
              variant="outline"
              onClick={() => {
                setSheet('flatmate')
                startSearch({ convex, callWhileClosing, onRenamed: hearNames })
              }}
            >
              Find a flatmate
            </Button>
            <Button
              className="h-11 px-4"
              variant="outline"
              onClick={() => setSheet('code')}
            >
              Enter invite code
            </Button>
          </div>
          <div>
            <IconButton label="Wardrobe" onClick={() => setSheet('wardrobe')}>
              <HangerIcon />
            </IconButton>
            <IconButton label="Leave" onClick={() => setSheet('leave')}>
              <DoorIcon />
            </IconButton>
          </div>
        </div>
      )}

      {!isAuthenticated && !current && (!joinCode || invite) && (
        <SignIn
          title={joinCode && invite ? inviteTitle(invite) : TITLE}
          about={joinCode && invite ? inviteAbout(invite) : ABOUT}
          onSubmit={() => {
            joinOnArrival.current = invite?.status === 'open'
          }}
        />
      )}
      {isAuthenticated && deciding && invite && !alreadyIn && (
        <Card
          title={
            invite.status === 'open' && home
              ? `Leave ${home.house.petName} for ${invite.petName}?`
              : inviteTitle(invite)
          }
        >
          <div className="grid gap-3.5">
            {invite.status === 'open' && (
              <Button
                className="h-12 text-base"
                onClick={() =>
                  void run(async () => {
                    hearNames(
                      await join({ joinCode: joinCode!, leaveCurrent: true }),
                    )
                    track('flat_joined', { via: 'invite' })
                  })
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
            void run(async () => {
              hearNames(await create({ petName, look: petLook }))
              track('pet_adopted', { species: findPetLook(petLook).species })
            })
          }
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'flatmate' && homeless && (
        <FindFlatmate
          onClose={() => {
            setSheet(null)
            stopSearch(convex)
          }}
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
      {renamed && !arriving && (!ownSheet || sheet === 'flatmate') && (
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
        <InviteSheet
          house={home.house}
          now={now}
          onRenew={() => void run(() => renewCode())}
          onClose={() => closeIntro('invite')}
        />
      )}
      {home && partner && sheet === 'evening' && (
        <EveningSheet
          house={home.house}
          partnerName={partner.name}
          onClose={() => closeIntro('evening')}
        />
      )}
      {home && sheet === 'add-email' && (
        <EmailSheet
          asks
          confirmed={myEmail?.email ?? null}
          onClose={() => {
            setSheet(null)
            void skipEmail()
          }}
        />
      )}
      {home && sheet === 'diary' && <Diary onClose={() => setSheet(null)} />}
      {playing && me && sheet === 'leave' && (
        <Leave
          me={me}
          house={house}
          run={run}
          onPasskeys={() => setSheet('passkeys')}
          onClose={() => setSheet(null)}
        />
      )}
      {playing && sheet === 'passkeys' && (
        <PasskeysSheet onClose={() => setSheet(null)} />
      )}
      <div
        className={cn(
          'pointer-events-none absolute left-4 z-10 grid justify-items-start gap-4 max-lg:bottom-18 touch:right-3 touch:bottom-3 touch:left-3 touch:z-30 sideways:top-3 sideways:right-auto sideways:w-75 sideways:grid-rows-1',
          overTown ? 'bottom-11' : 'bottom-5',
          chat?.isOpen && 'max-md:bottom-28 max-md:z-30',
        )}
      >
        {isOutdated && !covered && !dressing && (
          <Button
            className="pointer-events-auto h-11 px-4 touch:fixed touch:top-[calc(7.5rem+env(safe-area-inset-top))] touch:right-[calc(0.75rem+env(safe-area-inset-right))]"
            onClick={() => window.location.reload()}
          >
            Load the new version
          </Button>
        )}
        {chat?.panel}
      </div>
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

function useIsLate(isWaiting: boolean) {
  const [isLate, setIsLate] = useState(false)
  useEffect(() => {
    if (!isWaiting) return setIsLate(false)
    const timer = setTimeout(() => setIsLate(true), LATE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [isWaiting])
  return isLate
}

const DOORS_ON_MAP: Record<Place, { x: number; z: number } | null> = {
  town: null,
  flat: FRONT_DOOR,
  visit: FRONT_DOOR,
  stairs: FRONT_DOOR,
  jail: FRONT_DOOR,
  store: ENTRANCE,
  'permit-office': OUTSIDE.permit,
  'work-office': OUTSIDE.work,
  bowling: BOWLING,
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
  bowling: 'The bowling alley',
  museum: 'The Spielmuseum',
  'museum-up': 'The Spielmuseum, upstairs',
  'museum-top': 'The Spielmuseum, in the yellow box',
}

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

function useNews(
  house: House | undefined,
  partner: House['players'][number] | undefined,
  shift: Me['shift'],
) {
  const [news, setNews] = useState<string | null>(null)
  const seen = useRef<{
    id: string
    partner?: string
    isPartnerOnline: boolean
    parcels: number
    rang: number
  }>(undefined)

  const id = house?._id
  const partnerName = partner?.name
  const isPartnerOnline = partner?.online ?? false
  const parcels = boxesOf(house?.deliveries ?? []).length
  const rang = house?.bell?.at ?? 0
  useEffect(() => {
    if (!id || !house) {
      seen.current = undefined
      return
    }
    const before = seen.current
    seen.current = {
      id,
      partner: partnerName,
      isPartnerOnline,
      parcels,
      rang,
    }
    if (before?.id !== id) return
    if (isPartnerOnline && !before.isPartnerOnline) greet()
    if (partnerName && !before.partner) setNews(`${partnerName} moved in`)
    else if (!partnerName && before.partner)
      setNews(`${before.partner} moved out`)
    else if (rang > before.rang && house.bell && house.building !== null) {
      doorbell()
      setNews(`${surname(house.building, house.bell.fromFlat)} rang`)
    }
    if (parcels < before.parcels) knock()
  }, [id, partnerName, isPartnerOnline, parcels, rang])

  const worked = useRef<Me['shift']>(null)
  useEffect(() => {
    const before = worked.current
    worked.current = shift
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
