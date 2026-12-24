import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useMemo, useRef, useState } from 'react'
import { AgXToneMapping, MathUtils, PlaneGeometry } from 'three'
import type { Group } from 'three'
import type { ReactNode } from 'react'
import type { Grudge } from '../../../../convex/lib/anger'
import type { Look } from '../../../../convex/lib/look'
import { Cloth } from '../../world/cloth'
import { OpenBox } from '../../world/items'
import { Block, Floor, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { PetBody } from '../../world/pet-body'
import { PlaceLight } from '../../world/real'
import { bodyAt, lineAt } from './play'
import type { Play, Role } from './play'
import {
  RAISE_AT,
  FOOD_SERVED_AT_S,
  DOOR_SLAMS_AT_S,
  THROW_AT,
  UNPACK_AT,
  playAbout,
} from './plays'
import { DoorLeaf, Pillow } from './props'
import { bang, swish, whump } from './sound'
import { Sheet } from '../../ui/sheet'
import { Button } from '~/components/ui/button'

type Actor = { name: string; look: Look }

/** What they did, put on stage by whoever is not over it. */
export default function Theatre({
  grudge,
  you,
  them,
  pet,
  onSorry,
  onClose,
}: {
  grudge: Grudge
  /** Whoever tells the story, and whoever it is about. */
  you: Actor
  them: Actor
  pet: { name: string; look: string; species: string }
  /** For a guilty conscience, once it is over. */
  onSorry?: () => void
  onClose: () => void
}) {
  const play = useMemo(
    () =>
      playAbout(grudge, {
        you: you.name,
        them: them.name,
        pet: pet.name,
        species: pet.species,
      }),
    [grudge, you.name, them.name, pet.name, pet.species],
  )
  const [line, setLine] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  /** Counts the performances. */
  const [night, setNight] = useState(0)
  return (
    <Sheet
      title={`What ${them.name} did`}
      className="w-[min(56rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="relative aspect-video max-h-[calc(100dvh-13rem)] w-full overflow-hidden rounded-xl bg-[#1a0d0e]">
        <Canvas
          shadows
          // The sheet is still growing when this opens, so its size on screen is too small.
          resize={{ offsetSize: true }}
          role="img"
          aria-label={`A play about what ${them.name} did`}
          dpr={[1, 1.5]}
          gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 1.35 }}
          camera={{ position: [0, 1.7, 7.6], fov: 22, near: 0.5, far: 30 }}
          onCreated={({ camera }) => camera.lookAt(0, 0.98, 0)}
        >
          <color attach="background" args={['#1a0d0e']} />
          <Suspense>
            <Stage
              key={night}
              play={play}
              looks={{ you: you.look, them: them.look }}
              pet={pet.look}
              onLine={setLine}
              onOver={() => setOver(true)}
            />
          </Suspense>
        </Canvas>
      </div>
      <div className="mt-4 flex min-h-11 items-center gap-4">
        <p role="status" className="mr-auto text-lg font-medium text-balance">
          {line}
        </p>
        {over && (
          <Button
            variant="outline"
            className="h-11 px-4 text-base"
            onClick={() => {
              setOver(false)
              setLine(null)
              setNight((nights) => nights + 1)
            }}
          >
            Again
          </Button>
        )}
        {over && onSorry && (
          <Button className="h-11 px-4 text-base" onClick={onSorry}>
            Say sorry
          </Button>
        )}
      </div>
    </Sheet>
  )
}

const CURTAIN = '#8f1d26'
const OPENS = 1.4
const DOOR_X = 2.05

