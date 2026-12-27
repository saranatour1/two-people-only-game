import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react'
import type { ReactNode, RefObject } from 'react'
import { AgXToneMapping, MathUtils, Vector3 } from 'three'
import type { DirectionalLight, Group } from 'three'
import type { Look } from '../../../convex/lib/look'
import { findPetLook } from '../../../convex/lib/petLooks'
import { useTouch } from '../touch'
import type { House, Landing } from '../types'
import { allSeats } from '../features'
import type { Gathered } from '../features/gather'
import { Scenes, Waits } from '../features/scenes'
import { fearNow, racingFor } from '../features/bath/pet'
import { TALLEST_WITH_HAT } from './blob/shape'
import { spotOf } from '../features/sleepwalk/use-sleepwalker'
import type { Sleepwalker } from '../features/sleepwalk/use-sleepwalker'
import { bondNow, hand, useFeels } from '../features/care/hand'
import { stepped } from '../features/sound/room'
import { Offer } from '../ui/offer'
import { Fetching } from '../ui/paws'
import type { Offered } from '../ui/offer'
import { aboard, isAboard } from './aboard'
import { attention } from './attention'
import { boxesOver, dodge } from '../ui/boxes'
import { ChevronIcon } from '../ui/icons'
import { thought, useMood } from './mood'
import type { Mood } from './mood'
import { YOU, isSomebodyMoving } from './bodies'
import { Carrier, Covers, Flat, TableLamp } from './flat'
import type { FlatState } from './flat'
import { OpenBox } from './items'
import { Finish } from './finish'
import { Pace, useDots } from './frames'
import { LEVEL as BOWLING_LEVEL } from '../features/bowling/places'
import { LEVELS as MUSEUM_LEVELS } from '../features/museum/places'
import { clutterBlocks } from './clutter'
import { Footing } from './footing'
import {
  DRAWN_BY_FEATURES,
  CAMERA_FROM_TARGET as FROM,
  FLAT,
  FLAT_EITHER_WAY,
  FLAT_LEVEL,
  JAIL_LEVEL,
  LANDING,
  OFFICE_LEVEL,
  STAIRS_LEVEL,
  STORE_LEVEL,
  TUB,
  areJoined,
} from './levels'
import type { Level, Place } from './levels'
import { daylight } from './daylight'
import { NameTag } from './name-tag'
import { Person, headHeight, preloadPerson } from './person'
import { nearestFree, isFree } from './path'
import { serverNow } from '../clock'
import { Steady } from '../steady'
import { weatherAt } from '../../../convex/lib/weather'
import { Pet } from './pet'
import { petTraits } from './pet-body'
import { boxBlock } from './pet-places'
import { PlaceLight } from './real'
import { BREATHING_ROOM_S, HARDLY_MOVING_S } from './pace'
import { useShadows } from './shadows'
import { Jail } from './jail'
import { seatAt } from './seats'
import { USUAL_REACH_M, spotToUse } from './spot'
import type { Spot } from './spot'
import { Stairwell } from './stairwell'
import { illNow } from '../features/death/ill'
import type { Ill } from '../features/death/ill'
import { drunkNow, pictureTilt } from '../features/drinks/tipsy'
import { carNow, carOf, isSeat, seated } from '../features/driving/car'
import { holding } from '../features/fishing/rod'
import { follow } from '../features/moves/movement'
import { racing } from '../features/racing/cars'
import { mounted } from '../features/rental/riders'
import { isResting, readSignal } from '../features/moves/moves'
import type { Signal } from '../features/moves/moves'
import { besideYou } from '../features/walkies/led'
import { touches } from './touch'
import type { Touch } from './touch'
import {
  catSpot,
  mover,
  standAt,
  step,
  useRide,
  useSeat,
  walker,
} from './walker'

export type Partner = {
  spot: { place: Place; x: number; z: number; turn: number; gesture?: Signal }
  live?: () => Partner['spot'] | null
  look: Look
  tag?: { name: string; second: boolean }
  carrying: string | null
  inBed?: boolean
  isAsleep?: boolean
  car?: () => ReturnType<typeof carNow>
  rod?: string
  shownAt?: typeof besideYou
  touch?: Touch
  drunk?: () => number
  ill?: () => Ill
}

export type Neighbour = Partner & { id: string }

