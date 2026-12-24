import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useReducer, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { AgXToneMapping, MathUtils, Vector3 } from 'three'
import type { DirectionalLight, Group } from 'three'
import type { Look } from '../../../convex/lib/look'
import { findPetLook } from '../../../convex/lib/petLooks'
import type { House, Landing } from '../types'
import { allSeats } from '../features'
import type { Gathered } from '../features/gather'
import { Scenes, Waits } from '../features/scenes'
import { fearNow, racingFor } from '../features/bath/pet'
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
import { thought, useMood } from './mood'
import type { Mood } from './mood'
import { YOU, isSomebodyMoving } from './bodies'
import { Carrier, Covers, Flat, TableLamp } from './flat'
import type { FlatState } from './flat'
import { OpenBox } from './items'
import { Finish } from './finish'
import { Pace, useDots } from './frames'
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
import { weatherAt } from './weather'
import { Pet } from './pet'
import { petTraits } from './pet-body'
import { boxBlock } from './pet-places'
import { PlaceLight } from './real'
import { BREATHING_ROOM_S, HARDLY_MOVING_S } from './pace'
import { useShadows } from './shadows'
import { Jail } from './jail'
import { seatAt } from './seats'
import { USUAL_REACH_M, nearestSpot } from './spot'
import type { Spot } from './spot'
import { Stairwell } from './stairwell'
import { illNow } from '../features/death/ill'
import type { Ill } from '../features/death/ill'
import { drunkNow, pictureTilt } from '../features/drinks/tipsy'
import { carNow, carOf, isSeat, seated } from '../features/driving/car'
import { holding } from '../features/fishing/rod'
import { follow } from '../features/moves/movement'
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
  /** Where they are this very frame, for whoever is walking. */
  live?: () => Partner['spot'] | null
  look: Look
  /** Shown over their head, in the colour of the first or second player. */
  tag?: { name: string; second: boolean }
  carrying: string | null
  /** Asleep or away, and put to bed by the game. */
  inBed?: boolean
  /** Walks about with their eyes shut. */
  isAsleep?: boolean
  /** Where the car is that they sit in, if it is not the one of your flat. */
  car?: () => ReturnType<typeof carNow>
  /** Whose fishing rod they hold, if they fish. */
  rod?: string
  /** Where your own screen shows them, if that is not where they are. */
  shownAt?: typeof besideYou
  /** What their hand is on. */
  touch?: Touch
  /** How drunk they are right now, from 0 to 1. */
  drunk?: () => number
  /** How ill they look right now. */
  ill?: () => Ill
}

/** Someone from another flat of the building. */
export type Neighbour = Partner & { id: string }

type StageProps = {
  /** False while the camera shows the whole flat behind the sign-up card. */
  playing: boolean
  /** Holds still behind the wardrobe, which has a mirror to draw. */
  paused: boolean
  /** Not drawn at all behind the map of the town. */
  hidden: boolean
  place: Place
  added: Pick<Gathered, 'scenes' | 'blocks'>
  /** False while the pet is out, lost or with grandma. */
  petHome: boolean
  /** Whose lap it is on, if it is on one. */
  lap: 'mine' | 'partner' | null
  flat: FlatState
  cat:
    | (Pick<House, 'petName' | 'look' | 'lastReaction'> & {
        hungry: boolean
        bored: boolean
      })
    | null
  /**
   * The pet that sits in front of the camera, beside the card: the one being
   * considered, or the one that waits behind an invite.
   */
  choosing: string | null
  carrier: 'closed' | 'open' | null
  landing: Landing | null
  look: Look
  carrying: string | null
  partner: Partner | null
  /** You, while you walk about in your sleep. */
  sleepwalker: Sleepwalker | null
  neighbours: ReadonlyArray<Neighbour>
  spots: () => Array<Spot>
  offer: Offered | null
  next: { x: number; z: number } | null
  onNear: (id: string | null) => void
  onWalked: () => void
  /** Shows until a place is there that a feature draws. */
  waiting: ReactNode
  /** Shows until the furniture is there, the first time you come home. */
  furnishing: ReactNode
}

