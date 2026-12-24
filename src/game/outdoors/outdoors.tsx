import { asset } from '~/assets'
import { cn } from 'cn'
import { MapControls } from '@react-three/drei'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef, ReactNode, Ref, RefObject } from 'react'
import {
  Fog,
  MathUtils,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { Camera, DirectionalLight, Group } from 'three'
import { LetGo } from '../world/let-go'
import { PictureLoader } from '../world/pictures'
import type { Look } from '../../../convex/lib/look'
import { OUTDOORS } from '../features/moves/movement'
import { daylight } from '../world/daylight'
import { Fall } from './fall'
import { PlaceLight } from '../world/real'
import { isAboard } from '../world/aboard'
import { YOU, isSomebodyMoving } from '../world/bodies'
import { serverNow } from '../clock'
import { Pace, useDots } from '../world/frames'
import { BREATHING_ROOM_S, HARDLY_MOVING_S } from '../world/pace'
import { useShadows } from '../world/shadows'
import { Person } from '../world/person'
import { pictureTilt } from '../features/drinks/tipsy'
import {
  Neighbours,
  PartnerBody,
  ownMotion,
  partnerDrunk,
  partnerIll,
} from '../world/stage'
import type { Neighbour, Partner } from '../world/stage'
import type { Block } from '../world/levels'
import { nearestSpot } from '../world/spot'
import type { Spot } from '../world/spot'
import { isKind } from '../../../convex/lib/rental'
import { isInTrain, trainFront } from '../features/death/railway'
import { carNow, isSeat } from '../features/driving/car'
import { MIDDLE, inPark } from '../features/heidepark/layout'
import { covers } from '../features/toes/stub'
import {
  carryOn,
  rideView,
  solid,
  step,
  useRide,
  useSeat,
  walker,
} from '../world/walker'
import type { Gathered } from '../features/gather'
import { stepped } from '../features/sound/room'
import { Scenes } from '../features/scenes'
import { Offer } from '../ui/offer'
import type { Offered } from '../ui/offer'
import { boxesOver, dodge } from '../ui/boxes'
import { Entrance } from './entrance'
import { Forest, nearForest } from './forest'
import { Ground, flow } from './ground'
import { Sky } from './night'
import { turnToSeeTalker } from './company'
import { pins, placeTag, usePin, waitAtEdge } from './pins'
import type { Pin, Way } from './pins'
import { Quarters } from './quarter'
import { Specks } from './specks'
import { Streetlife, Cars } from './streetlife'
import { loadTown, once } from './town'
import type { Town } from './town'
import { watcher } from './viewer'
import { freeSpot, ways } from './ways'

type OutdoorsProps = {
  /**
   * `map` looks down on the same town you walk through. `window` leaves the
   * camera to whatever feature has you looking out.
   */
  view: 'walk' | 'map' | 'window'
  /** Where you are on the map while you are indoors. Null out in the street. */
  from: { x: number; z: number } | null
  /** The list of places lies over the map. */
  hasList: boolean
  /** Holds still behind the wardrobe, which has a mirror to draw. */
  paused: boolean
  look: Look
  carrying: string | null
  partner: Partner | null
  neighbours: ReadonlyArray<Neighbour>
  scenes: Gathered['scenes']['town']
  blocks: ReadonlyArray<Block>
  spots: () => Array<Spot>
  offer: Offered | null
  onNear: (id: string | null) => void
  /** Shows until the town is there. */
  waiting: ReactNode
  /**
   * Nobody is out. The houses, streets and pictures stay, because building them
   * again takes many times longer than coming back to them. Nothing is drawn.
   */
  hidden: boolean
}

const REACH_M = 2.4
/** How far the camera is behind you, and how far while you sit somewhere. */
const CAMERA_BEHIND_YOU = { standing: 5.4, sitting: 3.6 }
/** From behind a car you need to see more of the street. */
const CAMERA_IN_CAR = { height: 1.9, further: 1.35, swing: 2.6, aside: 0 }
/**
 * How the view shows how fast you go: it opens up and falls back at full speed,
 * in degrees and metres, and gets left behind a little while you speed up.
 */
const VIEW_AT_SPEED = {
  full: 14,
  fov: 13,
  back: 0.9,
  lags: 0.13,
  most: 0.8,
  pace: 2,
}
const EDGELESS = {
  minX: -Infinity,
  maxX: Infinity,
  minZ: -Infinity,
  maxZ: Infinity,
}
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** What the list of places covers, with the gap beside it. */
const LIST_WIDTH_PX = 346
/** On a phone the list is below the town instead. */
const listWidth = (window: number) => (window < 640 ? 0 : LIST_WIDTH_PX)
/** What else the bars at the top and the bottom keep free of waiting names. */
const KEPT_FREE_FOR_BARS = { top: 72, bottom: 40, side: 16 }

/** The short way round from one direction to another. */
const shortestTurn = (from: number, to: number) =>
  MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI

const OVERVIEW = {
  look: new Vector3(-20, 0, -8),
  eye: new Vector3(-80, 218, 215),
}
/** The same for whoever is in the Heide Park, which is a long way from town. */
const PARK_OVERVIEW = {
  look: new Vector3(MIDDLE.x + 50, 0, MIDDLE.z),
  eye: new Vector3(MIDDLE.x + 30, 650, MIDDLE.z + 440),
}
const UP = new Vector3(0, 1, 0)

export default function Outdoors(props: OutdoorsProps) {
  return (
    <div
      className={cn(
        'absolute inset-0 bg-[#a9b4c4]',
        props.hidden && 'invisible',
      )}
    >
      <Suspense fallback={!props.hidden && props.waiting}>
        <Scene {...props} town={use(loadTown())} />
      </Suspense>
    </div>
  )
}

/** Seconds that the map lies still before it is drawn less often. */
const MAP_SETTLES_AFTER_S = 0.5
/** Metres in a frame, which nobody sees from up there. */
const MAP_LIES_STILL_BELOW_M = 0.02

/**
 * Few pictures while the map lies still, because the people on it are a few
 * pixels tall. In the street there is always water or a flake that moves.
 */
function Asks({
  view,
  onStrain,
}: Pick<OutdoorsProps, 'view'> & { onStrain: () => void }) {
  const still = useRef(0)
  const last = useRef(new Vector3())
  useFrame(({ camera }, delta) => {
    const lies =
      view === 'map' &&
      last.current.distanceTo(camera.position) < MAP_LIES_STILL_BELOW_M
    last.current.copy(camera.position)
    still.current = lies ? still.current + delta : 0
  })
  const isLazy = () => still.current > MAP_SETTLES_AFTER_S
  return (
    <Pace
      name="Town"
      isLazy={isLazy}
      most={() => (isLazy() ? BREATHING_ROOM_S : HARDLY_MOVING_S)}
      onStrain={onStrain}
    />
  )
}

/** Mounts once every picture and model is there. */
function Arrived({ onArrive }: { onArrive: () => void }) {
  const latest = useRef(onArrive)
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 2) latest.current()
  })
  return null
}

