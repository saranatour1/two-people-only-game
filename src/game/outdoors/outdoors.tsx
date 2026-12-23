import { MapControls } from '@react-three/drei'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef, Ref, RefObject } from 'react'
import {
  EquirectangularReflectionMapping,
  Fog,
  MathUtils,
  PerspectiveCamera,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three'
import type { Camera, DirectionalLight, Group } from 'three'
import type { Look } from '../../../convex/lib/look'
import { OUTDOORS } from '../features/moves/movement'
import { PlaceLight } from '../world/real'
import { Person } from '../world/person'
import { Neighbours, PartnerBody, ownMotion } from '../world/stage'
import type { Neighbour, Partner } from '../world/stage'
import type { Block } from '../world/levels'
import { nearestSpot } from '../world/spot'
import type { Spot } from '../world/spot'
import { covers } from '../features/toes/stub'
import { solid, step, useSeat, walker } from '../world/walker'
import type { Gathered } from '../features/gather'
import { Scenes } from '../features/scenes'
import { Offer } from '../ui/offer'
import type { Offered } from '../ui/offer'
import { Forest, nearForest } from './forest'
import { Ground, flow } from './ground'
import { besideTalk } from './company'
import { atEdge, inPicture } from './edge'
import type { Label, Seen } from './edge'
import { pins, usePin } from './pins'
import { Quarters } from './quarter'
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
}

/** Where the sun stands in the photographed sky, so the shadows agree. */
const SUN = new Vector3(0.5546, 0.742, 0.3767)
const HAZE = '#a9b4c4'
const REACH = 2.4
/** How far the camera is behind you, and how far while you sit somewhere. */
const BEHIND = { standing: 5.4, sitting: 3.6 }
const EDGELESS = {
  minX: -Infinity,
  maxX: Infinity,
  minZ: -Infinity,
  maxZ: Infinity,
}
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The short way round from one direction to another. */
const turnTo = (from: number, to: number) =>
  MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI

const OVERVIEW = {
  look: new Vector3(-20, 0, -8),
  eye: new Vector3(-80, 218, 215),
}

export default function Outdoors(props: OutdoorsProps) {
  return (
    <div className="absolute inset-0 bg-[#a9b4c4]">
      <Suspense fallback={<Arriving text={WAITING[props.view]} />}>
        <Scene {...props} town={use(loadTown())} />
      </Suspense>
    </div>
  )
}

const Arriving = ({ text = 'Going out…' }: { text?: string }) => (
  <p
    role="status"
    className="absolute inset-0 grid place-items-center text-lg font-semibold text-[#22303a]"
  >
    {text}
  </p>
)

const WAITING = {
  walk: 'Going out…',
  map: 'Going out…',
  window: 'Looking out…',
}

/** Frames slower than this, one after the other, mean a slow computer. */
const SLOW_FRAME = 1 / 30
const PATIENCE = 45