/** On a slow connection an empty flat is better than none, in milliseconds. */
const WAITS_FOR_FURNITURE_MS = 4_000
/** Once it has been there, or taken too long, nothing covers the flat again. */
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

/** What the pet in the flat is up to. Changes outside React, like `walker`. */
let petMood: Mood = 'content'
const petNow = () =>
  hand.head && {
    head: hand.head,
    bond: bondNow(),
    mood: petMood,
    races: racingFor() !== null,
    fear: fearNow(),
  }

/** How far to the left a hand holds on to the tub, and how thick the hand is. */
const HOLD_ON_TUB = { left: 0.24, over: 0.02 }
const rims = { own: new Vector3(), partner: new Vector3() }
/** Where somebody who washes the pet holds on to the edge of the tub. */
function rimFor(
  whose: keyof typeof rims,
  { x, z, turn }: { x: number; z: number; turn: number },
) {
  if (catSpot.on !== 'tub' || touches[whose].reach < 0.3) return null
  const left = {
    x: x + Math.cos(turn) * HOLD_ON_TUB.left - TUB.x,
    z: z - Math.sin(turn) * HOLD_ON_TUB.left - TUB.z,
  }
  // Straight from there to the middle, as far as the edge.
  const [w, d] = [TUB.w / 2, TUB.d / 2]
  const out = Math.hypot(left.x / w, left.z / d)
  return rims[whose].set(
    TUB.x + left.x / out,
    TUB.h + HOLD_ON_TUB.over,
    TUB.z + left.z / out,
  )
}

/** You, as your own screen shows you. */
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
  ...(seated(mover.doing?.id) ?? aboard(mover.doing?.id, walker)),
  ...holding('you', mover.doing?.id),
  ...(place === 'town' && mounted('you')),
  touch: touches.own,
  drunk: drunkNow('own'),
  ill: illNow('own'),
})

/** You, while you walk about in your sleep. In bed again a moment early. */
function motionAsleep({ live }: Sleepwalker) {
  const step = live()
  if (!step) return ownMotion('flat')
  const { gesture, ...spot } = spotOf(step)
  return { ...spot, ...readSignal(gesture), speed: step.speed, ...SHUT }
}
const SHUT = { mood: 'shut' } as const

/** The seat under someone, if they are resting on one. */
const under = (
  place: Place,
  spot: { x: number; z: number },
  doing: { id: string } | null | undefined,
) => (isResting(doing?.id) ? seatAt(allSeats(), place, spot) : null)

const EYE = new Vector3(FROM.x, FROM.y, FROM.z)
// The way the camera looks across the floor, so W always walks away from you.
const CAMERA_LOOKS_ALONG = new Vector3(-EYE.x, 0, -EYE.z).normalize()
const OVERVIEW = {
  eye: new Vector3(7.4, 4.6, 8.6),
  look: new Vector3(-1.6, 0.3, 0.2),
}
// Close enough to see its face, and to the right of the card.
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
  ...MUSEUM_LEVELS,
}
/** How high the floor is under somebody. */
const floorUnder = (place: Place, { x, z }: { x: number; z: number }) =>
  (place !== 'town' && (LEVELS[place] as Level).height?.(x, z)) || 0
/** Places without the sun of the flat's windows. */
const PLACES_WITHOUT_SUN: ReadonlyArray<Place> = [
  'stairs',
  'jail',
  // A neighbour's flat has the same windows as yours.
  ...DRAWN_BY_FEATURES.filter((place) => place !== 'visit'),
]
/** The floor of a place. The stairs in the stairwell go down below it. */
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

