import { useFrame } from '@react-three/fiber'
import { Suspense, useRef, useState } from 'react'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { POST_OFFICE } from '../../../../convex/lib/post'
import { Baked } from '../../world/baked'
import { ClosedBox } from '../../world/items'
import { Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Shutter } from '../../world/shutter'
import { sign } from '../../world/textures'
import { walker } from '../../world/walker'
import { FRONT, LETTERBOX } from './places'

const YELLOW = '#f2bd1d'
const INK = '#2b2a2c'
const { width: W, depth: D } = FRONT
const TALL = 3.14
const COUNTER = 1.04
/** What the clerk stands on, or only the top of them would show. */
const CLERK_STEP_HEIGHT_M = 0.62

/** Every body costs time to draw, so nobody stands there until you come close. */
const CLERK_APPEARS_WITHIN_M = 45
const VANISH = 55
const GREETS = 7

const CLERK: Look = {
  ...inOriginalColors('bow', 'apron'),
  top: 'mustard',
  bottom: 'navy',
  glasses: 'round',
}

const away = () =>
  Math.hypot(walker.x - POST_OFFICE.x, walker.z - POST_OFFICE.z)

/** The post office. Your parcel is on the counter while it `isWaiting`. */
export default function Office({
  isWaiting,
  isOpen,
}: {
  isWaiting: boolean
  isOpen: boolean
}) {
  const [near, setNear] = useState(false)
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.4
    setNear((was) => away() < (was ? VANISH : CLERK_APPEARS_WITHIN_M))
  })
  return (
    <group
      position={[POST_OFFICE.x, 0, POST_OFFICE.z]}
      rotation={[0, POST_OFFICE.turn, 0]}
    >
      <Baked>
        <Shell />
        <Letterbox />
      </Baked>
      {!isOpen && (
        <Shutter width={W - 0.24} from={COUNTER + 0.045} to={2.6} z={0.27} />
      )}
      {near && isOpen && (
        <Suspense>
          <Shelves />
          {isWaiting && (
            <group position={[1.15, COUNTER + 0.045, 0]} rotation={[0, 0.3, 0]}>
              <ClosedBox size={0.46} />
            </group>
          )}
          <Clerk />
        </Suspense>
      )}
    </group>
  )
}

function Shell() {
  return (
    <>
      <Block at={[0, 0.06, -D / 2]} size={[W, 0.12, D]} color="#77787a" />
      <Block
        at={[0, TALL / 2, -D + 0.04]}
        size={[W, TALL, 0.08]}
        color="#efe8d8"
        rough={0.6}
      />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (W / 2 - 0.06), TALL / 2, -D / 2 + 0.02]}
          size={[0.12, TALL, D + 0.04]}
          color={YELLOW}
          rough={0.5}
        />
      ))}
      <Block
        at={[0, TALL + 0.04, -D / 2 + 0.04]}
        size={[W + 0.16, 0.1, D + 0.2]}
        color={INK}
        rough={0.6}
      />
      <Block
        at={[0, COUNTER / 2, -0.06]}
        size={[W - 0.24, COUNTER, 0.36]}
        color={YELLOW}
        rough={0.4}
      />
      <Block
        at={[0, 0.14, 0.13]}
        size={[W - 0.24, 0.16, 0.02]}
        color={INK}
        rough={0.6}
      />
      <Block
        at={[0, COUNTER + 0.02, 0]}
        size={[W - 0.24, 0.05, 0.6]}
        color="#b08a5e"
        rough={0.5}
      />
      <mesh position={[0, 0.66, 0.125]}>
        <planeGeometry args={[1.5, 0.375]} />
        <meshStandardMaterial
          map={sign('Paketausgabe', INK, YELLOW)}
          roughness={0.6}
        />
      </mesh>
      <Block
        at={[0, 2.84, 0.06]}
        size={[W, 0.6, 0.12]}
        color={YELLOW}
        rough={0.5}
      />
      <mesh position={[0, 2.84, 0.125]}>
        <planeGeometry args={[2.2, 0.55]} />
        <meshStandardMaterial map={sign('Post', INK, YELLOW)} roughness={0.5} />
      </mesh>
      <Block
        at={[0, 2.5, -0.8]}
        size={[W - 0.7, 0.04, 0.1]}
        color="#fff1d2"
        glow={1.6}
      />
      <Scales />
      <Bell />
    </>
  )
}

