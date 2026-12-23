import { useAuthActions } from '@convex-dev/auth/react'
import { getRouteApi } from '@tanstack/react-router'
import {
  useConvexAuth,
  useConvexConnectionState,
  useMutation,
  useQuery,
} from 'convex/react'
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../convex/_generated/api'
import { NEED_ALARM_LEVEL, needLevel } from '../../convex/lib/catalog'
import { defaultLook } from '../../convex/lib/look'
import { PET_LOOKS } from '../../convex/lib/petLooks'
import { codeFrom } from './invite'
import { SceneBoundary } from './scene-boundary'
import { doorbell, knock } from './sound'
import { Splash } from './splash'
import { homeStep } from './outdoors/places'
import { surname } from './surname'
import { nextStep, parcelsOf, useSpots } from './spots'
import type { House } from './types'
import { useAction } from './use-action'
import { useNow } from './use-now'
import { usePresence } from './use-presence'
import { inHall } from './world/levels'
import type { Place } from './world/levels'
import type { Spot } from './world/stage'
import { MovePicker } from './features/moves/picker'
import { gesture } from './features/moves/movement'
import { mover, standAt, useKeys } from './world/walker'
import { Adopt } from './ui/adopt'
import { Diary } from './ui/diary'
import { Card, OneField, SignIn } from './ui/entry'
import { Hud, IconButton, Note, WalkKeys } from './ui/hud'
import { DoorIcon, HangerIcon } from './ui/icons'
import { Leave } from './ui/leave'
import { Shop } from './ui/shop'
import { TownMap } from './ui/town-map'
import { Wardrobe } from './ui/wardrobe'
import { Button } from '~/components/ui/button'

const Stage = lazy(() => import('./world/stage'))
const Outdoors = lazy(() => import('./outdoors/outdoors'))
const route = getRouteApi('/')
const WALKED = 'has-walked'
const TITLE = 'Two people, one pet'

type Sheet = 'shop' | 'diary' | 'wardrobe' | 'leave' | 'name' | 'code'

