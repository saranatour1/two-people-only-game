import { asset } from '~/assets'
import { cn } from 'cn'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import {
  Suspense,
  memo,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode, Ref, RefObject } from 'react'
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
import { HARDLY_MOVING_S } from '../world/pace'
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
import { spotToUse } from '../world/spot'
import type { Spot } from '../world/spot'
import { kindOf } from '../../../convex/lib/rental'
import { isInTrain, trainFront } from '../features/death/railway'
import { carNow, isInCar, isSeat } from '../features/driving/car'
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
import { useAlike } from '../alike'
import { useTouch } from '../touch'
import { Steady } from '../steady'
import { Offer } from '../ui/offer'
import type { Offered } from '../ui/offer'
import { boxesOver, dodge } from '../ui/boxes'
import { Entrance } from './entrance'
import { Forest, nearForest } from './forest'
import { Ground, flow } from './ground'
import { Sky } from './night'
import { turnToSeeTalker } from './company'
import { pins, usePin } from './pins'
import { Quarters } from './quarter'
import { Specks } from './specks'
import { Streetlife, Cars } from './streetlife'
import { loadTown, once } from './town'
import type { Town } from './town'
import { watcher } from './viewer'
import { freeSpot, ways } from './ways'

type OutdoorsProps = {
  view: 'walk' | 'window'
  isBehindMap: boolean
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
  waiting: ReactNode
  hidden: boolean
}

const FURTHER_ON_A_TALL_SCREEN = 1.4
const REACH_M = 2.4
const CAMERA_BEHIND_YOU = { standing: 5.4, sitting: 3.6 }
const CAMERA_IN_CAR = { height: 1.9, further: 1.35, swing: 2.6, aside: 0 }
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

const shortestTurn = (from: number, to: number) =>
  MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI

const UP = new Vector3(0, 1, 0)

const areHidden = (before: OutdoorsProps, after: OutdoorsProps) =>
  before.hidden && after.hidden

export default memo(function Outdoors(props: OutdoorsProps) {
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
}, areHidden)

const Unseen = () => {
  useFrame(() => {}, 1)
  return null
}

function Arrived({ onArrive }: { onArrive: () => void }) {
  const latest = useRef(onArrive)
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 2) latest.current()
  })
  return null
}

const motionInTown = () => ownMotion('town')
const stepInTown = (now: Parameters<typeof stepped>[1]) => stepped('town', now)