/** For parcels, and for elbows. */
const Scales = () => (
  <group position={[-1.35, COUNTER + 0.045, 0]}>
    <Block at={[0, 0.05, 0]} size={[0.44, 0.1, 0.38]} color="#4c5154" />
    <Block
      at={[0, 0.115, 0]}
      size={[0.48, 0.02, 0.42]}
      color="#c6cbcd"
      metal={0.85}
      rough={0.3}
    />
  </group>
)

/** It has never made anybody come faster. */
const Bell = () => (
  <group position={[-0.72, COUNTER + 0.045, 0.12]}>
    <Rod at={[0, 0.012, 0]} radius={0.065} height={0.024} color={INK} />
    <Rod
      at={[0, 0.045, 0]}
      radius={0.058}
      top={0.02}
      height={0.045}
      color="#d8b45a"
      metal={0.9}
      rough={0.25}
    />
    <Rod at={[0, 0.078, 0]} radius={0.01} height={0.02} color={INK} />
  </group>
)

function Letterbox() {
  return (
    <group position={[LETTERBOX.x, 0, LETTERBOX.z]}>
      <Rod at={[0, 0.35, 0]} radius={0.05} height={0.7} color={INK} />
      <Block
        at={[0, 1.05, 0]}
        size={[0.46, 0.72, 0.36]}
        color={YELLOW}
        rough={0.4}
        round={0.05}
      />
      <Block at={[0, 1.25, 0.18]} size={[0.32, 0.035, 0.02]} color={INK} />
      <mesh position={[0, 1.02, 0.182]}>
        <planeGeometry args={[0.32, 0.08]} />
        <meshStandardMaterial map={sign('Briefe', INK, '#fff6e2')} />
      </mesh>
    </group>
  )
}

/** Other people who were not at home either. */
const PARCELS = [
  [-1.7, 0, 0.4],
  [-1.2, 0, 0.32],
  [-0.75, 0, 0.36],
  [0.95, 0, 0.42],
  [1.55, 0, 0.36],
  [-1.6, 1, 0.34],
  [-1.05, 1, 0.42],
  [0.8, 1, 0.32],
  [1.3, 1, 0.38],
  [1.75, 1, 0.3],
] as const

const Shelves = () => (
  <Baked>
    {[0, 1].map((row) => (
      <Block
        key={row}
        at={[0, 1.28 + row * 0.62, -D + 0.28]}
        size={[W - 0.26, 0.04, 0.42]}
        color="#8b6b4a"
        rough={0.7}
      />
    ))}
    {PARCELS.map(([x, row, size], index) => (
      <group
        key={index}
        position={[x, 1.3 + row * 0.62, -D + 0.3]}
        rotation={[0, ((index * 5) % 7) * 0.06 - 0.18, 0]}
      >
        <ClosedBox size={size} />
      </group>
    ))}
  </Baked>
)

const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** Waves when you walk up, and follows you with her eyes. */
function Clerk() {
  const greeted = useRef(0)
  const here = useRef(false)
  return (
    <group position={[0, CLERK_STEP_HEIGHT_M, 0]}>
      <Person
        look={CLERK}
        carrying={null}
        motion={() => {
          const metres = away()
          if (metres < GREETS && !here.current) greeted.current++
          here.current = metres < (here.current ? GREETS + 3 : GREETS)
          const toYou = wrapped(
            Math.atan2(walker.x - POST_OFFICE.x, walker.z - POST_OFFICE.z) -
              POST_OFFICE.turn,
          )
          return {
            x: 0.1,
            z: -0.8,
            turn: here.current ? Math.max(-0.9, Math.min(0.9, toYou)) : 0,
            speed: 0,
            crouching: false,
            doing:
              here.current && greeted.current
                ? { id: 'wave', count: greeted.current }
                : null,
          }
        }}
      />
    </group>
  )
}
