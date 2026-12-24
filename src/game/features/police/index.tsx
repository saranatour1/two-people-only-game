import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { isHere } from '../../../../convex/lib/arrivals'
import {
  MAX_CONES,
  MUSIC_MS,
  NOISE_AFTER_MS,
  PAINT_WASHED_OFF_MS,
  bailFor,
} from '../../../../convex/lib/police'
import { doorX, SHARED_PLACES, inHall } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { formatLeft } from '~/lib/format'
import { BarsIcon, ShieldIcon } from '../../ui/icons'
import { knock } from '../../sound'
import { serverNow } from '../../clock'
import { useNow } from '../../use-now'
import { walker } from '../../world/walker'
import type { Additions, Feature, FeatureGame } from '../feature'
import { surname } from '../../surname'
import { didShady, useShady } from '../people/shady'
import { Harmonica } from './harmonica'
import { BeaconIcon } from './icons'
import {
  AT_STATION,
  HARMONICA,
  TALLY_WALL,
  SPECIAL_OFFERS,
  POWER_BOX,
  ROADWORKS,
  SPEAKER,
  STATION,
  IN_FRONT_OF_BARS,
  coneAt,
  onMat,
} from './places'
import { alarm, playNotes, scrape, siren, spray, useSong } from './sounds'
import { VisitSheet } from './visit'
import { formatMoney } from '~/lib/format'
import { useHome } from '../../use-home'

const HomeScene = lazy(() => import('./home-scene'))
const LandingScene = lazy(() => import('./landing-scene'))
const TownScene = lazy(() => import('./town-scene'))
const CellScene = lazy(() => import('./cell-scene'))
const HeldCone = lazy(() =>
  import('./cone').then(({ Cone }) => ({ default: Cone })),
)

const CONE = 'traffic-cone'
const NEWS_MS = 5_000
const KNOCK_EVERY_MS = 9_000
const PAINTING_MS = 1_400

/** Offences, the police at the door and a night in jail. */
export const police: Feature = {
  items: {
    [CONE]: {
      name: 'Traffic cone',
      hint: 'It belongs to the city of Soltau.',
      putBack: 'Put it down',
      width: 0.19,
      Body: HeldCone,
    },
  },
  use: usePolice,
}

