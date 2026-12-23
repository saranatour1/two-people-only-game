import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { PMREMGenerator, Vector3 } from 'three'
import type { Group } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { House, Landing } from '../types'
import { Key } from '../ui/key'
import { Cat, thought, useMood } from './cat'
import { Carrier, Flat, TableLamp } from './flat'
import type { FlatState } from './flat'
import { FLAT_LEVEL, STAIRS_LEVEL } from './levels'
import type { Place } from './levels'
import { Person } from './person'
import { Stairwell } from './stairwell'
import { catSpot, step, walker } from './walker'

/** Something within reach that E does something to. */
export type Spot = {
  id: string
  x: number
  z: number
  /** Height of the label above the floor. */
  y: number
  label: string
  reach?: number
  run: () => void
}

export type Partner = {
  spot: { x: number; z: number; turn: number }
  outfit: 0 | 1
  carrying: string | null
}

type StageProps = {
  /** False while the camera shows the whole flat behind the sign-up card. */
  playing: boolean
  place: Place
  flat: FlatState
  cat:
    | (Pick<House, 'petName' | 'lastReaction'> & {
        hungry: boolean
        bored: boolean
        petted: boolean
      })
    | null
  carrier: 'closed' | 'open' | null
  landing: Landing | null
  outfit: 0 | 1
  carrying: string | null
  partner: Partner | null
  spots: () => Array<Spot>
  near: Spot | null
  next: { x: number; z: number } | null
  onNear: (id: string | null) => void
  onWalked: () => void
}

const EYE = new Vector3(5.5, 6.5, 7.5)
// The way the camera looks across the floor, so W always walks away from you.
const AWAY = new Vector3(-EYE.x, 0, -EYE.z).normalize()
const OVERVIEW = {
  eye: new Vector3(9.4, 6.4, 10.6),
  look: new Vector3(-1.4, 0.6, 0.6),
}
const REACH = 1.3
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Stage(props: StageProps) {
  const { place, playing, partner, cat, near } = props
  const mood = useMood(cat ?? NO_CAT)
  const says = cat && place === 'flat' ? thought(mood, cat.petted) : null
  const label = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  return (
    <>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: OVERVIEW.eye.toArray(),
          fov: 35,
          near: 0.5,
          far: 60,
        }}
        frameloop={place === 'town' ? 'never' : 'always'}
      >
        <color attach="background" args={['#b4c6c1']} />
        <Light indoors={place === 'stairs'} />
        <Loop {...props} />
        {place === 'stairs' && props.landing ? (
          <Stairwell landing={props.landing} petName={cat?.petName ?? ''} />
        ) : (
          <>
            <Flat {...props.flat} />
            <TableLamp />
            {cat && <Cat mood={mood} petted={cat.petted} />}
            {props.carrier && <Carrier open={props.carrier === 'open'} />}
          </>
        )}
        {playing && (
          <Person
            outfit={props.outfit}
            motion={() => walker}
            carrying={props.carrying}
          />
        )}
        {partner && <PartnerBody {...partner} />}
        {near && <Pin element={label} at={() => [near.x, near.y, near.z]} />}
        {says && (
          <Pin
            element={bubble}
            at={() => [catSpot.x, catSpot.y + 1, catSpot.z]}
          />
        )}
        {props.next && <Marker {...props.next} />}
      </Canvas>
      {says && cat && (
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
      {near && (
        <div ref={label} className="invisible absolute top-0 left-0 z-[8]">
          <button
            type="button"
            onClick={near.run}
            className="flex items-center gap-2 rounded-xl bg-card py-1.5 pr-3.5 pl-1.5 text-base font-semibold whitespace-nowrap text-card-foreground shadow-lg"
          >
            <Key>E</Key>
            {near.label}
          </button>
        </div>
      )}
    </>
  )
}

const NO_CAT = { lastReaction: null, hungry: false, bored: false }

/** Keeps a piece of the page in front of a point in the room. */
function Pin({
  element,
  at,
}: {
  element: RefObject<HTMLElement | null>
  at: () => [number, number, number]
}) {
  const point = useRef(new Vector3())
  useFrame(({ camera, size }) => {
    if (!element.current) return
    const { x, y } = point.current.set(...at()).project(camera)
    const left = ((x + 1) / 2) * size.width
    const top = ((1 - y) / 2) * size.height
    element.current.style.visibility = 'visible'
    element.current.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`
  })
  return null
}

/** Moves the player and the camera, and works out what is within reach. */
function Loop({ playing, place, spots, onNear, onWalked }: StageProps) {
  const camera = useThree((state) => state.camera)
  const look = useRef(OVERVIEW.look.clone())
  const lastNear = useRef<string | null>(null)
  const walked = useRef(0)
  const lastPlace = useRef(place)

  useFrame((_, delta) => {
    const seconds = Math.min(delta, 0.1)
    const level = place === 'stairs' ? STAIRS_LEVEL : FLAT_LEVEL
    let eyeAt = OVERVIEW.eye
    let lookAt = OVERVIEW.look
    if (playing) {
      const before = walked.current
      walked.current += step(level, AWAY, seconds)
      if (before < 1 && walked.current >= 1) onWalked()

      const clamp = (value: number, limit: number) =>
        Math.min(limit, Math.max(-limit, value))
      lookAt = new Vector3(
        clamp(walker.x, level.camera.x),
        0.8,
        clamp(walker.z, level.camera.z),
      )
      eyeAt = lookAt.clone().add(EYE)

      let nearest: Spot | null = null
      let best = Infinity
      for (const spot of spots()) {
        const distance = Math.hypot(spot.x - walker.x, spot.z - walker.z)
        if (distance < (spot.reach ?? REACH) && distance < best) {
          nearest = spot
          best = distance
        }
      }
      const id = nearest?.id ?? null
      if (id !== lastNear.current) {
        lastNear.current = id
        onNear(id)
      }
    }
    const jump = calm() || lastPlace.current !== place
    lastPlace.current = place
    const follow = jump ? 1 : 1 - Math.exp(-4 * seconds)
    camera.position.lerp(eyeAt, follow)
    look.current.lerp(lookAt, follow)
    camera.lookAt(look.current)
  })
  return null
}

/** Low winter sun through the windows, and soft light bounced off the walls. */
function Light({ indoors }: { indoors: boolean }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const generator = new PMREMGenerator(gl)
    const room = generator.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = room.texture
    scene.environmentIntensity = 0.42
    return () => {
      scene.environment = null
      room.dispose()
      generator.dispose()
    }
  }, [gl, scene])
  return (
    <>
      <hemisphereLight args={['#dfeaf0', '#8a6d50', 0.45]} />
      <directionalLight
        position={[4, 9, 6.5]}
        intensity={indoors ? 1.1 : 2.3}
        color="#ffe6c4"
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

/** Glides towards the last place the partner reported, a few times a second. */
function PartnerBody({ spot, outfit, carrying }: Partner) {
  const shown = useRef({ ...spot, walking: false })
  const target = useRef(spot)
  target.current = spot
  useFrame((_, delta) => {
    const now = shown.current
    const dx = target.current.x - now.x
    const dz = target.current.z - now.z
    const distance = Math.hypot(dx, dz)
    // Further than a few steps means they came through a door.
    const share = distance > 3 ? 1 : Math.min(1, Math.min(delta, 0.1) * 7)
    now.x += dx * share
    now.z += dz * share
    now.turn = target.current.turn
    now.walking = distance > 0.06 && distance <= 3
  })
  return (
    <Person outfit={outfit} motion={() => shown.current} carrying={carrying} />
  )
}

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