export default function Stage(props: StageProps) {
  const { place, playing, partner, sleepwalker, cat, offer, petHome } = props
  // As big as the pet needs it.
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
  // Next to the furniture, instead of after it.
  preloadPerson()
  const mood = useMood(cat ?? NO_CAT)
  petMood = mood
  const { bond, isClose, wish } = useFeels()
  const says =
    cat && petHome && place === 'flat' && !isClose
      ? thought(mood, bond, wish, findPetLook(cat.look).species)
      : null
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
  const [rooms, countRooms] = useReducer(add, 0)
  const { isFurnishing, count: countFurniture } = useFurnishing()
  const [pets, countPets] = useReducer(add, 0)
  /** Drawn, but still covered by a loading screen. */
  const isCovered = isFurnishing && playing && place === 'flat'
  const isChoosing = props.choosing !== null && pets > 0
  return (
    <>
      <Canvas
        // The last picture may stay until something covers it. Labels may not:
        // they would lie on top of the town.
        className={
          props.hidden || props.paused
            ? 'invisible [&_canvas]:visible'
            : undefined
        }
        shadows
        // `Finish` smooths the edges, on a picture of its own.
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
        // `Pace` draws the pictures. Held still, only what changes is drawn.
        frameloop={isDrawn && props.paused ? 'demand' : 'never'}
      >
        <color attach="background" args={['#2a2c2b']} />
        <Light indoors={PLACES_WITHOUT_SUN.includes(place)} />
        <Loop {...props} added={added} />
        <Finish shades={isFast} />
        {isDrawn && !props.paused && (
          <Pace name="Room" most={mostIndoors} onStrain={giveIn} />
        )}
        <Footing place={place} {...floorOf(place)} />
        {place === 'stairs' && props.landing ? (
          <Stairwell
            landing={props.landing}
            petName={cat?.petName ?? ''}
            post={props.spots().some(({ group }) => group === 'mailbox')}
          />
        ) : place === 'jail' ? (
          <Jail />
        ) : DRAWN_BY_FEATURES.includes(place) ? null : (
          <>
            <Flat
              {...props.flat}
              onWait={countFurniture}
              sofaTaken={seats.some(({ group }) => group === 'sofa')}
            />
            {/* The walls and the floor do not wait for what comes after them. */}
            <Suspense>
              <TableLamp />
              <Covers seats={seats} />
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
            {/* A pet still on its way must not empty the room. */}
            <Suspense fallback={<Waits onWait={countPets} />}>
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
        {/* The town has its own picture, which draws them there. */}
        {place !== 'town' && (
          <Scenes
            list={added.scenes[place]}
            onWait={DRAWN_BY_FEATURES.includes(place) ? countRooms : undefined}
          />
        )}
        {/* A body may still be on its way; the room does not wait for it. */}
        <Suspense>
          {playing && !sleepwalker?.isOut && (
            <Person
              look={props.look}
              motion={() =>
                sleepwalker ? motionAsleep(sleepwalker) : ownMotion(place)
              }
              carrying={sleepwalker?.carrying ?? props.carrying}
              onStep={(now) => stepped(place, now)}
              who={YOU}
            />
          )}
        </Suspense>
        <Suspense>
          {partner && (
            <PartnerBody
              {...partner}
              touch={touches.partner}
              drunk={partnerDrunk}
              ill={partnerIll}
            />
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
          />
        )}
        {isChoosing && (
          <Pin
            element={coming}
            at={() => [PET_WAITS_FOR_CHOICE.x, 0.4, PET_WAITS_FOR_CHOICE.z]}
          />
        )}
        {props.next && <Marker {...props.next} />}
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
            className="grid size-11 place-items-center rounded-full bg-card text-card-foreground shadow-md"
          >
            <says.Icon className="size-6" />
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
}

/** What falls behind a window is drawn on the glass, where nobody sees it move. */
const FALLING_BEHIND_WINDOW_S = 1 / 20
function mostIndoors() {
  const { snow, rain } = weatherAt(serverNow())
  return snow || rain ? FALLING_BEHIND_WINDOW_S : BREATHING_ROOM_S
}

const add = (count: number, change: number) => count + change

/** Half of how wide a player is, in metres. */
const PLAYER_RADIUS_M = 0.26

/** Whoever stands where the box goes takes a step back. */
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

/** Out of the carrier, in full view, facing whoever looks at it. */
const PET_WAITS_FOR_CHOICE = { x: -2.3, z: 2.1, turn: 0.75 }

const NO_CAT = { lastReaction: null, hungry: false, bored: false }

/** Keeps a piece of the page in front of a point in the room. */
function Pin({
  element,
  at,
  inside = false,
}: {
  element: RefObject<HTMLElement | null>
  at: () => [number, number, number]
  /** Keeps all of it in the window, also beside a wall. */
  inside?: boolean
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
      // Nor behind what lies over the game, such as the list of things to do.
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
    element.current.style.visibility = 'visible'
    element.current.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`
  })
  return null
}

/** Moves the player and the camera, and works out what is within reach. */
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
  const camera = useThree((state) => state.camera)
  const look = useRef(OVERVIEW.look.clone())
  const lastNear = useRef<string | null>(null)
  const walked = useRef(0)
  const lastPlace = useRef(place)
  const last = useRef({ x: walker.x, z: walker.z, floor: 0 })
  // Whatever was in reach on the other side of the door is forgotten.
  useEffect(() => {
    lastNear.current = null
  }, [place])

  useFrame((_, delta) => {
    const seconds = Math.min(delta, 0.1)
    const plan: Level = LEVELS[place === 'town' ? 'flat' : place]
    const more = added.blocks[place]
    const level = more.length
      ? { ...plan, blocks: [...plan.blocks, ...more] }
      : plan
    // Halfway up the stairs the next floor takes over, and nobody notices.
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
      lookAt = new Vector3(
        clamp(you.x, level.camera.x),
        0.8 + floorUnder(place, you),
        clamp(you.z, level.camera.z),
      )
      eyeAt = lookAt.clone().add(EYE)
      // Both of you have to see where it runs.
      if (place === 'flat' && racingFor() !== null && !calm()) {
        lookAt.lerp(new Vector3(catSpot.x, 0.4, catSpot.z), 0.5)
        eyeAt = lookAt.clone().addScaledVector(EYE, 1.15)
      }
      if (choosing) {
        eyeAt = VIEW_WHILE_CHOOSING.eye
        lookAt = VIEW_WHILE_CHOOSING.look
      }

      const id = nearestSpot(spots(), walker, USUAL_REACH_M)?.id ?? null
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

/** Low winter sun through the windows, and soft light bounced off the walls. */
function Light({ indoors }: { indoors: boolean }) {
  const sun = useRef<DirectionalLight>(null)
  // Breathing and wagging do not show in a shadow that is one frame old.
  useShadows(() => (isSomebodyMoving(walker, Infinity) ? 0 : HARDLY_MOVING_S))
  useFrame(() => {
    if (!sun.current || indoors) return
    const { from, color, strength } = daylight().light
    // It wanders along the window, and stays high enough to reach the floor.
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

/** How closely the body follows where they are, which is smooth already. */
const FOLLOWS_CLOSELY = 20

/** Between a head and the name over it, and how much lower heads are in a seat. */
const HEAD_TO_NAME_M = 0.12
const SITTING = 0.3
const FALLEN = 0.85

export const partnerDrunk = () => drunkNow('partner')
export const partnerIll = () => illNow('partner')

/** Glides towards where somebody is, frame by frame. */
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
  // Beside you in the car it is plain who that is, and it hides the street.
  const move = useRide()?.move
  const isBesideYou = [isSeat, isAboard].some(
    (isIn) => isIn(move) && isIn(spot.gesture?.id),
  )
  const lower = useRef(0)
  const shown = useRef({ ...spot, speed: 0 })
  const target = useRef(spot)
  target.current = spot
  // Nobody glides across the room to bed, or back out of it.
  const wasInBed = useRef(inBed)
  if (wasInBed.current !== inBed) {
    wasInBed.current = inBed
    shown.current = { ...spot, speed: 0 }
  }
  useFrame((_, delta) => {
    const now = live?.()
    // Through a door already, while the page still shows this room.
    if (now?.place === target.current.place) target.current = now
    follow(
      shown.current,
      target.current,
      Math.min(delta, 0.1),
      now ? FOLLOWS_CLOSELY : undefined,
    )
    const { x, z, seat, floor } = motion()
    // Down and up with the head, which takes its time.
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
    // They find their own way to a chair: see moves/sitting.ts.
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

/** Each loads by itself, so that nobody vanishes when a new face turns up. */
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

/** Shows a new player where to go next, without a word. */
function Marker({ x, z }: { x: number; z: number }) {
  const arrow = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (arrow.current && !calm())
      arrow.current.position.y = 2.05 + Math.sin(clock.elapsedTime * 3) * 0.1
  })
  return (
    <group position={[x, 0, z]}>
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