function Scene({ town, ...props }: OutdoorsProps & { town: Town }) {
  const { offer, partner, view, hidden } = props
  const { dpr, giveIn } = useDots('town', 1.75)
  const body = useRef<Group>(null)
  const [arrived, setArrived] = useState(false)
  /** Everyone who moves starts anew each time, as if the town were. */
  const [visit, setVisit] = useState({ count: 0, hidden })
  if (visit.hidden !== hidden)
    setVisit({ count: visit.count + (hidden ? 0 : 1), hidden })
  // Nobody drives with a parcel in their arms. It lies in the back.
  const { move } = useRide() ?? {}
  const isSeated = isSeat(move) || isAboard(move) || isKind(move)
  return (
    <>
      <Canvas
        shadows
        // `Asks` draws the pictures. Held still, only what changes is drawn.
        frameloop={props.paused && !hidden ? 'demand' : 'never'}
        // As small as it gets, because its memory stays taken meanwhile.
        dpr={hidden ? 0.1 : dpr}
        camera={{ fov: 52, near: 0.3, far: 26_000, position: [24, 3, 70] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Sky />
          {view !== 'map' && !hidden && <Fall />}
          <PlaceLight name="sky" intensity={1.5} dark={0.3} />
          <Ground town={town} />
          <Quarters town={town} />
          <Entrance />
          <Streetlife town={town} />
          <Cars town={town} />
          {hidden ? null : view === 'window' ? (
            <Watch town={town} />
          ) : (
            <>
              <Walk
                key={visit.count}
                {...props}
                view={view}
                town={town}
                body={body}
              />
              <group ref={body} visible={false}>
                <Person
                  look={props.look}
                  motion={() => ownMotion('town')}
                  carrying={isSeated ? null : props.carrying}
                  onStep={(now) => stepped('town', now)}
                  who={YOU}
                />
              </group>
            </>
          )}
          {/* The map has its own mark for them. */}
          {partner && !hidden && (
            <PartnerBody
              {...partner}
              carrying={
                isSeat(partner.spot.gesture?.id) ||
                isAboard(partner.spot.gesture?.id) ||
                isKind(partner.spot.gesture?.id)
                  ? null
                  : partner.carrying
              }
              tag={view === 'map' ? undefined : partner.tag}
              drunk={partnerDrunk}
              ill={partnerIll}
            />
          )}
          <Neighbours
            list={
              hidden
                ? []
                : view === 'walk'
                  ? props.neighbours
                  : props.neighbours.map((one) => ({ ...one, tag: undefined }))
            }
          />
          {!hidden && (
            <LetGo>
              <Scenes list={props.scenes} />
            </LetGo>
          )}
          <Specks />
          {!props.paused && !hidden && <Asks view={view} onStrain={giveIn} />}
          <Arrived onArrive={() => setArrived(true)} />
        </Suspense>
      </Canvas>
      {!arrived && !hidden && props.waiting}
      {offer && view === 'walk' && !hidden && (
        <Use key={offer.at.id} {...offer} />
      )}
    </>
  )
}

/** The button on whatever is within reach. */
function Use(offer: Offered) {
  const latest = useRef(offer.at)
  latest.current = offer.at
  const at = useRef(
    () => [latest.current.x, latest.current.y, latest.current.z] as const,
  ).current
  return (
    <div
      ref={usePin('near', at, 'offer')}
      className="invisible absolute top-0 left-0 z-[8]"
    >
      <div className="-translate-x-1/2 -translate-y-1/2">
        <Offer {...offer} />
      </div>
    </div>
  )
}

/** The real trees around whoever looks at the town. */
function useForest(town: Town) {
  const twigs = useLoader(PictureLoader, asset('/soltau/twigs.webp'))
  return once(town, 'forest', () => {
    twigs.colorSpace = SRGBColorSpace
    return nearForest(town, twigs)
  })
}

const Sun = ({ ref }: { ref: Ref<DirectionalLight> }) => (
  <directionalLight
    ref={ref}
    castShadow
    shadow-mapSize={[4096, 4096]}
    shadow-bias={-0.0003}
  />
)

/** Points the sun or the moon at a square of the town, `half` metres to each side. */
function shineOn(
  sun: DirectionalLight,
  middle: { x: number; z: number },
  half: number,
) {
  const grain = (half * 2) / 4096
  const x = Math.round(middle.x / grain / 8) * grain * 8
  const z = Math.round(middle.z / grain / 8) * grain * 8
  const { shadow, target, position } = sun
  const { from, color, strength } = daylight().light
  sun.color.copy(color)
  sun.intensity = strength
  target.position.set(x, 0, z)
  position.set(x, 0, z).addScaledVector(from, half * 2.4 + 60)
  target.updateMatrixWorld()
  if (shadow.camera.right === half) return
  Object.assign(shadow.camera, {
    left: -half,
    right: half,
    top: half,
    bottom: -half,
    near: 1,
    far: half * 5 + 160,
  })
  shadow.normalBias = half * 0.0009
  shadow.camera.updateProjectionMatrix()
}

/**
 * Metres you go before the square of shadows goes along. Until then those of
 * the houses are kept.
 */
const SHADOWS_FOLLOW_AFTER_M = 3
/** Seconds between two looks at the shadows on a map that lies still. */
const MAP_SHADOWS_EVERY_S = 0.5
/** What moves this close to you has a shadow you can see well, in metres. */
const CLEAR_SHADOWS_WITHIN_M = 16
/** The share of a square of shadows that it can be off before you notice. */
const UNNOTICED_SHADOW_OFFSET = 0.02

/** The town as somebody indoors sees it, who does not move about. */
function Watch({ town }: { town: Town }) {
  const forest = useForest(town)
  const sun = useRef<DirectionalLight>(null)
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    // As the map or the street left it.
    camera.up.copy(UP)
    if (camera instanceof PerspectiveCamera) camera.clearViewOffset()
  }, [camera])
  useShadows(() => HARDLY_MOVING_S)
  useEffect(() => {
    const { x, z } = watcher()
    forest.around(x, z)
  }, [forest])
  useFrame(({ scene }, delta) => {
    flow.value += Math.min(delta, 0.1)
    const { x, z, turn } = watcher()
    if (scene.fog instanceof Fog) {
      scene.fog.near = 160
      scene.fog.far = 3200
    }
    if (sun.current)
      shineOn(
        sun.current,
        { x: x + Math.sin(turn) * 26, z: z + Math.cos(turn) * 26 },
        46,
      )
  })
  return (
    <>
      <Sun ref={sun} />
      <Forest town={town} near={forest} />
    </>
  )
}