/** The clock of the play. It starts when everybody is dressed. */
function Stage({
  play,
  looks,
  pet,
  onLine,
  onOver,
}: {
  play: Play
  looks: Record<'you' | 'them', Look>
  pet: string
  onLine: (line: string | null) => void
  onOver: () => void
}) {
  const time = useRef(-OPENS)
  const line = useRef<string | null>(null)
  const over = useRef(false)
  const curtains = useRef<Array<Group | null>>([])
  // Everybody holds something at some point, so ask on each frame.
  const [held, setHeld] = useState<Partial<Record<Role, string | null>>>({
    them: play.starts.them?.holds ?? null,
  })
  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.1)
    const now = time.current
    const next = lineAt(play, now)
    if (next !== line.current) {
      line.current = next
      onLine(next)
    }
    const holds = bodyAt(play, 'them', now)?.holds ?? null
    if (holds !== held.them) setHeld({ them: holds })
    if (!over.current && now > play.seconds) {
      over.current = true
      onOver()
    }
    const open =
      MathUtils.smoothstep(now, -OPENS, 0) *
      (1 - MathUtils.smoothstep(now, play.seconds - 1, play.seconds + 0.4))
    curtains.current.forEach((half, index) => {
      if (!half) return
      half.position.x = (index ? 1 : -1) * MathUtils.lerp(1.45, 2.5, open)
      half.scale.x = MathUtils.lerp(1, 0.35, open)
    })
  })
  const motion = (who: 'you' | 'them') => () => {
    const body = bodyAt(play, who, Math.max(0, time.current))!
    const lying = body.doing?.id === 'lie'
    return {
      ...body,
      crouching: false,
      seat: lying ? { y: 0.5, pose: 'lie' as const } : null,
    }
  }
  const inBox = play.set.includes('box')
  return (
    <>
      <PlaceLight name="room" intensity={0.75} />
      <spotLight
        position={[-1.5, 4, 6.5]}
        angle={0.5}
        penumbra={0.7}
        intensity={130}
        color="#ffe2b8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.03}
      />
      <spotLight
        position={[3, 4, 6]}
        angle={0.5}
        penumbra={0.8}
        intensity={80}
        color="#cfe0ff"
      />
      <Floor at={[0, 0, 0]} size={[9, 5]} scan="parquet" color="#d9b48c" />
      <Folds at={[0, 1.9, -1.6]} width={9} height={3.9} color="#6d1820" />
      {[0, 1].map((index) => (
        <group
          key={index}
          ref={(half) => {
            curtains.current[index] = half
          }}
          position={[index ? 1.45 : -1.45, 0, 1.7]}
        >
          <Folds
            at={[0, 1.9, 0]}
            width={3.1}
            height={3.9}
            color={CURTAIN}
            seed={index * 3}
          />
        </group>
      ))}
      {[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((x) => (
        <Rod
          key={x}
          at={[x, 0.05, 2.1]}
          radius={0.07}
          top={0.05}
          height={0.08}
          color="#ffd58a"
          glow={0.9}
        />
      ))}

      {play.set.includes('bowl') && (
        <group position={[1.1, 0, 0.5]}>
          <Rod
            at={[0, 0.05, 0]}
            radius={0.17}
            top={0.14}
            height={0.09}
            color="#f4f2ea"
            rough={0.3}
          />
          <Later appears={() => time.current > FOOD_SERVED_AT_S}>
            <Rod
              at={[0, 0.1, 0]}
              radius={0.13}
              top={0.09}
              height={0.05}
              color="#7a4426"
            />
          </Later>
        </group>
      )}
      {play.set.includes('bed') && <Bed />}
      {play.set.includes('door') && (
        <Doorway open={() => time.current < DOOR_SLAMS_AT_S} />
      )}
      {play.set.includes('pillow') && <Thrown time={() => time.current} />}

      <Person look={looks.you} motion={motion('you')} carrying={null} />
      <Person
        look={looks.them}
        motion={motion('them')}
        carrying={held.them ?? null}
      />
      {inBox && (
        <Later appears={() => time.current > UNPACK_AT}>
          <group position={[1.2, 0, 0.2]} scale={1.35}>
            <OpenBox />
          </group>
        </Later>
      )}
      {play.starts.pet && (
        <PetBody
          look={pet}
          motion={() => {
            const { x, z, turn, speed } = bodyAt(
              play,
              'pet',
              Math.max(0, time.current),
            )!
            const arrived = speed === 0 && time.current > 5
            return {
              x,
              z,
              turn,
              speed,
              does: ['Sit'],
              y: inBox && arrived ? 0.06 : 0,
              feels: inBox && arrived ? 'glad' : 'cross',
              refuses: !inBox && time.current > 5,
            }
          }}
        />
      )}
    </>
  )
}

