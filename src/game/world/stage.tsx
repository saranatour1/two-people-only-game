import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import type { RefObject } from 'react'
import { AgXToneMapping, Vector3 } from 'three'
import type { Group } from 'three'
import type { Look } from '../../../convex/lib/look'
import { findPetLook } from '../../../convex/lib/petLooks'
import type { House, Landing } from '../types'
import { Key } from '../ui/key'
import { thought, useMood } from './mood'
import { Carrier, Flat, TableLamp } from './flat'
import type { FlatState } from './flat'
import { Finish } from './finish'
import { FLAT_LEVEL, STAIRS_LEVEL } from './levels'
import type { Place } from './levels'
import { Person, preloadPerson } from './person'
import { Pet } from './pet'
import { PlaceLight } from './real'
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
  look: Look
  carrying: string | null
}

type StageProps = {
  /** False while the camera shows the whole flat behind the sign-up card. */
  playing: boolean
  /** Holds still behind the wardrobe, which has a mirror to draw. */
  paused: boolean
  place: Place
  flat: FlatState
  cat:
    | (Pick<House, 'petName' | 'look' | 'lastReaction'> & {
        hungry: boolean
        bored: boolean
        petted: boolean
      })
    | null
  /** The look being considered, beside the carrier. */
  choosing: string | null
  carrier: 'closed' | 'open' | null
  landing: Landing | null
  look: Look
  carrying: string | null
  partner: Partner | null
  spots: () => Array<Spot>
  near: Spot | null
  next: { x: number; z: number } | null
  onNear: (id: string | null) => void
  onWalked: () => void
}

const EYE = new Vector3(3.9, 4.1, 5.4)
// The way the camera looks across the floor, so W always walks away from you.
const AWAY = new Vector3(-EYE.x, 0, -EYE.z).normalize()
const OVERVIEW = {
  eye: new Vector3(7.4, 4.6, 8.6),
  look: new Vector3(-1.6, 0.3, 0.2),
}
// Close enough to see its face, and to the right of the card.
const CHOOSING = {
  eye: new Vector3(-0.6, 1.5, 4.9),
  look: new Vector3(-2.95, 0.42, 1.65),
}
const REACH = 1.3
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Stage(props: StageProps) {
  const { place, playing, partner, cat, near } = props
  // Next to the furniture, instead of after it.
  preloadPerson(props.look)
  const mood = useMood(cat ?? NO_CAT)
  const says =
    cat && place === 'flat'
      ? thought(mood, cat.petted, findPetLook(cat.look).species)
      : null
  const label = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  return (
    <>
      <Canvas
        shadows
        gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 1.2 }}
        dpr={[1, 2]}
        camera={{
          position: OVERVIEW.eye.toArray(),
          fov: 35,
          near: 0.5,
          far: 60,
        }}
        frameloop={
          place === 'town' ? 'never' : props.paused ? 'demand' : 'always'
        }
      >
        <color attach="background" args={['#2a2c2b']} />
        <Light indoors={place === 'stairs'} />
        <Loop {...props} />
        <Finish />
        {place === 'stairs' && props.landing ? (
          <Stairwell landing={props.landing} petName={cat?.petName ?? ''} />
        ) : (
          <>
            <Flat {...props.flat} />
            <TableLamp />
            {/* A pet still on its way must not empty the room. */}
            <Suspense>
              {cat && <Pet look={cat.look} mood={mood} petted={cat.petted} />}
              {props.choosing && (
                <Pet
                  look={props.choosing}
                  mood="content"
                  petted={false}
                  at={WAITING}
                />
              )}
            </Suspense>
            {props.carrier && <Carrier open={props.carrier === 'open'} />}
          </>
        )}
        {/* A body may still be on its way; the room does not wait for it. */}
        <Suspense>
          {playing && (
            <Person
              look={props.look}
              motion={() => walker}
              carrying={props.carrying}
            />
          )}
        </Suspense>
        <Suspense>{partner && <PartnerBody {...partner} />}</Suspense>
        {near && <Pin element={label} at={() => [near.x, near.y, near.z]} />}
        {says && (
          <Pin
            element={bubble}
            at={() => [catSpot.x, catSpot.y + catSpot.top, catSpot.z]}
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

/** Out of the carrier, in full view, facing whoever is choosing. */
const WAITING = { x: -2.3, z: 2.1, turn: 0.75 }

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
function Loop({
  playing,
  place,
  choosing,
  spots,
  onNear,
  onWalked,
}: StageProps) {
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
      if (choosing) {
        eyeAt = CHOOSING.eye
        lookAt = CHOOSING.look
      }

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
  return (
    <>
      <PlaceLight name="room" intensity={0.75} />
      <directionalLight
        position={[-7, 8.5, 1.5]}
        intensity={indoors ? 1.1 : 3.6}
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

/** Glides towards the last place the partner reported, a few times a second. */
export function PartnerBody({ spot, look, carrying }: Partner) {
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
  return <Person look={look} motion={() => shown.current} carrying={carrying} />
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