type StageProps = {
  playing: boolean
  paused: boolean
  hidden: boolean
  place: Place
  added: Pick<Gathered, 'scenes' | 'blocks'>
  petHome: boolean
  lap: 'mine' | 'partner' | null
  flat: FlatState
  cat:
    | (Pick<House, 'petName' | 'look' | 'lastReaction'> & {
        hungry: boolean
        bored: boolean
      })
    | null
  choosing: string | null
  carrier: 'closed' | 'open' | null
  landing: Landing | null
  look: Look
  carrying: string | null
  partner: Partner | null
  sleepwalker: Sleepwalker | null
  neighbours: ReadonlyArray<Neighbour>
  spots: () => Array<Spot>
  offer: Offered | null
  next: Pick<Spot, 'id' | 'x' | 'z'> | null
  onNear: (id: string | null) => void
  onWalked: () => void
  waiting: ReactNode
  furnishing: ReactNode
}

const WAITS_FOR_FURNITURE_MS = 4_000
let wasFurnished = false
function useFurnishing() {
  const [open, count] = useReducer(add, 0)
  const [isOver, setIsOver] = useState(wasFurnished)
  useEffect(() => {
    if (open === 0) return
    const finish = () => {
      wasFurnished = true
      setIsOver(true)
    }
    const timer = setTimeout(finish, WAITS_FOR_FURNITURE_MS)
    return () => {
      clearTimeout(timer)
      finish()
    }
  }, [open])
  return { isFurnishing: open > 0 && !isOver, count }
}

let petMood: Mood = 'content'
const petNow = () =>
  hand.head && {
    head: hand.head,
    bond: bondNow(),
    mood: petMood,
    races: racingFor() !== null,
    fear: fearNow(),
  }

const HOLD_ON_TUB = { left: 0.24, over: 0.02 }
const rims = { own: new Vector3(), partner: new Vector3() }
function rimFor(
  whose: keyof typeof rims,
  { x, z, turn }: { x: number; z: number; turn: number },
) {
  if (catSpot.on !== 'tub' || touches[whose].reach < 0.3) return null
  const left = {
    x: x + Math.cos(turn) * HOLD_ON_TUB.left - TUB.x,
    z: z - Math.sin(turn) * HOLD_ON_TUB.left - TUB.z,
  }
  const [w, d] = [TUB.w / 2, TUB.d / 2]
  const out = Math.hypot(left.x / w, left.z / d)
  return rims[whose].set(
    TUB.x + left.x / out,
    TUB.h + HOLD_ON_TUB.over,
    TUB.z + left.z / out,
  )
}

export const ownMotion = (place: Place) => ({
  ...mover,
  ...walker,
  ...(place === 'flat' &&
    attention(petNow(), {
      ...walker,
      doing: mover.doing,
      touches: touches.own.reach > 0.3,
      angry: hand.angry.own,
    })),
  rest: place === 'flat' ? rimFor('own', walker) : null,
  seat: under(place, walker, mover.doing),
  floor: floorUnder(place, walker),
  ...(seated(mover.doing?.id) ??
    racing('you', mover.doing?.id) ??
    aboard(mover.doing?.id, walker)),
  ...holding('you', mover.doing?.id),
  ...(place === 'town' && mounted('you')),
  touch: touches.own,
  drunk: drunkNow('own'),
  ill: illNow('own'),
})

function motionAsleep({ live }: Sleepwalker) {
  const step = live()
  if (!step) return ownMotion('flat')
  const { gesture, ...spot } = spotOf(step)
  return { ...spot, ...readSignal(gesture), speed: step.speed, ...SHUT }
}
const SHUT = { mood: 'shut' } as const

const under = (
  place: Place,
  spot: { x: number; z: number },
  doing: { id: string } | null | undefined,
) => (isResting(doing?.id) ? seatAt(allSeats(), place, spot) : null)

const FURTHER_ON_A_TALL_SCREEN = 1.32
const CLOSER_TO_WALLS_ON_A_TALL_SCREEN_M = 1.5
const EYE = new Vector3(FROM.x, FROM.y, FROM.z)
const CAMERA_LOOKS_ALONG = new Vector3(-EYE.x, 0, -EYE.z).normalize()
const OVERVIEW = {
  eye: new Vector3(7.4, 4.6, 8.6),
  look: new Vector3(-1.6, 0.3, 0.2),
}
const VIEW_WHILE_CHOOSING = {
  eye: new Vector3(-0.6, 1.5, 4.9),
  look: new Vector3(-2.95, 0.42, 1.65),
}
const LEVELS = {
  flat: FLAT_LEVEL,
  visit: FLAT_LEVEL,
  stairs: STAIRS_LEVEL,
  jail: JAIL_LEVEL,
  store: STORE_LEVEL,
  'permit-office': OFFICE_LEVEL,
  'work-office': OFFICE_LEVEL,
  bowling: BOWLING_LEVEL,
  ...MUSEUM_LEVELS,
}
const floorUnder = (place: Place, { x, z }: { x: number; z: number }) =>
  (place !== 'town' && (LEVELS[place] as Level).height?.(x, z)) || 0