function Scene({ town, ...props }: OutdoorsProps & { town: Town }) {
  const { offer, partner, view, hidden, isBehindMap } = props
  const { dpr, giveIn } = useDots('town', 1.75)
  const body = useRef<Group>(null)
  const [arrived, setArrived] = useState(false)
  const [visit, setVisit] = useState({ count: 0, hidden })
  if (visit.hidden !== hidden)
    setVisit({ count: visit.count + (hidden ? 0 : 1), hidden })
  const { move } = useRide() ?? {}
  const isSeated = isInCar(move) || isAboard(move) || kindOf(move) !== null
  return (
    <>
      <Canvas
        shadows
        frameloop={props.paused && !hidden ? 'demand' : 'never'}
        dpr={hidden ? 0.1 : dpr}
        camera={{ fov: 52, near: 0.3, far: 26_000, position: [24, 3, 70] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Steady>
            <Sky />
            {!hidden && <Fall />}
            <PlaceLight name="sky" intensity={1.5} dark={0.3} />
            <Ground town={town} />
            <Quarters town={town} />
            <Entrance />
            <Streetlife town={town} />
            <Cars town={town} />
          </Steady>
          {hidden ? null : view === 'window' ? (
            <Watch town={town} />
          ) : (
            <>
              <Walk key={visit.count} {...props} town={town} body={body} />
              <group ref={body} visible={false}>
                <Steady>
                  <Person
                    look={props.look}
                    motion={motionInTown}
                    carrying={isSeated ? null : props.carrying}
                    onStep={stepInTown}
                    who={YOU}
                  />
                </Steady>
              </group>
            </>
          )}
          {partner && !hidden && (
            <Steady>
              <PartnerBody
                {...partner}
                carrying={
                  isInCar(partner.spot.gesture?.id) ||
                  isAboard(partner.spot.gesture?.id) ||
                  kindOf(partner.spot.gesture?.id) !== null
                    ? null
                    : partner.carrying
                }
                tag={partner.tag}
                drunk={partnerDrunk}
                ill={partnerIll}
              />
            </Steady>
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
          <Steady>
            <Specks />
          </Steady>
          {!props.paused && !hidden && (
            <Pace
              name="Town"
              isLazy={() => isBehindMap}
              most={() => HARDLY_MOVING_S}
              onStrain={giveIn}
            />
          )}
          {isBehindMap && <Unseen />}
          <Arrived onArrive={() => setArrived(true)} />
        </Suspense>
      </Canvas>
      {!arrived && !hidden && props.waiting}
      {offer && view === 'walk' && !hidden && !isBehindMap && (
        <Use key={offer.at.id} {...offer} />
      )}
    </>
  )
}

function Use(offer: Offered) {
  const latest = useRef(offer.at)
  latest.current = offer.at
  const at = useRef(
    () => [latest.current.x, latest.current.y, latest.current.z] as const,
  ).current
  return (
    <div
      ref={usePin('near', at)}
      className="invisible absolute top-0 left-0 z-[8]"
    >
      <div className="-translate-x-1/2 -translate-y-1/2">
        <Offer {...offer} />
      </div>
    </div>
  )
}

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

const SHADOWS_FOLLOW_AFTER_M = 3
const CLEAR_SHADOWS_WITHIN_M = 16

function Watch({ town }: { town: Town }) {
  const forest = useForest(town)
  const sun = useRef<DirectionalLight>(null)
  const camera = useThree((state) => state.camera)
  useEffect(() => {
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

function Walk({
  town,
  isBehindMap,
  spots,
  onNear,
  body,
  blocks: added,
  neighbours,
}: OutdoorsProps & {
  town: Town
  body: RefObject<Group | null>
}) {
  const blocks = useAlike(added)
  const forest = useForest(town)
  const blocked = once(town, 'ways', () => ways(town, forest.spots))
  const tall = useMemo(() => blocks.filter((block) => block.tall), [blocks])
  const level = useMemo(
    () => ({
      bounds: EDGELESS,
      blocks,
      start: { x: 0, z: 0, turn: 0 },
      camera: { x: 0, z: 0 },
      blocked,
      pace: OUTDOORS,
    }),
    [blocked, blocks],
  )
  const touch = useTouch()
  const canvas = useThree((state) => state.gl.domElement)
  const sun = useRef<DirectionalLight>(null)
  const eye = useRef({
    yaw: walker.turn,
    tilt: 0.08,
    far: CAMERA_BEHIND_YOU.standing,
    held: 0,
  })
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
  const planted = useRef<readonly [number, number] | null>(null)
  const lastNear = useRef<string | null>(null)
  const last = useRef({ x: walker.x, z: walker.z })
  const wasSeeing = useRef(false)
  const used = useRef(0)
  const lit = useRef(new Vector3(Infinity))

  useEffect(() => {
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
  }, [canvas])

  useFrame(({ camera, size, scene }, delta) => {
    const seconds = Math.min(delta, 0.1)
    flow.value += seconds
    const now = eye.current

    const jumped =
      Math.hypot(walker.x - last.current.x, walker.z - last.current.z) > 6
    const riding = carryOn(level, !isBehindMap, seconds)
    const follows = riding ? (riding.follow ?? CAMERA_IN_CAR) : null
    if (jumped || !planted.current) {
      if (!riding) {
        const [x, z] = freeSpot(solid(level), [walker.x, walker.z])
        walker.x = x
        walker.z = z
      }
      now.yaw = walker.turn
      now.tilt = 0.08
    }
    if (!isBehindMap) {
      const forward = { x: Math.sin(now.yaw), z: Math.cos(now.yaw) }
      if (!riding) step(level, forward, seconds)
      now.held = Math.max(0, now.held - seconds)
      if ((riding || walker.walking) && !now.held) {
        const gap = shortestTurn(now.yaw, walker.turn + (follows?.aside ?? 0))
        if (follows) now.yaw += gap * Math.min(1, seconds * follows.swing)
        else if (Math.abs(gap) < 2.3)
          now.yaw += gap * Math.min(1, seconds * 1.3)
      }
      if (!riding && !walker.walking && !now.held)
        now.yaw += turnToSeeTalker(now.yaw) * Math.min(1, seconds * 3)
      if (settle.current) {
        const { yaw, far } = settle.current
        const gap = yaw === null ? 0 : shortestTurn(now.yaw, yaw)
        const share = Math.min(1, seconds * 2.2)
        now.yaw += gap * share
        now.far += (far - now.far) * share
        if (Math.abs(gap) < 0.01 && Math.abs(far - now.far) < 0.02)
          settle.current = null
      }
      const nearest = spotToUse(spots(), walker, REACH_M)?.id ?? null
      if (nearest !== lastNear.current) {
        lastNear.current = nearest
        onNear(nearest)
      }
    }
    last.current = { x: walker.x, z: walker.z }
    if (
      !planted.current ||
      Math.hypot(planted.current[0] - walker.x, planted.current[1] - walker.z) >
        6
    ) {
      planted.current = [walker.x, walker.z]
      forest.around(walker.x, walker.z)
    }

    const head = new Vector3(walker.x, follows?.height ?? 1.55, walker.z)
    const hasView = riding !== null && rideView(0, 0) !== null
    if (hasView !== wasSeeing.current) {
      wasSeeing.current = hasView
      now.yaw = walker.turn
      now.tilt = 0.08
    }
    const seen = riding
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
      now.far *
        (touch && size.width < size.height ? FURTHER_ON_A_TALL_SCREEN : 1) *
        (follows?.further ?? 1) +
      rush * VIEW_AT_SPEED.back +
      lag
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
    if (body.current) body.current.visible = reach > 1.5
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

    camera.position.copy(streetEye)
    camera.lookAt(streetLook)
    if (!seen) camera.rotateZ(pictureTilt())
    if (camera instanceof PerspectiveCamera) {
      camera.fov = 58 + rush * VIEW_AT_SPEED.fov
      camera.near = 0.2
      camera.updateProjectionMatrix()
    }
    if (scene.fog instanceof Fog) {
      scene.fog.near = 160
      scene.fog.far = 3200
    }

    if (sun.current) {
      const { x: midX, z: midZ } = seen?.at ?? walker
      const ahead = new Vector3(
        midX + Math.sin(now.yaw) * 26,
        0,
        midZ + Math.cos(now.yaw) * 26,
      )
      if (!(lit.current.distanceTo(ahead) < SHADOWS_FOLLOW_AFTER_M))
        lit.current.copy(ahead)
      shineOn(sun.current, lit.current, 46)
    }
    camera.updateMatrixWorld()
    movePins(camera, size.width, size.height)
  })
  useShadows(() => {
    const moves =
      rideView(0, 0) !== null ||
      Math.abs(carNow().speed) > 0.1 ||
      neighbours.some(
        ({ spot }) =>
          isInCar(spot.gesture?.id) || kindOf(spot.gesture?.id) !== null,
      ) ||
      isSomebodyMoving(walker, CLEAR_SHADOWS_WITHIN_M)
    return moves ? 0 : HARDLY_MOVING_S
  })

  return (
    <>
      <Sun ref={sun} />
      <Forest town={town} near={forest} />
    </>
  )
}

const point = new Vector3()

export function movePins(camera: Camera, width: number, height: number) {
  if (!pins.size) return
  const taken = boxesOver()
  for (const { element, at } of pins.values()) {
    point.set(...at()).project(camera)
    const front = point.z < 1 ? 1 : -1
    const x = ((point.x * front + 1) / 2) * width
    const y = ((1 - point.y * front) / 2) * height
    const left = MathUtils.clamp(x, 80, width - 80)
    const top = MathUtils.clamp(y, 100, height - 90)
    const { offsetWidth, offsetHeight } = element
    const box = {
      left: left - offsetWidth / 2,
      top: top - offsetHeight / 2,
      right: left + offsetWidth / 2,
      bottom: top + offsetHeight / 2,
    }
    const way = dodge(box, taken, { width, height })
    element.style.visibility = 'visible'
    element.style.transform = `translate(${left + way.x}px, ${top + way.y}px)`
  }
}
