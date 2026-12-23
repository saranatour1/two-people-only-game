import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { DoubleSide, Shape } from 'three'
import type { Group, Mesh } from 'three'
import { asScanned } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { ClosedBox } from '../../world/items'
import { Block, Rod, Surface } from '../../world/parts'
import { Person } from '../../world/person'
import { Model } from '../../world/real'
import { sign } from '../../world/textures'
import { Bike } from './bike'
import { PARCEL_SPOT, PUDDLE_SPOTS, RACK, SINK } from './places'
import type { Stand } from './places'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const YELLOW = '#f2b33d'

/** The same ring and arrow that show new players where to go. */
function Marker({ height = 2.05 }: { height?: number }) {
  const arrow = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (arrow.current && !calm())
      arrow.current.position.y = height + Math.sin(clock.elapsedTime * 3) * 0.1
  })
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.36, 0.46, 40]} />
        <meshBasicMaterial color={YELLOW} toneMapped={false} />
      </mesh>
      <group ref={arrow} position={[0, height, 0]}>
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.15, 0.28, 20]} />
          <meshBasicMaterial color={YELLOW} toneMapped={false} />
        </mesh>
      </group>
    </>
  )
}

function At({ at, children }: { at: Stand; children: React.ReactNode }) {
  return (
    <group position={[at.x, 0, at.z]} rotation={[0, at.turn, 0]}>
      {children}
    </group>
  )
}

/** A board on a post, with something written on it. */
function Board({
  text,
  height,
  ink,
  paper,
  width = 0.72,
}: {
  text: string
  height: number
  ink?: string
  paper?: string
  width?: number
}) {
  return (
    <>
      <Rod
        at={[0, height / 2, -0.03]}
        radius={0.02}
        height={height}
        color="#6b5138"
      />
      <Block
        at={[0, height, 0]}
        size={[width + 0.04, width / 4 + 0.04, 0.02]}
        color="#f3efe4"
        round={0.004}
      />
      <mesh position={[0, height, 0.012]}>
        <planeGeometry args={[width, width / 4]} />
        <meshStandardMaterial map={sign(text, ink, paper)} />
      </mesh>
    </>
  )
}

function Wallet() {
  return (
    <group rotation={[0, 0.5, 0]}>
      <Block
        at={[0, 0.03, 0]}
        size={[0.24, 0.04, 0.17]}
        color="#5c3521"
        rough={0.55}
        round={0.015}
      />
      {[0, 1].map((note) => (
        <Block
          key={note}
          at={[0.05 - note * 0.02, 0.035 + note * 0.008, 0.07 + note * 0.02]}
          size={[0.17, 0.003, 0.09]}
          color={note ? '#c98b5c' : '#7f9fb8'}
          turn={0.12 * (note ? 1 : -1)}
          round={0.001}
        />
      ))}
    </group>
  )
}

/** A letter box with a name on it, by the door of whoever waits there. */
function LetterBox({ name }: { name: string }) {
  return (
    <>
      <Rod at={[0, 0.5, -0.1]} radius={0.025} height={1} color="#3a3f40" />
      <Block
        at={[0, 1.1, -0.1]}
        size={[0.4, 0.34, 0.2]}
        color="#e0b81e"
        rough={0.4}
        metal={0.2}
      />
      <Block at={[0, 1.2, 0.001]} size={[0.28, 0.02, 0.01]} color="#2b2b28" />
      <mesh position={[0, 1.08, 0.003]}>
        <planeGeometry args={[0.36, 0.09]} />
        <meshStandardMaterial map={sign(name)} />
      </mesh>
    </>
  )
}

/** Half a lock on the ground, and the other half next to it. */
function CutLock() {
  return (
    <>
      {[0, 1].map((half) => (
        <mesh
          key={half}
          position={[half * 0.2 - 0.1, 0.02, 0.3 + half * 0.08]}
          rotation={[-Math.PI / 2, 0, half * 2.6]}
          castShadow
        >
          <torusGeometry args={[0.12, 0.014, 8, 20, 2.6]} />
          <Surface color="#a5302d" rough={0.5} />
        </mesh>
      ))}
    </>
  )
}