/** Heavy cloth that hangs in folds. */
function Folds({
  at,
  width,
  height,
  color,
  seed = 0,
}: {
  at: [number, number, number]
  width: number
  height: number
  color: string
  seed?: number
}) {
  const geometry = useMemo(() => {
    const cloth = new PlaneGeometry(width, height, Math.round(width * 40), 6)
    const { position } = cloth.attributes
    for (let index = 0; index < position.count; index++) {
      const x = position.getX(index)
      const deep =
        Math.sin(x * 17 + seed) * 0.07 + Math.sin(x * 7.3 + seed) * 0.05
      position.setZ(index, deep)
    }
    cloth.computeVertexNormals()
    return cloth
  }, [width, height, seed])
  return (
    <mesh geometry={geometry} position={at} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  )
}

function Bed() {
  return (
    <group position={[1.2, 0, -0.2]}>
      <Block
        at={[0, 0.2, 0]}
        size={[2.1, 0.22, 0.95]}
        color="#e8cfae"
        scan="oak"
      />
      <Cloth
        at={[0, 0.4, 0]}
        size={[2, 0.22, 0.9]}
        color="#f4f0e6"
        creases={0.004}
      />
      <Cloth
        at={[0.72, 0.55, 0]}
        size={[0.45, 0.16, 0.66]}
        color="#f8f5ec"
        seed={2}
      />
    </group>
  )
}

/** Not on stage before its cue. */
function Later({
  appears,
  children,
}: {
  appears: () => boolean
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  useFrame(() => {
    if (group.current) group.current.visible = appears()
  })
  return <group ref={group}>{children}</group>
}

/** A door without a wall, which is all a stage needs. */
function Doorway({ open }: { open: () => boolean }) {
  const door = useRef<Group>(null)
  const frame = useRef<Group>(null)
  const shutFor = useRef(0)
  useFrame((_, delta) => {
    if (!door.current || !frame.current) return
    if (open()) {
      shutFor.current = 0
      door.current.rotation.y = 1.5
      return
    }
    if (shutFor.current === 0) bang()
    shutFor.current += Math.min(delta, 0.1)
    door.current.rotation.y = Math.max(0, 1.5 - shutFor.current * 14)
    // The scenery is only cardboard.
    frame.current.rotation.x =
      Math.sin(shutFor.current * 22) * 0.05 * Math.exp(-shutFor.current * 2.2)
  })
  return (
    <group ref={frame} position={[DOOR_X, 0, -0.95]}>
      {[-0.52, 0.52].map((x) => (
        <Block
          key={x}
          at={[x, 1.06, 0]}
          size={[0.09, 2.12, 0.12]}
          color="#efece4"
        />
      ))}
      <Block at={[0, 2.13, 0]} size={[1.13, 0.09, 0.12]} color="#efece4" />
      <group position={[0.46, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <group ref={door} scale={[1, 1, -1]}>
          <DoorLeaf />
        </group>
      </group>
    </group>
  )
}

const FLY = 0.6

/** Hangs from their hand, goes up with it, and lands well short of the point. */
function Thrown({ time }: { time: () => number }) {
  const pillow = useRef<Group>(null)
  const last = useRef(0)
  useFrame(() => {
    if (!pillow.current) return
    const share = MathUtils.clamp((time() - THROW_AT) / FLY, 0, 1)
    if (last.current === 0 && share > 0) swish()
    if (last.current < 1 && share === 1) whump()
    last.current = share
    const raised = MathUtils.smoothstep(time(), RAISE_AT, RAISE_AT + 0.25)
    if (share === 0) {
      pillow.current.position.set(
        MathUtils.lerp(-1.66, -1.72, raised),
        MathUtils.lerp(0.55, 1.6, raised),
        MathUtils.lerp(0.34, 0.45, raised),
      )
      pillow.current.rotation.set(Math.PI / 2, 0.2, 0)
      return
    }
    pillow.current.position.set(
      MathUtils.lerp(-1.72, 0.7, share),
      MathUtils.lerp(1.6, 0, share ** 2) + Math.sin(share * Math.PI) * 0.5,
      MathUtils.lerp(0.45, 0.6, share),
    )
    pillow.current.rotation.set((1 - share) * 6, 0.5, (1 - share) * 4)
  })
  return (
    <group ref={pillow}>
      <Pillow />
    </group>
  )
}