const PLACES_WITHOUT_SUN: ReadonlyArray<Place> = [
  'stairs',
  'jail',
  ...DRAWN_BY_FEATURES.filter((place) => place !== 'visit'),
]
function floorOf(place: Place) {
  const { minX, maxX, minZ, maxZ } =
    LEVELS[place === 'town' ? 'flat' : place].bounds
  const { right, back } =
    place === 'stairs' ? LANDING : { right: maxX, back: minZ }
  return {
    x: (minX + right) / 2,
    z: (back + maxZ) / 2,
    w: right - minX,
    d: maxZ - back,
  }
}
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const isAwayInTown = (before: StageProps, after: StageProps) =>
  before.place === 'town' &&
  after.place === 'town' &&
  before.hidden === after.hidden &&
  before.paused === after.paused &&
  before.playing === after.playing

export default memo(function Stage(props: StageProps) {
  const { place, playing, partner, sleepwalker, cat, offer, petHome } = props
  const touch = useTouch()
  const box = props.flat.floorBox && cat && petTraits(cat.look).box
  const { scenes, blocks } = props.added
  const added = {
    scenes,
    blocks: {
      ...blocks,
      flat: [
        ...blocks.flat,
        ...clutterBlocks({ ...props.flat, carrier: props.carrier }),
        ...(box ? [boxBlock(box)] : []),
      ],
    },
  }
  useRoomForBox(playing && place === 'flat' ? box : null)
  preloadPerson()
  const mood = useMood(cat ?? NO_CAT)
  petMood = mood
  const { bond, isClose, wish } = useFeels()
  const says =
    cat && petHome && place === 'flat' && !isClose
      ? thought(mood, bond, wish, findPetLook(cat.look).species)
      : null
  const motion = useCallback(
    () => (sleepwalker ? motionAsleep(sleepwalker) : ownMotion(place)),
    [sleepwalker, place],
  )
  const onStep = useCallback(
    (now: Parameters<typeof stepped>[1]) => stepped(place, now),
    [place],
  )
  const seat = useSeat()
  const ownSeat = sleepwalker ? null : seat
  const partnerSeat =
    partner && under(place, partner.spot, partner.spot.gesture)
  const seats = [ownSeat, partnerSeat].filter((seat) => seat !== null)
  const isDrawn = place !== 'town' && !props.hidden
  const { dpr, isFast, giveIn } = useDots('room', 2)
  const label = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const coming = useRef<HTMLDivElement>(null)
  const pointer = useRef<HTMLDivElement>(null)
  const [rooms, countRooms] = useReducer(add, 0)
  const { isFurnishing, count: countFurniture } = useFurnishing()
  const [pets, countPets] = useReducer(add, 0)
  const isCovered = isFurnishing && playing && place === 'flat'
  const isChoosing = props.choosing !== null && pets > 0
  return (
    <>
      <Canvas
        className={
          props.hidden || props.paused
            ? 'invisible [&_canvas]:visible'
            : undefined
        }
        shadows
        gl={{
          antialias: false,
          toneMapping: AgXToneMapping,
          toneMappingExposure: 1.2,
        }}
        dpr={dpr}
        camera={{
          position: OVERVIEW.eye.toArray(),
          fov: 35,
          near: 0.5,
          far: 60,
        }}
        frameloop={isDrawn && props.paused ? 'demand' : 'never'}
      >
        <color attach="background" args={['#2a2c2b']} />
        <Light indoors={PLACES_WITHOUT_SUN.includes(place)} />
        <Loop {...props} added={added} />
        <Finish shades={isFast} isAway={!isDrawn} />
        {isDrawn && !props.paused && (
          <Pace name="Room" most={mostIndoors} onStrain={giveIn} />
        )}
        <Footing place={place} {...floorOf(place)} />
        {place === 'stairs' ? (
          props.landing && (
            <Stairwell
              landing={props.landing}
              petName={cat?.petName ?? ''}
              post={props.spots().some(({ group }) => group === 'mailbox')}
            />
          )
        ) : place === 'jail' ? (
          <Jail />
        ) : DRAWN_BY_FEATURES.includes(place) ? null : (
          <>
            <Steady>
              <Flat
                {...props.flat}
                onWait={countFurniture}
                sofaTaken={seats.some(({ group }) => group === 'sofa')}
              />
            </Steady>
            <Suspense>
              <Steady>
                <TableLamp />
                <Covers seats={seats} />
              </Steady>
              {box && (
                <group
                  position={[FLAT.floorBox.x, 0.03, FLAT.floorBox.z]}
                  rotation={[0, FLAT.floorBox.turn, 0]}
                  scale={box}
                >
                  <OpenBox />
                </group>
              )}
            </Suspense>
            <Suspense fallback={<Waits onWait={countPets} />}>
              <Steady>
                {cat && petHome && (
                  <Pet
                    look={cat.look}
                    mood={mood}
                    people={seats}
                    lap={
                      props.lap === 'mine'
                        ? ownSeat
                        : props.lap && !partner?.inBed
                          ? partnerSeat
                          : null
                    }
                    blocks={added.blocks.flat}
                    box={props.flat.floorBox}
                  />
                )}
              </Steady>
              {props.choosing && (
                <Pet
                  look={props.choosing}
                  mood="content"
                  at={PET_WAITS_FOR_CHOICE}
                />
              )}
            </Suspense>
            <Suspense>
              {props.carrier && <Carrier open={props.carrier === 'open'} />}
            </Suspense>
          </>
        )}
        {place !== 'town' && (
          <Scenes
            list={added.scenes[place]}
            onWait={DRAWN_BY_FEATURES.includes(place) ? countRooms : undefined}
          />
        )}
        <Suspense>
          {playing && !sleepwalker?.isOut && (
            <Steady>
              <Person
                look={props.look}
                motion={motion}
                carrying={sleepwalker?.carrying ?? props.carrying}
                onStep={onStep}
                who={YOU}
              />
            </Steady>
          )}
        </Suspense>
        <Suspense>
          {partner && (
            <Steady>
              <PartnerBody
                {...partner}
                touch={touches.partner}
                drunk={partnerDrunk}
                ill={partnerIll}
              />
            </Steady>
          )}
        </Suspense>
        <Neighbours list={props.neighbours} />
        {offer && !props.hidden && !isCovered && (
          <Pin
            element={label}
            inside
            at={() => [offer.at.x, offer.at.y, offer.at.z]}
          />
        )}
        {says && (
          <Pin
            element={bubble}
            at={() => [catSpot.x, catSpot.y + catSpot.top, catSpot.z]}
            besideYou={touch}
          />
        )}
        {isChoosing && (
          <Pin
            element={coming}
            at={() => [PET_WAITS_FOR_CHOICE.x, 0.4, PET_WAITS_FOR_CHOICE.z]}
          />
        )}
        {props.next && (
          <>
            <Marker key={props.next.id} at={props.next} />
            <Pointer element={pointer} at={props.next} />
          </>
        )}
      </Canvas>
      {rooms > 0 && props.waiting}
      {isCovered && props.furnishing}
      {isChoosing && (
        <div ref={coming} className="invisible absolute top-0 left-0 z-[5]">
          <Fetching className="h-12 rounded-full bg-card px-4 text-card-foreground shadow-md" />
        </div>
      )}
      {says && cat && !isCovered && !props.paused && !props.hidden && (
        <div
          ref={bubble}
          className="pointer-events-none invisible absolute top-0 left-0 z-[5]"
        >
          <p
            role="img"
            aria-label={`${cat.petName} ${says.means}`}
            className="grid size-11 place-items-center rounded-full bg-card text-card-foreground shadow-md touch:size-9"
          >
            <says.Icon className="size-6 touch:size-5" />
          </p>
        </div>
      )}
      {props.next && !isCovered && !props.paused && !props.hidden && (
        <div
          ref={pointer}
          aria-hidden="true"
          className="pointer-events-none invisible absolute top-0 left-0 z-[5]"
        >
          <p className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground shadow-md">
            <ChevronIcon className="size-7" />
          </p>
        </div>
      )}
      {offer && (
        <div ref={label} className="invisible absolute top-0 left-0 z-[8]">
          <Offer {...offer} />
        </div>
      )}
    </>
  )
}, isAwayInTown)