/** Draws fewer pixels on a computer that cannot keep up. */
function Pace() {
  const slow = useRef(0)
  const setDpr = useThree((state) => state.setDpr)
  useFrame((_, delta) => {
    slow.current = delta > SLOW_FRAME ? slow.current + 1 : 0
    if (slow.current === PATIENCE) setDpr(1)
  })
  return null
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
  const { offer, partner, view } = props
  const body = useRef<Group>(null)
  const [arrived, setArrived] = useState(false)
  return (
    <>
      <Canvas
        shadows
        frameloop={props.paused ? 'demand' : 'always'}
        dpr={[1, 1.75]}
        camera={{ fov: 52, near: 0.3, far: 26_000, position: [24, 3, 70] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Sky />
          <PlaceLight name="sky" intensity={1.5} />
          <Ground town={town} />
          <Quarters town={town} />
          <Streetlife town={town} />
          <Cars town={town} />
          {view === 'window' ? (
            <Watch town={town} />
          ) : (
            <>
              <Walk {...props} view={view} town={town} body={body} />
              <group ref={body}>
                <Person
                  look={props.look}
                  motion={() => ownMotion('town')}
                  carrying={props.carrying}
                />
              </group>
            </>
          )}
          {/* The map has its own mark for them. */}
          {partner && (
            <PartnerBody
              {...partner}
              tag={view === 'map' ? undefined : partner.tag}
            />
          )}
          <Neighbours
            list={
              view === 'walk'
                ? props.neighbours
                : props.neighbours.map((one) => ({ ...one, tag: undefined }))
            }
          />
          <Scenes list={props.scenes} />
          <Pace />
          <Arrived onArrive={() => setArrived(true)} />
        </Suspense>
      </Canvas>
      {!arrived && <Arriving text={WAITING[view]} />}
      {offer && view === 'walk' && <Use key={offer.at.id} {...offer} />}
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
      ref={usePin('near', at, true)}
      className="invisible absolute top-0 left-0 z-[8]"
    >
      <div className="-translate-x-1/2 -translate-y-1/2">
        <Offer {...offer} />
      </div>
    </div>
  )
}

function Sky() {
  const scene = useThree((state) => state.scene)
  const sky = useLoader(TextureLoader, '/soltau/sky.webp')
  useEffect(() => {
    sky.mapping = EquirectangularReflectionMapping
    sky.colorSpace = SRGBColorSpace
    scene.background = sky
    scene.fog = new Fog(HAZE, 200, 5000)
    return () => {
      scene.background = null
      scene.fog = null
    }
  }, [scene, sky])
  return null
}

/** The real trees around whoever looks at the town. */
function useForest(town: Town) {
  const twigs = useLoader(TextureLoader, '/soltau/twigs.webp')
  return once(town, 'forest', () => {
    twigs.colorSpace = SRGBColorSpace
    return nearForest(town, twigs)
  })
}

const Sun = ({ ref }: { ref: Ref<DirectionalLight> }) => (
  <directionalLight
    ref={ref}
    castShadow
    intensity={3.6}
    color="#ffeed6"
    shadow-mapSize={[4096, 4096]}
    shadow-bias={-0.0003}
  />
)

/** Points the sun at a square of the town, `half` metres to each side. */
function shineOn(
  sun: DirectionalLight,
  middle: { x: number; z: number },
  half: number,
) {
  const grain = (half * 2) / 4096
  const x = Math.round(middle.x / grain / 8) * grain * 8
  const z = Math.round(middle.z / grain / 8) * grain * 8
  const { shadow, target, position } = sun
  target.position.set(x, 0, z)
  position.set(x, 0, z).addScaledVector(SUN, half * 2.4 + 60)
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

/** The town as somebody indoors sees it, who does not move about. */
function Watch({ town }: { town: Town }) {
  const forest = useForest(town)
  const sun = useRef<DirectionalLight>(null)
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
  spots,
  onNear,
  body,
  blocks,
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
    far: BEHIND.standing,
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
      ? { yaw: seat.turn, far: BEHIND.sitting }
      : { yaw: null, far: BEHIND.standing }
  }, [seat])
  const look = useRef(new Vector3(walker.x, 1.5, walker.z))
  /** 0 on the street, 1 above the town. */
  const height = useRef(view === 'map' ? 1 : 0)
  const planted = useRef<readonly [number, number] | null>(null)
  const lastNear = useRef<string | null>(null)
  const mapReady = useRef(false)
  const last = useRef({ x: walker.x, z: walker.z })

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
  useEffect(() => {
    if (view !== 'map') return
    overview.current = {
      eye: OVERVIEW.eye.clone(),
      look: OVERVIEW.look.clone(),
    }
  }, [view])

  useFrame(({ camera, size, scene }, delta) => {
    const seconds = Math.min(delta, 0.1)
    flow.value += seconds
    const now = eye.current

    const jumped =
      Math.hypot(walker.x - last.current.x, walker.z - last.current.z) > 6
    if (jumped || !planted.current) {
      const [x, z] = freeSpot(solid(level), [walker.x, walker.z])
      walker.x = x
      walker.z = z
      now.yaw = walker.turn
      now.tilt = 0.08
    }
    if (view === 'walk') {
      const forward = { x: Math.sin(now.yaw), z: Math.cos(now.yaw) }
      step(level, forward, seconds)
      now.held = Math.max(0, now.held - seconds)
      // The view swings in behind you, unless you walk towards it.
      if (walker.walking && !now.held) {
        const gap = turnTo(now.yaw, walker.turn)
        if (Math.abs(gap) < 2.3) now.yaw += gap * Math.min(1, seconds * 1.3)
      }
      if (!walker.walking && !now.held)
        now.yaw += besideTalk(now.yaw) * Math.min(1, seconds * 3)
      // On a bench you look at what it was put there for.
      if (settle.current) {
        const { yaw, far } = settle.current
        const gap = yaw === null ? 0 : turnTo(now.yaw, yaw)
        const share = Math.min(1, seconds * 2.2)
        now.yaw += gap * share
        now.far += (far - now.far) * share
        if (Math.abs(gap) < 0.01 && Math.abs(far - now.far) < 0.02)
          settle.current = null
      }
      const nearest = nearestSpot(spots(), walker, REACH)?.id ?? null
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

    // Behind the player's shoulder, but never inside a house.
    const head = new Vector3(walker.x, 1.55, walker.z)
    const flat = Math.cos(now.tilt)
    const back = new Vector3(
      -Math.sin(now.yaw) * flat,
      Math.sin(now.tilt),
      -Math.cos(now.yaw) * flat,
    )
    let reach = now.far
    for (let r = 0.5; r <= now.far + 0.4; r += 0.2) {
      const [x, z] = [head.x + back.x * r, head.z + back.z * r]
      if (!town.inBuilding(x, z) && !tall.some((block) => covers(block, x, z)))
        continue
      reach = Math.max(0.6, r - 0.45)
      break
    }
    // With a wall right behind you, look out of your own eyes.
    if (body.current) body.current.visible = reach > 1.5 || view === 'map'
    const streetEye = head.clone().addScaledVector(back, reach)
    streetEye.y = Math.max(0.35, streetEye.y + 0.25)
    const streetLook = head
      .clone()
      .add(new Vector3(Math.sin(now.yaw), 0.16, Math.cos(now.yaw)))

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
    }
    const distance = camera.position.distanceTo(look.current)
    if (camera instanceof PerspectiveCamera) {
      camera.fov = MathUtils.lerp(58, 38, t)
      camera.near = MathUtils.lerp(0.2, 6, t * t)
      camera.updateProjectionMatrix()
    }
    if (scene.fog instanceof Fog) {
      scene.fog.near = MathUtils.lerp(160, distance * 1.6, t)
      scene.fog.far = MathUtils.lerp(3200, distance * 9 + 5000, t)
    }

    // Sharp shadows around you, wide ones over the town.
    if (sun.current) {
      const middle =
        t > 0.5
          ? look.current
          : new Vector3(
              walker.x + Math.sin(now.yaw) * 26,
              0,
              walker.z + Math.cos(now.yaw) * 26,
            )
      const half = t > 0.5 ? MathUtils.clamp(distance * 0.8, 90, 1100) : 46
      shineOn(sun.current, middle, half)
    }
    // Moved just now, and otherwise only up to date once the picture is drawn.
    camera.updateMatrixWorld()
    movePins(camera, size.width, size.height)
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
      <You view={view} />
    </>
  )
}

const point = new Vector3()

/** Keeps the labels on the page in front of their places. */
export function movePins(camera: Camera, width: number, height: number) {
  const size = { width, height }
  const labels: Array<Label> = []
  const outside: Array<{ element: HTMLElement; at: Seen }> = []
  const put = (element: HTMLElement, label: Label) => {
    labels.push(label)
    element.style.visibility = 'visible'
    element.style.transform = `translate(${label.left}px, ${label.top}px)`
  }
  for (const { element, at, stays } of pins.values()) {
    point.set(...at()).project(camera)
    // Behind the camera everything is mirrored.
    const behind = point.z >= 1
    const x = ((point.x * (behind ? -1 : 1) + 1) / 2) * width
    const y = ((1 - point.y * (behind ? -1 : 1)) / 2) * height
    if (stays) {
      const label = inPicture({ x, y, behind }, size)
      if (label) {
        delete element.dataset.away
        put(element, label)
      } else outside.push({ element, at: { x, y, behind } })
    } else if (
      !behind &&
      x > -30 &&
      x < width + 30 &&
      y > -30 &&
      y < height + 30
    )
      put(element, { left: x, top: y })
    else element.style.visibility = 'hidden'
  }
  // Last, so that they find room between the others.
  for (const { element, at } of outside) {
    const { side, toward, ...label } = atEdge(at, size, labels)
    element.dataset.away = side
    element.style.setProperty('--toward', `${toward}deg`)
    put(element, label)
  }
}

/** A ring on the pavement, so you can find yourself from above. */
function You({ view }: { view: 'walk' | 'map' }) {
  const ring = useRef<Group>(null)
  useFrame(({ camera }) => {
    if (!ring.current) return
    ring.current.position.set(walker.x, 0.1, walker.z)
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