/** Moves the player, the camera and the sunlight that follows them. */
function Walk({
  town,
  view,
  from,
  hasList,
  spots,
  onNear,
  body,
  blocks,
  neighbours,
}: Omit<OutdoorsProps, 'view'> & {
  view: 'walk' | 'map'
  town: Town
  body: RefObject<Group | null>
}) {
  const forest = useForest(town)
  const blocked = once(town, 'ways', () => ways(town, forest.spots))
  const tall = useMemo(() => blocks.filter((block) => block.tall), [blocks])
  const level = useMemo(
    () => ({
      // The town has its own edges, and they are part of `blocked`.
      bounds: EDGELESS,
      blocks,
      start: { x: 0, z: 0, turn: 0 },
      camera: { x: 0, z: 0 },
      blocked,
      pace: OUTDOORS,
    }),
    [blocked, blocks],
  )
  const canvas = useThree((state) => state.gl.domElement)
  const sun = useRef<DirectionalLight>(null)
  const controls = useRef<ComponentRef<typeof MapControls>>(null)
  const eye = useRef({
    yaw: walker.turn,
    tilt: 0.08,
    far: CAMERA_BEHIND_YOU.standing,
    held: 0,
  })
  /** Where the view swings to after you sat down or got up. */
  const settle = useRef<{ yaw: number | null; far: number } | null>(null)
  const seat = useSeat()
  const sat = useRef(seat)
  useEffect(() => {
    if (sat.current === seat) return
    sat.current = seat
    settle.current = seat
      ? { yaw: seat.turn, far: CAMERA_BEHIND_YOU.sitting }
      : { yaw: null, far: CAMERA_BEHIND_YOU.standing }
  }, [seat])
  const look = useRef(new Vector3(walker.x, 1.5, walker.z))
  /** 0 on the street, 1 above the town. */
  const height = useRef(view === 'map' ? 1 : 0)
  const planted = useRef<readonly [number, number] | null>(null)
  const lastNear = useRef<string | null>(null)
  const mapReady = useRef(false)
  const last = useRef({ x: walker.x, z: walker.z })
  /** The speed that the view has got used to, in metres a second. */
  const used = useRef(0)
  /** The square of the map that the shadows were last drawn for. */
  const shaded = useRef({ x: 0, z: 0, half: 0 })
  const isMapStill = useRef(false)
  /** The middle of the shadows in the street. */
  const lit = useRef(new Vector3(Infinity))
  /** Null until the first picture. */
  const wasIndoors = useRef<boolean | null>(null)

  // Drag to look around while walking.
  useEffect(() => {
    if (view !== 'walk') return
    let from: { x: number; y: number } | null = null
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, y: event.clientY }
      canvas.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (!from) return
      settle.current = null
      const now = eye.current
      now.yaw -= (event.clientX - from.x) * 0.005
      now.tilt = MathUtils.clamp(
        now.tilt + (event.clientY - from.y) * 0.003,
        -0.22,
        0.9,
      )
      now.held = 1.6
      from = { x: event.clientX, y: event.clientY }
    }
    const up = () => {
      from = null
    }
    const wheel = (event: WheelEvent) => {
      settle.current = null
      eye.current.far = MathUtils.clamp(
        eye.current.far + event.deltaY * 0.005,
        2.6,
        12,
      )
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: true })
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
    }
  }, [canvas, view])

  // The map opens on the old town, wherever it was dragged to last time.
  const overview = useRef({
    eye: OVERVIEW.eye.clone(),
    look: OVERVIEW.look.clone(),
  })
  const isInPark = !from && inPark(walker)
  useEffect(() => {
    if (view !== 'map') return
    const { eye, look } = isInPark ? PARK_OVERVIEW : OVERVIEW
    overview.current = { eye: eye.clone(), look: look.clone() }
  }, [view, isInPark])

  useFrame(({ camera, size, scene }, delta) => {
    const seconds = Math.min(delta, 0.1)
    flow.value += seconds
    const now = eye.current

    // Indoors you walk about in another plan, which means nothing here.
    const you = from ?? walker
    const cameOut = wasIndoors.current === true && !from
    wasIndoors.current = from !== null
    const jumped =
      cameOut || Math.hypot(you.x - last.current.x, you.z - last.current.z) > 6
    // Goes on while you look at the map, or your partner would lose you.
    const riding = carryOn(level, view === 'walk', seconds)
    const follows = riding ? (riding.follow ?? CAMERA_IN_CAR) : null
    if (!from && (jumped || !planted.current)) {
      if (!riding) {
        const [x, z] = freeSpot(solid(level), [walker.x, walker.z])
        walker.x = x
        walker.z = z
      }
      now.yaw = walker.turn
      now.tilt = 0.08
    }
    if (view === 'walk') {
      const forward = { x: Math.sin(now.yaw), z: Math.cos(now.yaw) }
      if (!riding) step(level, forward, seconds)
      now.held = Math.max(0, now.held - seconds)
      // The view swings in behind you, unless you walk towards it.
      if ((riding || walker.walking) && !now.held) {
        const gap = shortestTurn(now.yaw, walker.turn + (follows?.aside ?? 0))
        if (follows) now.yaw += gap * Math.min(1, seconds * follows.swing)
        else if (Math.abs(gap) < 2.3)
          now.yaw += gap * Math.min(1, seconds * 1.3)
      }
      if (!riding && !walker.walking && !now.held)
        now.yaw += turnToSeeTalker(now.yaw) * Math.min(1, seconds * 3)
      // On a bench you look at what it was put there for.
      if (settle.current) {
        const { yaw, far } = settle.current
        const gap = yaw === null ? 0 : shortestTurn(now.yaw, yaw)
        const share = Math.min(1, seconds * 2.2)
        now.yaw += gap * share
        now.far += (far - now.far) * share
        if (Math.abs(gap) < 0.01 && Math.abs(far - now.far) < 0.02)
          settle.current = null
      }
      const nearest = nearestSpot(spots(), walker, REACH_M)?.id ?? null
      if (nearest !== lastNear.current) {
        lastNear.current = nearest
        onNear(nearest)
      }
    }
    last.current = { x: you.x, z: you.z }
    if (
      !planted.current ||
      Math.hypot(planted.current[0] - you.x, planted.current[1] - you.z) > 6
    ) {
      planted.current = [you.x, you.z]
      forest.around(you.x, you.z)
    }

    // Behind the player's shoulder, but never inside a house or a train.
    const head = new Vector3(you.x, follows?.height ?? 1.55, you.z)
    const seen =
      riding && view === 'walk'
        ? rideView(shortestTurn(walker.turn, now.yaw), now.tilt)
        : null
    const drives = isSeat(riding?.move)
      ? carNow().speed
      : (riding?.speed?.() ?? 0)
    const speed = calm() ? 0 : Math.abs(seen ? seen.speed : drives)
    used.current = MathUtils.damp(
      used.current,
      speed,
      VIEW_AT_SPEED.pace,
      seconds,
    )
    const rush = Math.min(1, used.current / VIEW_AT_SPEED.full)
    const lag = MathUtils.clamp(
      (speed - used.current) * VIEW_AT_SPEED.lags,
      -VIEW_AT_SPEED.most,
      VIEW_AT_SPEED.most,
    )
    const far =
      now.far * (follows?.further ?? 1) + rush * VIEW_AT_SPEED.back + lag
    const flat = Math.cos(now.tilt)
    const back = new Vector3(
      -Math.sin(now.yaw) * flat,
      Math.sin(now.tilt),
      -Math.cos(now.yaw) * flat,
    )
    const train = trainFront(serverNow())
    let reach = far
    for (let r = 0.5; r <= far + 0.4; r += 0.2) {
      const [x, z] = [head.x + back.x * r, head.z + back.z * r]
      if (seen) break
      const isInside =
        town.inBuilding(x, z) ||
        tall.some((block) => covers(block, x, z)) ||
        (train !== null && isInTrain({ x, z }, train))
      if (!isInside) continue
      reach = Math.max(0.6, r - 0.45)
      break
    }
    // With a wall right behind you, look out of your own eyes.
    if (body.current)
      body.current.visible = !from && (reach > 1.5 || view === 'map')
    const streetEye = head.clone().addScaledVector(back, reach)
    streetEye.y = Math.max(0.35, streetEye.y + 0.25)
    const streetLook = head
      .clone()
      .add(new Vector3(Math.sin(now.yaw), 0.16, Math.cos(now.yaw)))
    if (seen) {
      streetEye.copy(seen.eye)
      streetLook.copy(seen.look)
    }
    camera.up.copy(seen && !calm() ? seen.up : UP)

    const goal = view === 'map' ? 1 : 0
    height.current =
      calm() || jumped
        ? goal
        : MathUtils.clamp(
            height.current + Math.sign(goal - height.current) * seconds * 0.8,
            Math.min(goal, height.current),
            Math.max(goal, height.current),
          )
    const t = MathUtils.smootherstep(height.current, 0, 1)
    const above = height.current === 1
    if (controls.current) controls.current.enabled = above
    if (above && controls.current) {
      if (!mapReady.current) {
        mapReady.current = true
        camera.position.copy(overview.current.eye)
        controls.current.target.copy(overview.current.look)
      }
      controls.current.update()
      overview.current.eye.copy(camera.position)
      overview.current.look.copy(controls.current.target)
      look.current.copy(controls.current.target)
    } else {
      mapReady.current = false
      camera.position.lerpVectors(streetEye, overview.current.eye, t)
      look.current.lerpVectors(streetLook, overview.current.look, t)
      camera.lookAt(look.current)
      if (!seen) camera.rotateZ(pictureTilt() * (1 - t))
    }
    const distance = camera.position.distanceTo(look.current)
    if (camera instanceof PerspectiveCamera) {
      camera.fov = MathUtils.lerp(58 + rush * VIEW_AT_SPEED.fov, 38, t)
      camera.near = MathUtils.lerp(0.2, 6, t * t)
      // The list of places covers the left, or the lower half of a phone, and
      // at work the bar covers the bottom, so the town moves over.
      camera.setViewOffset(
        size.width,
        size.height,
        hasList ? (-listWidth(size.width) / 2) * t : 0,
        hasList && listWidth(size.width) ? 0 : size.height * 0.2 * t,
        size.width,
        size.height,
      )
    }
    if (scene.fog instanceof Fog) {
      scene.fog.near = MathUtils.lerp(160, distance * 1.6, t)
      scene.fog.far = MathUtils.lerp(3200, distance * 9 + 5000, t)
    }

    // Sharp shadows around you, wide ones over the town.
    if (sun.current) {
      const { x: midX, z: midZ } = seen?.at ?? you
      const ahead = new Vector3(
        midX + Math.sin(now.yaw) * 26,
        0,
        midZ + Math.cos(now.yaw) * 26,
      )
      if (!(lit.current.distanceTo(ahead) < SHADOWS_FOLLOW_AFTER_M))
        lit.current.copy(ahead)
      const middle = t > 0.5 ? look.current : lit.current
      const half = t > 0.5 ? MathUtils.clamp(distance * 0.8, 90, 1100) : 46
      shineOn(sun.current, middle, half)
      const { x, z } = middle
      const off = Math.max(
        Math.abs(x - shaded.current.x),
        Math.abs(z - shaded.current.z),
        Math.abs(half - shaded.current.half),
      )
      isMapStill.current = above && off < half * UNNOTICED_SHADOW_OFFSET
      if (!isMapStill.current) shaded.current = { x, z, half }
    }
    // Moved just now, and otherwise only up to date once the picture is drawn.
    camera.updateMatrixWorld()
    movePins(camera, size.width, size.height)
  })
  useShadows(() => {
    if (isMapStill.current) return MAP_SHADOWS_EVERY_S
    const moves =
      view === 'map' ||
      rideView(0, 0) !== null ||
      Math.abs(carNow().speed) > 0.1 ||
      neighbours.some(
        ({ spot }) => isSeat(spot.gesture?.id) || isKind(spot.gesture?.id),
      ) ||
      isSomebodyMoving(walker, CLEAR_SHADOWS_WITHIN_M)
    return moves ? 0 : HARDLY_MOVING_S
  })

  return (
    <>
      <Sun ref={sun} />
      <Forest town={town} near={forest} />
      <MapControls
        ref={controls}
        enabled={false}
        minDistance={90}
        maxDistance={11_000}
        maxPolarAngle={1.25}
        zoomSpeed={1.2}
        screenSpacePanning={false}
      />
      <You view={view} from={from} />
    </>
  )
}