export function Game() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const signedIn = isAuthenticated ? {} : 'skip'
  const me = useQuery(api.users.me, signedIn)
  const house = useQuery(api.households.current, signedIn)
  const { join: joinCode } = route.useSearch()
  const navigate = route.useNavigate()
  const invite = useQuery(
    api.households.invite,
    joinCode ? { joinCode } : 'skip',
  )
  const { signOut } = useAuthActions()
  const create = useMutation(api.households.create)
  const join = useMutation(api.households.join)
  const { problem, run } = useAction()

  const [place, setPlace] = useState<Place>('flat')
  const [carrying, setCarrying] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [movesOpen, setMovesOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [nearId, setNearId] = useState<string | null>(null)
  const [petLook, setPetLook] = useState(PET_LOOKS[0].id)
  const [petted, setPetted] = useState(false)
  const [walked, setWalked] = useState(
    () => localStorage.getItem(WALKED) !== null,
  )
  const main = useRef<HTMLElement>(null)

  const ready = isAuthenticated && me !== undefined && house !== undefined
  const homeless = ready && me !== null && house === null
  const home = ready && me && house ? { me, house } : null
  const alreadyIn = invite?.status === 'yours'
  // An invite waits for an answer, except the one to your own flat.
  const outfit = home && home.house.players[0]?._id !== home.me._id ? 1 : 0
  const otherOutfit = outfit ? 0 : 1
  const look = me?.look ?? defaultLook(outfit)
  const deciding = Boolean(joinCode) && !alreadyIn
  const playing = (homeless || home !== null) && !deciding
  const working = Boolean(home?.me.shift)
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

  // Signing up from an invite moves you in as well: one form, one button.
  const joinOnArrival = useRef(false)
  useEffect(() => {
    if (!homeless || !joinCode || !joinOnArrival.current) return
    joinOnArrival.current = false
    void run(() => join({ joinCode }))
  }, [homeless, joinCode, join, run])

  // Everyone comes in through the front door.
  const homeId = home?.house._id ?? (homeless ? 'empty' : null)
  useEffect(() => {
    standAt(inHall(outfit))
    setPlace('flat')
    setCarrying(null)
    setSheet(null)
    // Only when the flat changes, not when the partner list does.
  }, [homeId])
  // Work happens in town, and ends back in your own hallway.
  useEffect(() => {
    setMapOpen(false)
    if (working) {
      // After a reload you are nowhere yet, so wait by your own door.
      if (place !== 'town') standAt(homeStep(outfit))
      setPlace('town')
    } else {
      setPlace((now) => (now === 'town' ? 'flat' : now))
      standAt(inHall(outfit))
    }
    setCarrying(null)
  }, [working])
  useEffect(() => {
    if (playing && !sheet) main.current?.focus()
  }, [playing, place, sheet])
  useEffect(() => {
    if (!petted) return
    const timer = setTimeout(() => setPetted(false), 1_800)
    return () => clearTimeout(timer)
  }, [petted])

  const partnerSpot = usePresence(home?.house._id, place, carrying)
  const partner = home?.house.players.find((one) => one._id !== home.me._id)
  const partnerLook = partner?.look ?? defaultLook(otherOutfit)
  const partnerHere =
    partner?.online && !partner.shift && partnerSpot ? partnerSpot : null
  const partnerInRoom = partnerHere?.place === place ? partnerHere : null
  const landing = useQuery(
    api.neighbours.landing,
    home && place === 'stairs' ? { householdId: home.house._id } : 'skip',
  )
  const news = useNews(home?.house, partner?.name)

  const parcels = parcelsOf(home?.house, [
    carrying,
    partnerHere?.carrying ?? null,
  ])
  const spots = useSpots({
    house: home?.house ?? null,
    landing: landing ?? null,
    place,
    outfit,
    carrying,
    parcels,
    run,
    go: (to, at) => {
      standAt(at)
      setPlace(to)
      setMapOpen(false)
      setNearId(null)
    },
    onCarry: setCarrying,
    onShop: () => setSheet('shop'),
    onPet: () => setPetted(true),
    onCarrier: () => setSheet('name'),
  })
  mover.handsFull = carrying !== null
  const latestSpots = useRef(spots)
  latestSpots.current = spots
  const overTown = place === 'town' && (mapOpen || working)
  const near: Spot | null =
    sheet || overTown
      ? null
      : (spots.find((spot) => spot.id === nearId) ?? null)
  const latestNear = useRef(near)
  latestNear.current = near
  const lookingAtMap = useRef(overTown)
  lookingAtMap.current = overTown
  useKeys(
    playing && !sheet && !arriving ? place : null,
    useRef({
      onUse: () => latestNear.current?.run(),
      onDrop: () => setCarrying(null),
      onMap: () => setMapOpen((open) => !open),
      onMoves: () => setMovesOpen((open) => !open),
      canMove: () => !lookingAtMap.current,
    }).current,
  )

  const closeMoves = useCallback(() => setMovesOpen(false), [])

  const now = useNow()
  const { isWebSocketConnected, hasEverConnected } = useConvexConnectionState()
  const step =
    walked && playing && !sheet
      ? nextStep({ home, place, carrying, parcels, spots })
      : null

  if (isLoading || (isAuthenticated && !ready)) return <Splash />

  return (
    <main
      ref={main}
      tabIndex={-1}
      aria-label={
        playing
          ? place === 'town'
            ? 'Soltau. Walk with W, A, S, D or the arrow keys, use things with E, open the map with M.'
            : 'Your flat. Walk with W, A, S, D or the arrow keys, use things with E, put them down with Q.'
          : TITLE
      }
      className="relative h-dvh overflow-hidden bg-[#232625] text-foreground outline-none"
    >
      <SceneBoundary>
        <Suspense fallback={<Splash />}>
          <Stage
            playing={playing}
            paused={dressing}
            place={place}
            flat={{
              boxes: Math.max(
                0,
                (home?.house.boxes ?? 0) -
                  [carrying, partnerHere?.carrying].filter((id) => id === 'box')
                    .length,
              ),
              parcels,
              lovedToys: lovedToys(home?.house),
              bowl: hasFoodOut(home?.house, now) ? 'full' : 'empty',
            }}
            cat={
              homeless
                ? null
                : home
                  ? {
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
                      petted,
                    }
                  : invite?.status === 'open'
                    ? { ...DEMO_CAT, look: invite.look }
                    : DEMO_CAT
            }
            choosing={homeless && sheet === 'name' ? petLook : null}
            carrier={homeless ? (sheet === 'name' ? 'open' : 'closed') : null}
            landing={landing ?? null}
            look={look}
            carrying={carrying}
            partner={
              partnerInRoom && place !== 'town'
                ? {
                    spot: partnerInRoom,
                    look: partnerLook,
                    carrying: partnerInRoom.carrying,
                  }
                : null
            }
            spots={() => latestSpots.current}
            near={place === 'town' ? null : near}
            next={step}
            onNear={setNearId}
            onWalked={() => {
              localStorage.setItem(WALKED, 'yes')
              setWalked(true)
            }}
          />
        </Suspense>
        {home && place === 'town' && (
          <Suspense fallback={null}>
            <Outdoors
              view={overTown ? 'map' : 'walk'}
              paused={dressing}
              look={look}
              partner={
                partnerInRoom
                  ? {
                      spot: partnerInRoom,
                      look: partnerLook,
                      carrying: null,
                    }
                  : null
              }
              spots={() => latestSpots.current}
              near={near}
              onNear={setNearId}
            />
          </Suspense>
        )}
      </SceneBoundary>

      {home && place === 'town' && (
        <TownMap
          {...home}
          open={overTown}
          partnerSpot={partnerInRoom}
          run={run}
          onOpen={setMapOpen}
          onHome={() => {
            standAt(inHall(outfit))
            setPlace('flat')
          }}
        />
      )}
      {home && !deciding && (
        <Hud
          {...home}
          onMoves={() => {
            setMovesOpen((open) => !open)
            main.current?.focus()
          }}
          onDiary={() => setSheet('diary')}
          onWardrobe={() => setSheet('wardrobe')}
          onLeave={() => setSheet('leave')}
        />
      )}
      {playing && movesOpen && walked && !sheet && !overTown && (
        <MovePicker
          onGesture={(id) => {
            gesture(mover, id)
            // Back to the game, so that the keys keep working.
            main.current?.focus()
          }}
          onClose={closeMoves}
        />
      )}
      {playing && place !== 'town' && !walked && !sheet && <WalkKeys />}
      {homeless && !sheet && !deciding && (
        <div className="absolute top-4 right-4 z-20 flex gap-2">
          <Button
            className="h-11 bg-card px-4 text-card-foreground shadow-md hover:bg-muted"
            onClick={() => setSheet('code')}
          >
            I have a code
          </Button>
          <IconButton label="Wardrobe" onClick={() => setSheet('wardrobe')}>
            <HangerIcon />
          </IconButton>
          <IconButton label="Sign out" onClick={() => void signOut()}>
            <DoorIcon />
          </IconButton>
        </div>
      )}

      {!isAuthenticated && (!joinCode || invite) && (
        <SignIn
          title={
            invite?.status === 'open'
              ? `${invite.hostName} and ${invite.petName} are waiting`
              : joinCode && invite
                ? NO_ENTRY[invite.status === 'full' ? 'full' : 'missing']
                : TITLE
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
          <div className="grid gap-2">
            {invite.status === 'open' && (
              <Button
                className="h-12 text-base"
                onClick={() =>
                  void run(() =>
                    join({ joinCode: joinCode!, leaveCurrent: true }),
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
            void run(() => create({ petName, look: petLook }))
          }
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'code' && homeless && (
        <OneField
          title="Move in"
          label="Code or link"
          button="Knock"
          empty="Paste the code first."
          problem={problem}
          onSubmit={(pasted) => {
            setSheet(null)
            void navigate({ search: { join: codeFrom(pasted) } })
          }}
          onClose={() => setSheet(null)}
        />
      )}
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
          onClose={() => setSheet(null)}
        />
      )}
      {home && sheet === 'diary' && (
        <Diary species={home.house.species} onClose={() => setSheet(null)} />
      )}
      {home && sheet === 'leave' && (
        <Leave house={home.house} run={run} onClose={() => setSheet(null)} />
      )}
      <Note
        text={
          hasEverConnected && !isWebSocketConnected
            ? 'Reconnecting…'
            : sheet
              ? null
              : (problem ?? news)
        }
      />
    </main>
  )
}

const NO_ENTRY = {
  full: 'Two people already live there',
  missing: 'That invite does not work',
}

const DEMO_CAT = {
  petName: 'The cat',
  look: PET_LOOKS[0].id,
  lastReaction: null,
  hungry: false,
  bored: false,
  petted: false,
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

/** Things that happen without you: someone moving in, the courier, the bell. */
function useNews(house: House | undefined, partnerName: string | undefined) {
  const [news, setNews] = useState<string | null>(null)
  const seen = useRef<{
    id: string
    partner?: string
    parcels: number
    rang: number
  }>(undefined)

  const id = house?._id
  const parcels = house?.deliveries.length ?? 0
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

  useEffect(() => {
    if (!news) return
    const timer = setTimeout(() => setNews(null), 4_000)
    return () => clearTimeout(timer)
  }, [news])
  return news
}