const FALLING_BEHIND_WINDOW_S = 1 / 20
function mostIndoors() {
  const { snow, rain } = weatherAt(serverNow())
  return snow || rain ? FALLING_BEHIND_WINDOW_S : BREATHING_ROOM_S
}

const add = (count: number, change: number) => count + change

const PLAYER_RADIUS_M = 0.26

function useRoomForBox(box: number | null) {
  useEffect(() => {
    if (!box) return
    const { bounds, blocks } = FLAT_EITHER_WAY
    const block = boxBlock(box)
    if (isFree({ bounds, blocks: [block] }, walker, PLAYER_RADIUS_M)) return
    const floor = { bounds, blocks: [...blocks, block] }
    const { x, z } = nearestFree(floor, walker, PLAYER_RADIUS_M)
    standAt({ x, z, turn: Math.atan2(block.x - x, block.z - z) })
  }, [box])
}

const PET_WAITS_FOR_CHOICE = { x: -2.3, z: 2.1, turn: 0.75 }

const NO_CAT = { lastReaction: null, hungry: false, bored: false }

const HALF_AS_WIDE_AS_TALL = 0.27

function Pin({
  element,
  at,
  inside = false,
  besideYou = false,
}: {
  element: RefObject<HTMLElement | null>
  at: () => [number, number, number]
  inside?: boolean
  besideYou?: boolean
}) {
  const point = useRef(new Vector3())
  useFrame(({ camera, size }) => {
    if (!element.current) return
    const { x, y } = point.current.set(...at()).project(camera)
    let left = ((x + 1) / 2) * size.width
    let top = ((1 - y) / 2) * size.height
    if (inside) {
      const wide = element.current.offsetWidth / 2 + 8
      const high = element.current.offsetHeight / 2 + 8
      left = Math.max(wide, Math.min(size.width - wide, left))
      top = Math.max(high, Math.min(size.height - high, top))
      const way = dodge(
        {
          left: left - wide,
          top: top - high,
          right: left + wide,
          bottom: top + high,
        },
        boxesOver(),
        size,
      )
      left += way.x
      top += way.y
    }
    if (besideYou) {
      const { offsetWidth: wide, offsetHeight: high } = element.current
      const seen = (y: number) => {
        point.current.set(walker.x, y, walker.z).project(camera)
        return {
          x: ((point.current.x + 1) / 2) * size.width,
          y: ((1 - point.current.y) / 2) * size.height,
        }
      }
      const [head, feet] = [seen(TALLEST_WITH_HAT), seen(0)]
      const half = (feet.y - head.y) * HALF_AS_WIDE_AS_TALL
      const way = dodge(
        {
          left: left - wide / 2,
          top: top - high / 2,
          right: left + wide / 2,
          bottom: top + high / 2,
        },
        [
          {
            left: head.x - half,
            top: head.y,
            right: head.x + half,
            bottom: feet.y,
          },
        ],
        size,
      )
      left += way.x
      top += way.y
    }
    element.current.style.visibility = 'visible'
    element.current.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`
  })
  return null
}

const POINTER_FROM_EDGE_PX = 34

function Pointer({
  element,
  at,
}: {
  element: RefObject<HTMLElement | null>
  at: { x: number; z: number }
}) {
  const point = useRef(new Vector3())
  useFrame(({ camera, size }) => {
    if (!element.current) return
    const { x, y, z } = point.current.set(at.x, 0.5, at.z).project(camera)
    const isBehind = z > 1
    const isSeen = !isBehind && Math.abs(x) < 0.95 && Math.abs(y) < 0.95
    element.current.style.visibility = isSeen ? 'hidden' : 'visible'
    if (isSeen) return
    const side = isBehind ? -1 : 1
    const right = (side * x * size.width) / 2
    const down = (-side * y * size.height) / 2
    const share = Math.min(
      (size.width / 2 - POINTER_FROM_EDGE_PX) / Math.max(1, Math.abs(right)),
      (size.height / 2 - POINTER_FROM_EDGE_PX) / Math.max(1, Math.abs(down)),
    )
    const left = size.width / 2 + right * share
    const top = size.height / 2 + down * share
    const way = dodge(
      {
        left: left - POINTER_FROM_EDGE_PX,
        top: top - POINTER_FROM_EDGE_PX,
        right: left + POINTER_FROM_EDGE_PX,
        bottom: top + POINTER_FROM_EDGE_PX,
      },
      boxesOver(),
      size,
    )
    element.current.style.transform = `translate(${left + way.x}px, ${top + way.y}px) translate(-50%, -50%) rotate(${Math.atan2(-right, down)}rad)`
  })
  return null
}

function Loop({
  playing,
  place,
  added,
  choosing,
  sleepwalker,
  spots,
  onNear,
  onWalked,
}: StageProps) {
  const touch = useTouch()
  const camera = useThree((state) => state.camera)
  const look = useRef(OVERVIEW.look.clone())
  const lastNear = useRef<string | null | undefined>(undefined)
  const walked = useRef(0)
  const lastPlace = useRef(place)
  const last = useRef({ x: walker.x, z: walker.z, floor: 0 })
  useEffect(() => {
    lastNear.current = undefined
  }, [place])

  useFrame(({ size }, delta) => {
    const seconds = Math.min(delta, 0.1)
    const plan: Level = LEVELS[place === 'town' ? 'flat' : place]
    const more = added.blocks[place]
    const level = more.length
      ? { ...plan, blocks: [...plan.blocks, ...more] }
      : plan
    const climbs =
      lastPlace.current !== place &&
      areJoined(lastPlace.current, place) &&
      Math.hypot(walker.x - last.current.x, walker.z - last.current.z) < 0.5
    if (climbs) {
      const by = floorUnder(place, walker) - last.current.floor
      camera.position.y += by
      look.current.y += by
    }
    let eyeAt = choosing ? VIEW_WHILE_CHOOSING.eye : OVERVIEW.eye
    let lookAt = choosing ? VIEW_WHILE_CHOOSING.look : OVERVIEW.look
    if (playing) {
      const before = walked.current
      walked.current += step(level, CAMERA_LOOKS_ALONG, seconds)
      if (before < 1 && walked.current >= 1) onWalked()

      const clamp = (value: number, limit: number) =>
        Math.min(limit, Math.max(-limit, value))
      const you = sleepwalker?.live() ?? walker
      const tall = touch && size.width < size.height
      lookAt = new Vector3(
        clamp(you.x, level.camera.x),
        0.8 + floorUnder(place, you),
        clamp(
          you.z,
          level.camera.z + (tall ? CLOSER_TO_WALLS_ON_A_TALL_SCREEN_M : 0),
        ),
      )
      eyeAt = lookAt
        .clone()
        .addScaledVector(EYE, tall ? FURTHER_ON_A_TALL_SCREEN : 1)
      if (place === 'flat' && racingFor() !== null && !calm()) {
        lookAt.lerp(new Vector3(catSpot.x, 0.4, catSpot.z), 0.5)
        eyeAt = lookAt.clone().addScaledVector(EYE, 1.15)
      }
      if (choosing) {
        eyeAt = VIEW_WHILE_CHOOSING.eye
        lookAt = VIEW_WHILE_CHOOSING.look
      }

      const id = spotToUse(spots(), walker, USUAL_REACH_M)?.id ?? null
      if (id !== lastNear.current) {
        lastNear.current = id
        onNear(id)
      }
    }
    const jump = calm() || (lastPlace.current !== place && !climbs)
    lastPlace.current = place
    last.current = {
      x: walker.x,
      z: walker.z,
      floor: floorUnder(place, walker),
    }
    const follow = jump ? 1 : 1 - Math.exp(-4 * seconds)
    camera.position.lerp(eyeAt, follow)
    look.current.lerp(lookAt, follow)
    camera.lookAt(look.current)
    if (playing && !choosing) camera.rotateZ(pictureTilt())
  })
  return null
}

function Light({ indoors }: { indoors: boolean }) {
  const sun = useRef<DirectionalLight>(null)
  useShadows(() => (isSomebodyMoving(walker, Infinity) ? 0 : HARDLY_MOVING_S))
  useFrame(() => {
    if (!sun.current || indoors) return
    const { from, color, strength } = daylight().light
    sun.current.position.set(-7, 5 + from.y * 4.7, from.x * 4)
    sun.current.color.copy(color)
    sun.current.intensity = strength
  })
  return (
    <>
      <PlaceLight name="room" intensity={0.75} dark={indoors ? 0.75 : 0.34} />
      <directionalLight
        ref={sun}
        position={[-7, 8.5, 1.5]}
        intensity={1.1}
        color="#fff0dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-normalBias={0.03}
      />
    </>
  )
}

const FOLLOWS_CLOSELY = 20

const HEAD_TO_NAME_M = 0.12
const SITTING = 0.3
const FALLEN = 0.85

export const partnerDrunk = () => drunkNow('partner')
export const partnerIll = () => illNow('partner')

export function PartnerBody({
  spot,
  live,
  look,
  tag,
  carrying,
  inBed,
  isAsleep,
  car = carNow,
  rod = 'partner',
  shownAt = besideYou,
  touch,
  drunk,
  ill,
}: Partner) {
  const over = useRef<Group>(null)
  const move = useRide()?.move
  const isBesideYou = [isSeat, isAboard].some(
    (isIn) => isIn(move) && isIn(spot.gesture?.id),
  )
  const lower = useRef(0)
  const shown = useRef({ ...spot, speed: 0 })
  const target = useRef(spot)
  target.current = spot
  const wasInBed = useRef(inBed)
  if (wasInBed.current !== inBed) {
    wasInBed.current = inBed
    shown.current = { ...spot, speed: 0 }
  }
  useFrame((_, delta) => {
    const now = live?.()
    if (now?.place === target.current.place) target.current = now
    follow(
      shown.current,
      target.current,
      Math.min(delta, 0.1),
      now ? FOLLOWS_CLOSELY : undefined,
    )
    const { x, z, seat, floor } = motion()
    lower.current = MathUtils.damp(
      lower.current,
      target.current.gesture?.id === 'collapse'
        ? FALLEN
        : seat
          ? SITTING - (seat.pose === 'sit' ? seat.y : 0)
          : 0,
      5,
      delta,
    )
    const high = headHeight(look) + HEAD_TO_NAME_M - lower.current
    over.current?.position.set(x, floor + high, z)
  })
  const motion = () => {
    const signal = readSignal(target.current.gesture)
    const { place } = target.current
    const chair = under(place, target.current, signal.doing)
    const sits = chair?.pose === 'sit'
    const seat = sits ? chair : under(place, shown.current, signal.doing)
    const floor = floorUnder(place, shown.current)
    return {
      ...shownAt(shown.current),
      ...(sits && { x: chair.x, z: chair.z, turn: chair.turn }),
      ...signal,
      ...(touch &&
        target.current.place === 'flat' &&
        !isAsleep &&
        attention(petNow(), {
          ...shown.current,
          doing: signal.doing,
          touches: touch.reach > 0.3,
          angry: hand.angry.partner,
        })),
      ...(isAsleep && SHUT),
      rest: touch && rimFor('partner', shown.current),
      seat,
      floor,
      ...(seated(signal.doing?.id, car()) ??
        racing(rod, signal.doing?.id) ??
        aboard(signal.doing?.id, target.current)),
      ...holding(rod, signal.doing?.id),
      ...(place === 'town' && mounted(rod)),
      touch,
      drunk: drunk?.(),
      ill: ill?.(),
    }
  }
  return (
    <>
      <Person
        look={look}
        motion={motion}
        carrying={carrying}
        onStep={(now) => stepped(target.current.place, now)}
        who={shown}
      />
      {tag && !inBed && !isBesideYou && (
        <group ref={over}>
          <NameTag {...tag} />
        </group>
      )}
    </>
  )
}

export const Neighbours = ({ list }: { list: ReadonlyArray<Neighbour> }) =>
  list.map(({ id, ...body }) => (
    <Suspense key={id}>
      <PartnerBody
        {...body}
        car={() => carOf(id)}
        rod={id}
        shownAt={(stranger) => stranger}
      />
    </Suspense>
  ))

function Marker({ at }: { at: { x: number; z: number } }) {
  const place = useRef<Group>(null)
  const arrow = useRef<Group>(null)
  useFrame(({ clock }) => {
    place.current?.position.set(at.x, 0, at.z)
    if (arrow.current && !calm())
      arrow.current.position.y = 2.05 + Math.sin(clock.elapsedTime * 3) * 0.1
  })
  return (
    <group ref={place} position={[at.x, 0, at.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.36, 0.46, 40]} />
        <meshBasicMaterial color="#f2b33d" toneMapped={false} />
      </mesh>
      <group ref={arrow} position={[0, 2.05, 0]}>
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.15, 0.28, 20]} />
          <meshBasicMaterial color="#f2b33d" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}