const point = new Vector3()

/** Keeps the labels on the page in front of their places. */
export function movePins(camera: Camera, width: number, height: number) {
  const seen = (pin: Pin) => {
    point.set(...pin.at()).project(camera)
    // Behind the camera everything is mirrored.
    const front = point.z < 1 ? 1 : -1
    const x = ((point.x * front + 1) / 2) * width
    const y = ((1 - point.y * front) / 2) * height
    const inside = front > 0 && x > 0 && x < width && y > 0 && y < height
    return { x, y, inside, behind: front < 0 }
  }
  const put = ({ element }: Pin, x: number, y: number) => {
    element.style.visibility = 'visible'
    element.style.transform = `translate(${x}px, ${y}px)`
  }
  const all = [...pins.values()]
  const tags = all.filter(({ kind }) => kind === 'tag')
  // The page has them in order of importance.
  tags.sort((one, two) =>
    one.element.compareDocumentPosition(two.element) &
    Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1,
  )
  /** Where nothing else can go. */
  const taken = all.length ? boxesOver() : []

  for (const pin of all) {
    if (pin.kind !== 'offer' && pin.kind !== 'token') continue
    const { x, y, inside } = seen(pin)
    if (pin.kind === 'offer') {
      // Waits at the edge while its place is outside the picture.
      const left = MathUtils.clamp(x, 80, width - 80)
      const top = MathUtils.clamp(y, 100, height - 90)
      const { offsetWidth, offsetHeight } = pin.element
      const box = {
        left: left - offsetWidth / 2,
        top: top - offsetHeight / 2,
        right: left + offsetWidth / 2,
        bottom: top + offsetHeight / 2,
      }
      const way = dodge(box, taken, { width, height })
      put(pin, left + way.x, top + way.y)
      continue
    }
    if (!inside) {
      pin.element.style.visibility = 'hidden'
      continue
    }
    put(pin, x, y)
    taken.push({ left: x - 20, top: y - 20, right: x + 20, bottom: y + 20 })
  }
  const waiting: Array<{ pin: Pin; at: ReturnType<typeof seen> }> = []
  for (const pin of tags) {
    const { element } = pin
    const at = seen(pin)
    const { x, y, inside } = at
    element.toggleAttribute('data-away', false)
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    const placed = inside
      ? placeTag({ x, y }, size, taken, sides.get(element))
      : null
    if (!placed) {
      if (pin.stays) waiting.push({ pin, at })
      else element.style.visibility = 'hidden'
      continue
    }
    sides.set(element, placed.way)
    element.toggleAttribute('data-left', placed.way.isLeft)
    put(pin, placed.box.left, placed.box.top)
    taken.push(placed.box)
  }
  // Last, so that they find room between the others.
  for (const { pin, at } of waiting) {
    const { element } = pin
    element.toggleAttribute('data-away', true)
    const placed = waitAtEdge(
      at,
      { width: element.offsetWidth, height: element.offsetHeight },
      {
        left:
          listWidth(width) + (listWidth(width) ? 8 : KEPT_FREE_FOR_BARS.side),
        top: KEPT_FREE_FOR_BARS.top,
        right: width - KEPT_FREE_FOR_BARS.side,
        bottom: listWidth(width)
          ? height - KEPT_FREE_FOR_BARS.bottom
          : height * 0.62 - 124,
      },
      taken,
    )
    if (!placed) {
      element.style.visibility = 'hidden'
      continue
    }
    // The arrow is on the side it points to.
    element.toggleAttribute('data-left', Math.abs(placed.toward) < 90)
    element.style.setProperty('--toward', `${placed.toward}deg`)
    put(pin, placed.box.left, placed.box.top)
    taken.push(placed.box)
  }
  for (const pin of all) {
    if (pin.kind) continue
    const { x, y, inside } = seen(pin)
    const half = (pin.element.firstElementChild as HTMLElement).offsetWidth / 2
    const isFree = !taken.some(
      ({ left, top, right, bottom }) =>
        x + half > left && x - half < right && y + 10 > top && y - 10 < bottom,
    )
    if (inside && isFree) put(pin, x, y)
    else pin.element.style.visibility = 'hidden'
  }
}

/** Which side each name is on. */
const sides = new WeakMap<HTMLElement, Way>()

/** A ring on the pavement, so you can find yourself from above. */
function You({ view, from }: Pick<OutdoorsProps, 'view' | 'from'>) {
  const ring = useRef<Group>(null)
  useFrame(({ camera }) => {
    if (!ring.current) return
    const { x, z } = from ?? walker
    ring.current.position.set(x, 0.1, z)
    ring.current.scale.setScalar(
      Math.max(1, camera.position.distanceTo(ring.current.position) / 60),
    )
  })
  return (
    <group ref={ring} visible={view === 'map'}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={6}>
        <ringGeometry args={[0.75, 1.05, 40]} />
        <meshBasicMaterial
          color="#ffd257"
          toneMapped={false}
          depthTest={false}
          transparent
        />
      </mesh>
    </group>
  )
}