function usePolice(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const state = useHome(
    'police',
    game ? { householdId: game.house._id } : 'skip',
  )
  const landing = useQuery(
    api.neighbours.landing,
    game?.place === 'stairs' ? { householdId: game.house._id } : 'skip',
  )
  const steal = useMutation(api.police.steal)
  const ringAndRun = useMutation(api.police.ringAndRun)
  const takeCone = useMutation(api.police.takeCone)
  const paint = useMutation(api.police.paint)
  const playMusic = useMutation(api.police.playMusic)
  const stopMusic = useMutation(api.police.stopMusic)
  const open = useMutation(api.police.open)
  const talk = useMutation(api.police.talk)
  const pay = useMutation(api.police.pay)
  const comeAlong = useMutation(api.police.comeAlong)
  const cover = useMutation(api.police.cover)
  const giveAway = useMutation(api.police.giveAway)
  const scratch = useMutation(api.police.scratch)
  const playTune = useMutation(api.police.playTune)
  const bail = useMutation(api.police.bail)

  const place = game?.place
  useShady(place === 'town' && game?.carrying === CONE ? 'cone' : null)
  const visit = state?.visit ?? null
  const playing =
    state?.musicAt != null && now < state.musicAt + MUSIC_MS && place
  useSong(!playing ? 0 : place === 'flat' ? 0.5 : place === 'stairs' ? 0.15 : 0)

  // They keep knocking until someone opens. Out in town you only hear the car.
  const waiting = visit && !visit.opened ? visit.at : null
  const atHome = place === 'flat' || place === 'stairs'
  useEffect(() => {
    if (waiting) siren()
  }, [waiting])
  useEffect(() => {
    if (!waiting || !atHome) return
    const first = setTimeout(knock, 1_800)
    const again = setInterval(knock, KNOCK_EVERY_MS)
    return () => {
      clearTimeout(first)
      clearInterval(again)
    }
  }, [waiting, atHome])

  // Both of you hear the neighbour, and not only whoever turned it on.
  const isTooLoud =
    Boolean(playing) && atHome && now >= state!.musicAt! + NOISE_AFTER_MS
  useEffect(() => {
    if (isTooLoud) knock()
  }, [isTooLoud])

  const partner = game?.partner ?? null
  const doingNow = game?.doing.state
  const inJail = doingNow === 'jail'
  // The harmonica carries as far as the bars, in both directions.
  const theirs = state?.cells.find(({ userId }) => userId === partner?.id)
  const heard = useRef<number>(undefined)
  const tuneAt = state ? (theirs?.at ?? 0) : undefined
  useEffect(() => {
    if (tuneAt === undefined) return
    if (
      heard.current !== undefined &&
      tuneAt > heard.current &&
      place === 'jail'
    )
      playNotes(theirs!.notes)
    heard.current = tuneAt
    // Only when they have played something new.
  }, [tuneAt])

  // The night is over. Whoever came to visit walks home with them.
  const [freedAt, setFreedAt] = useState(0)
  const wasInJail = useRef(inJail)
  useEffect(() => {
    if (wasInJail.current && doingNow === 'free') setFreedAt(serverNow())
    wasInJail.current = inJail
  }, [inJail, doingNow])
  const theyAreIn = partner?.doing.state === 'jail'
  const theyWereIn = useRef(theyAreIn)
  useEffect(() => {
    if (theyWereIn.current && !theyAreIn && place === 'jail' && !inJail)
      game?.go('flat', inHall(game.outfit))
    theyWereIn.current = theyAreIn
    // `game` is new with every drawing of the page.
  }, [theyAreIn, place, inJail])

  // Nothing left to talk about, or to play on.
  const isOpen = game?.isOpen ?? false
  const usable = Boolean(visit) || inJail
  useEffect(() => {
    if (isOpen && !usable) game?.close()
    // `game` is new with every drawing of the page.
  }, [isOpen, usable])

  if (!game || !state) return null
  const { me, house, doing, carrying, seat, run, go, carry, pose } = game
  const free = doing.state === 'free'
  /** Until then nobody does anything worse here than playing loud music. */
  const hasPolice = isHere(house.arrived, 'police')
  const sealed = partner?.doing.state === 'jail' ? partner.doing.until : null
  const price = sealed ? bailFor(sealed - now) : 0

  const answer = () => {
    if (!visit) return
    if (place !== 'flat') go('flat', inHall(game.outfit))
    if (place !== 'flat' && place !== 'stairs') return
    if (!visit.opened) void run(() => open({ at: visit.at }))
    game.open()
  }
  const bailOut: Array<Pick<Spot, 'id' | 'label' | 'run'>> = sealed
    ? [
        {
          id: 'bail',
          label: `Bail out, ${formatMoney(price)}`,
          run: () => void run(() => bail()),
        },
      ]
    : []

  const cones = Math.min(
    MAX_CONES,
    Math.max(
      0,
      state.cones -
        [carrying, partner?.spot?.carrying].filter((id) => id === CONE).length,
    ),
  )
  const painted =
    state.paintedAt !== null && now < state.paintedAt + PAINT_WASHED_OFF_MS

  const spots: Array<Spot> = []
  if (place === 'flat' && free) {
    if (visit)
      spots.push({
        ...SHARED_PLACES.door,
        // Before the parcels in the same corner.
        x: -5.7,
        z: 4.1,
        id: 'police',
        label: visit.opened ? 'Talk to the police' : 'Open',
        run: answer,
      })
    if (!seat)
      spots.push({
        id: 'speaker',
        x: SPEAKER.x,
        z: SPEAKER.z + 0.75,
        y: 1.45,
        label: playing ? 'Turn it off' : 'Play it loud',
        run: () => void run(() => (playing ? stopMusic() : playMusic())),
      })
    if (carrying === CONE)
      spots.push({
        id: 'cone-down',
        ...coneAt(1),
        y: 0.9,
        reach: 2,
        label: 'Put down',
        run: () => carry(null),
      })
  }
  const outside = visit && !visit.opened && free ? house.flat : null
  if (place === 'stairs' && outside !== null)
    spots.push({
      id: 'police',
      group: `door-${outside}`,
      x: doorX(outside),
      z: -1.5,
      y: 2.45,
      label: 'Talk to the police',
      run: answer,
    })
  if (hasPolice && place === 'stairs' && landing && !carrying && free)
    for (const { flat } of landing.flats)
      if (flat !== landing.myFlat)
        spots.push({
          id: `prank-${flat}`,
          group: `door-${flat}`,
          name: surname(landing.building, flat),
          x: doorX(flat),
          z: -1.5,
          y: 2.45,
          label: 'Ring and run',
          run: () => void run(() => ringAndRun({ flat })),
        })
  if (place === 'town' && free) {
    if (sealed) {
      const at = { group: 'station', name: 'Police', y: 1.7, reach: 3 }
      const door = { ...at, x: STATION.x + 0.4, z: STATION.z }
      spots.push(
        {
          ...door,
          id: 'visit',
          label: `Visit ${partner!.name}`,
          run: () => {
            carry(null)
            go('jail', IN_FRONT_OF_BARS)
          },
        },
        ...bailOut.map((one) => ({ ...door, ...one })),
      )
    }
    if (hasPolice && !carrying) {
      spots.push({
        id: 'steal',
        x: SPECIAL_OFFERS.x,
        z: SPECIAL_OFFERS.z,
        y: 1.5,
        label: 'Pocket something',
        run: () =>
          void run(async () => {
            const itemId = await steal()
            if (itemId) {
              carry(itemId)
              didShady('shoplifting')
            } else alarm()
          }),
      })
      if (state.cones < MAX_CONES)
        spots.push({
          id: 'cone',
          x: ROADWORKS.x,
          z: ROADWORKS.z,
          y: 1.4,
          label: 'Take a cone',
          run: async () => {
            if (!(await run(() => takeCone()))) return
            carry(CONE)
            didShady('cone-theft')
          },
        })
      if (!painted)
        spots.push({
          id: 'paint',
          x: POWER_BOX.x,
          z: POWER_BOX.z,
          y: 1.7,
          label: `Paint ${house.petName}`,
          run: () => {
            walker.turn = POWER_BOX.turn + Math.PI
            pose('point')
            spray()
            void run(() => paint()).then((worked) => {
              if (worked) didShady('graffiti')
            })
            setTimeout(() => pose(null), PAINTING_MS)
          },
        })
    }
  }
  if (place === 'jail' && inJail)
    spots.push(
      {
        id: 'marks',
        ...TALLY_WALL,
        y: 1.35,
        reach: 0.9,
        label: 'Scratch a mark',
        run: () => {
          scrape()
          void run(() => scratch())
        },
      },
      {
        id: 'harmonica',
        ...HARMONICA,
        y: 1.5,
        label: 'Harmonica',
        run: game.open,
      },
    )
  if (place === 'jail' && !inJail)
    spots.push(
      ...[
        ...(free ? bailOut : []),
        { id: 'visit-over', label: 'Leave', run: () => go('town', AT_STATION) },
      ].map((one) => ({
        ...one,
        group: 'visit',
        name: partner?.name,
        x: IN_FRONT_OF_BARS.x,
        z: 2.5,
        y: 1.4,
        // Anywhere on this side of the bars.
        reach: 4,
      })),
    )

  const suspect = visit?.suspect === me._id
  const news =
    state.news && now - state.news.at < NEWS_MS ? state.news.text : null
  return {
    spots,
    scenes: {
      flat: (
        <HomeScene
          visit={visit && { opened: visit.opened }}
          cones={cones}
          playing={Boolean(playing)}
        />
      ),
      stairs: outside !== null && <LandingScene flat={outside} />,
      town: (
        <TownScene
          painted={painted ? house.look : null}
          cones={3 - Math.min(3, state.cones)}
        />
      ),
      jail: <CellScene marks={state.marks} />,
    },
    blocks: {
      flat: [
        { ...SPEAKER, w: 0.36, d: 0.4 },
        ...Array.from({ length: cones }, (_, index) => ({
          ...coneAt(index),
          w: 0.2,
          d: 0.2,
        })),
        ...(visit?.opened ? [{ x: -6.4, z: 4, w: 0.7, d: 1.7 }] : []),
      ],
      stairs:
        outside === null
          ? []
          : onMat(doorX(outside)).map((at) => ({ ...at, w: 0.4, d: 0.36 })),
      town: [
        { x: ROADWORKS.x, z: ROADWORKS.z, w: 2.6, d: 1.2 },
        { x: POWER_BOX.x, z: POWER_BOX.z, w: 0.5, d: 1.2 },
        { x: SPECIAL_OFFERS.x, z: SPECIAL_OFFERS.z, w: 1.8, d: 0.9 },
      ],
    },
    pins: hasPolice
      ? [
          {
            id: 'station',
            name: 'Police station',
            detail: sealed ? `${partner!.name} is here` : undefined,
            Icon: ShieldIcon,
            x: AT_STATION.x,
            z: AT_STATION.z,
            y: 11,
          },
        ]
      : [],
    icon:
      visit && free
        ? {
            label: 'Answer the police',
            detail: 'They are at your door.',
            Icon: BeaconIcon,
            urgent: true,
            run: answer,
          }
        : sealed && free && place !== 'jail'
          ? {
              label: `Visit ${partner!.name} in jail`,
              detail: 'Go to the police station.',
              Icon: BarsIcon,
              run: () => go('town', AT_STATION),
            }
          : inJail && doing.until
            ? {
                label: 'You are in jail',
                detail: `You get out in ${formatLeft(doing.until - now)}.`,
                Icon: BarsIcon,
                run: game.open,
              }
            : null,
    sheet: !isOpen ? null : visit && free ? (
      <VisitSheet
        visit={visit}
        suspectName={suspect ? null : (partner?.name ?? 'someone')}
        wallet={house.wallet}
        onTalk={(excuse) => void run(() => talk({ at: visit.at, excuse }))}
        onPay={() => void run(() => pay({ at: visit.at }))}
        onComeAlong={() => void run(() => comeAlong({ at: visit.at }))}
        onCover={() => void run(() => cover({ at: visit.at }))}
        onGiveAway={() => void run(() => giveAway({ at: visit.at }))}
        onClose={game.close}
      />
    ) : inJail && place === 'jail' && doing.until ? (
      <Harmonica
        cell={state.cells.find(({ userId }) => userId === me._id)}
        until={doing.until}
        onPlayed={(notes) => run(() => playTune({ notes }))}
        onClose={game.close}
      />
    ) : null,
    notice:
      news ??
      (visit && !visit.opened && free && now - visit.at < NEWS_MS * 2
        ? 'Police. Open the door.'
        : now - freedAt < NEWS_MS &&
            // Bailed out, and already told so.
            freedAt - (state.news?.at ?? 0) > NEWS_MS
          ? 'That was the night. The bed at home is softer.'
          : null),
  }
}