const Hoop = () => (
  <mesh position={[0.17, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
    <torusGeometry args={[0.42, 0.022, 10, 28, Math.PI]} />
    <Surface color="#9ba1a3" metal={0.85} rough={0.35} />
  </mesh>
)

const Flyer = () => (
  <>
    <Board text="Bike for sale" height={1.4} paper="#f4e27a" />
    <mesh position={[0, 1.24, 0.013]}>
      <planeGeometry args={[0.6, 0.12]} />
      <meshStandardMaterial map={sign('Hardly mine')} />
    </mesh>
  </>
)

const FallenBell = () => (
  <group position={[0, 0.05, 0]} rotation={[0.5, 0, 0.3]}>
    <mesh castShadow>
      <sphereGeometry args={[0.09, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial
        color="#d9dcdd"
        metalness={0.95}
        roughness={0.2}
        side={DoubleSide}
      />
    </mesh>
  </group>
)

export type TownTrouble = {
  wallet: { x: number; z: number } | null
  /** Whose door somebody has to go to. */
  door: { at: Stand; name: string } | null
  bike: 'home' | 'gone' | 'carried'
  /** Where it stands when it is neither at home nor in somebody's hands. */
  bikeAt: Stand | null
  forSale: boolean
  clue: { id: string; at: Stand } | null
  /** Nobody has looked at the lock yet, or the bike can be locked now. */
  rackCalls: boolean
}

export function InTown({
  wallet,
  door,
  bike,
  bikeAt,
  forSale,
  clue,
  rackCalls,
}: TownTrouble) {
  return (
    <>
      {wallet && (
        <At at={{ ...wallet, turn: 0 }}>
          <Wallet />
          <Marker height={1.1} />
        </At>
      )}
      {door && (
        <At at={door.at}>
          <LetterBox name={door.name} />
          <Marker />
        </At>
      )}
      <At at={RACK}>
        <Hoop />
        {bike === 'home' ? <Bike /> : <CutLock />}
        {rackCalls && <Marker height={1.5} />}
      </At>
      {bikeAt && (
        <At at={bikeAt}>
          <group
            position={[0, 0, forSale ? 0.1 : 0]}
            rotation={[0, forSale ? Math.PI / 2 : 0, forSale ? 0 : 0.06]}
          >
            <Bike />
          </group>
          {forSale && (
            <group position={[0, 0, 0.62]}>
              <Board text={`For sale, €25`} height={0.55} paper="#f4e27a" />
            </group>
          )}
          <Marker />
        </At>
      )}
      {clue && (
        <At at={clue.at}>
          {clue.id === 'bell' ? (
            <FallenBell />
          ) : clue.id === 'flyer' ? (
            <Flyer />
          ) : (
            <Model name="basket" />
          )}
          <Marker />
        </At>
      )}
    </>
  )
}

export function StrangeParcel({ name }: { name: string }) {
  return (
    <group position={[PARCEL_SPOT.x, 0, PARCEL_SPOT.z]} rotation={[0, 0.7, 0]}>
      <LabelledBox name={name} />
    </group>
  )
}

/** A parcel with somebody else's name on it. */
export function LabelledBox({ name }: { name?: string }) {
  return (
    <>
      <ClosedBox size={0.44} />
      <mesh position={[0, 0.17, 0.332]}>
        <planeGeometry args={[0.3, 0.075]} />
        <meshStandardMaterial map={sign(name ?? 'Not yours')} />
      </mesh>
    </>
  )
}

const DROPS = Array.from({ length: 44 }, (_, index) => index / 44)

/** Water that comes out from between the cupboard doors. */
function Spray() {
  const drops = useRef<Array<Mesh | null>>([])
  useFrame(({ clock }) => {
    const still = calm()
    DROPS.forEach((share, index) => {
      const age = still ? share : (clock.elapsedTime * 1.4 + share) % 1
      const side = Math.sin(index * 7.3) * 0.75
      drops.current[index]?.position.set(
        side * age,
        0.42 + Math.sin(index * 3.1) * 0.05 + age * 0.75 - age * age * 1.17,
        age * (0.55 + Math.cos(index * 5.7) * 0.25),
      )
    })
  })
  return (
    <group position={[SINK.x, 0, SINK.z]}>
      {DROPS.map((share, index) => (
        <mesh
          key={share}
          ref={(mesh) => {
            drops.current[index] = mesh
          }}
        >
          <sphereGeometry args={[0.03, 8, 6]} />
          <meshStandardMaterial color="#bfe0ee" roughness={0.05} />
        </mesh>
      ))}
    </group>
  )
}

/** The edge of a puddle: a circle that could not make up its mind. */
const pool = (seed: number) => {
  const shape = new Shape()
  for (let step = 0; step <= 48; step++) {
    const angle = (step / 48) * Math.PI * 2
    const reach =
      1 +
      0.16 * Math.sin(angle * 2 + seed) +
      0.11 * Math.sin(angle * 3 + seed * 2.3) +
      0.06 * Math.sin(angle * 5 + seed * 4.1)
    const point = [Math.cos(angle) * reach, Math.sin(angle) * reach] as const
    if (step) shape.lineTo(...point)
    else shape.moveTo(...point)
  }
  return shape
}
const POOLS = PUDDLE_SPOTS.map((_, index) => pool(index * 1.7 + 0.4))

function Puddle({ index }: { index: number }) {
  const { x, z, size } = PUDDLE_SPOTS[index]
  return (
    <group position={[x, 0.012, z]} rotation={[-Math.PI / 2, 0, index]}>
      {/* A dark, wet edge, and the water in it. */}
      {[1.08, 1].map((share, layer) => (
        <mesh
          key={share}
          position={[0, 0, layer * 0.002]}
          scale={[size * share, size * share * 0.8, 1]}
          receiveShadow
        >
          <shapeGeometry args={[POOLS[index]]} />
          <meshStandardMaterial
            color={layer ? '#7d9aa5' : '#3b2c1e'}
            roughness={layer ? 0.02 : 0.4}
            metalness={layer ? 0.35 : 0}
            transparent
            opacity={layer ? 0.5 : 0.35}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

export function Leak({
  open,
  puddles,
}: {
  open: boolean
  puddles: ReadonlyArray<number>
}) {
  return (
    <>
      {open && <Spray />}
      {puddles.map((puddle) => (
        <Puddle key={puddle} index={puddle} />
      ))}
    </>
  )
}

const BRAMMER: Look = {
  ...asScanned('receding'),
  gender: 'man',
  top: 'olive',
  glasses: 'square',
}

/** Herr Brammer, on your landing, with things to say. */
export function Caretaker({ x, z }: { x: number; z: number }) {
  const motion = useRef({
    x,
    z,
    turn: -Math.PI / 2 - 0.5,
    speed: 0,
    crouching: false,
    doing: { id: 'argue' as const, count: 1 },
  })
  return <Person look={BRAMMER} motion={() => motion.current} carrying={null} />
}
