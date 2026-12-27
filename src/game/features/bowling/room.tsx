import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { BackSide, MathUtils, Quaternion, Vector3 } from 'three'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import {
  ALLEY_NAME,
  ALL_PINS,
  BALL_RADIUS_M,
  LANE,
  PIN_SPOTS,
  SWING_S,
  acrossAt,
  countUp,
  rollsMs,
  slopeOf,
} from '../../../../convex/lib/bowling'
import type { Game } from '../../../../convex/lib/bowling'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { serverNow } from '../../clock'
import { Baked } from '../../world/baked'
import { Block, Floor, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { sign } from '../../world/textures'
import { walker } from '../../world/walker'
import { aimAt, powerAt } from './aim'
import { BALL_COLOR, BowlingBall } from './ball'
import { aimingAtLane } from './own'
import { Pin } from './pin'
import {
  BENCH,
  CLERK,
  COUNTER,
  DOOR,
  GUTTER_X,
  LANES_APART_M,
  LANE_X,
  OTHER_LANES,
  PIT_Z,
  RACK,
  ROOM,
  TABLE,
  seesLane,
} from './places'
import { SETTLES_FOR_S, newReplay, pinAt, playTo } from './replay'
import type { Replay } from './replay'
import { cheer, clatter, rumbles, thud } from './sounds'

const WALL = '#7d63a0'
const DARK = '#231c2b'
const WOOD = '#c98f55'
const LANE_WOOD = '#ffedd0'
const STEEL = '#8f979c'
const TALL_M = 3.1
const WIDTH = ROOM.maxX - ROOM.minX
const MIDDLE_X = (ROOM.maxX + ROOM.minX) / 2
const LENGTH = ROOM.maxZ - ROOM.back
const MIDDLE_Z = (ROOM.maxZ + ROOM.back) / 2
const HOOD_Z = -LANE.toHeadPin + 0.45
const HOOD_FROM_M = 0.92

const CLERK_LOOK: Look = {
  ...inOriginalColors('swirl', 'shirt'),
  glasses: 'round',
}

type Props = {
  last: Game['last']
  standing: number
  onSettled: (at: number) => void
}

export default function Room(props: Props) {
  return (
    <group>
      <Baked>
        <Hall />
        {[...OTHER_LANES, LANE_X].map((x) => (
          <Lane key={x} x={x} />
        ))}
        {OTHER_LANES.map((x) => (
          <group key={x}>
            {PIN_SPOTS.map((spot) => (
              <group
                key={`${spot.x},${spot.y}`}
                position={[x + spot.x, 0, -spot.y]}
              >
                <Pin />
              </group>
            ))}
          </group>
        ))}
        <Counter />
        <BallRack />
        <Bench />
      </Baked>
      <Person
        look={CLERK_LOOK}
        carrying={null}
        motion={() => ({
          ...CLERK,
          turn: Math.PI / 2,
          speed: 0,
          crouching: false,
          doing: null,
        })}
      />
      <Play {...props} />
      <Direction />
      <Camera last={props.last} />
      <pointLight position={[1.6, 2.7, 3.2]} color="#ffe6c4" intensity={20} />
      <pointLight position={[-4.2, 2.6, 3.4]} color="#ffdcb0" intensity={17} />
      <pointLight position={[-0.9, 2.5, -5]} color="#c9b8ff" intensity={20} />
      <pointLight
        position={[LANE_X, 1.9, HOOD_Z + 1.3]}
        color="#fff4e0"
        intensity={9}
      />
      <pointLight
        position={[-3, 1.9, HOOD_Z + 1.3]}
        color="#fff4e0"
        intensity={6}
      />
    </group>
  )
}

function Hall() {
  return (
    <group>
      <Floor
        at={[MIDDLE_X, 0, ROOM.maxZ / 2]}
        size={[WIDTH, ROOM.maxZ]}
        scan="parquet"
        color="#f4dcb8"
      />
      <Block
        at={[MIDDLE_X, -0.16, ROOM.back / 2]}
        size={[WIDTH, 0.1, -ROOM.back]}
        color={DARK}
      />
      {[
        [ROOM.minX, OTHER_LANES[0] - LANES_APART_M / 2],
        [LANE_X + LANES_APART_M * 1.5, ROOM.maxX],
      ].map(([from, to]) => (
        <Block
          key={from}
          at={[(from + to) / 2, -0.05, ROOM.back / 2]}
          size={[to - from, 0.12, -ROOM.back]}
          color="#6a5285"
          round={0.004}
        />
      ))}
      <Block
        at={[LANE_X - 0.9, 0.003, 0]}
        size={[9, 0.008, 0.05]}
        color={DARK}
        round={0.002}
      />
      <Block
        at={[ROOM.minX - 0.08, TALL_M / 2, MIDDLE_Z]}
        size={[0.16, TALL_M, LENGTH]}
        color={WALL}
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[ROOM.minX + 0.01, 0.5, ROOM.maxZ / 2]}
        size={[0.03, 1, ROOM.maxZ]}
        color={WOOD}
        scan="oak"
        round={0.004}
      />
      <mesh
        position={[ROOM.maxX, TALL_M / 2, ROOM.back / 2]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <planeGeometry args={[-ROOM.back, TALL_M]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      <mesh
        position={[MIDDLE_X, TALL_M, ROOM.back / 2]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[WIDTH, -ROOM.back]} />
        <meshStandardMaterial color="#2f2540" roughness={0.95} />
      </mesh>
      <Block
        at={[MIDDLE_X, TALL_M / 2, ROOM.back]}
        size={[WIDTH, TALL_M, 0.1]}
        color={DARK}
      />
      <Block
        at={[MIDDLE_X, (HOOD_FROM_M + TALL_M) / 2, HOOD_Z]}
        size={[WIDTH, TALL_M - HOOD_FROM_M, 0.08]}
        color="#e9c65a"
        round={0.004}
      />
      <Block
        at={[MIDDLE_X, HOOD_FROM_M + 0.05, HOOD_Z + 0.05]}
        size={[WIDTH, 0.1, 0.04]}
        color="#b8402f"
        round={0.004}
      />
      <mesh position={[LANE_X, 1.75, HOOD_Z + 0.05]}>
        <planeGeometry args={[3.6, 0.9]} />
        <meshStandardMaterial
          map={sign(ALLEY_NAME, '#3a2350', '#e9c65a')}
          roughness={0.8}
        />
      </mesh>
      <group position={[DOOR.x, 0, DOOR.z]} rotation={[0, Math.PI / 2, 0]}>
        <Block at={[0, 1.08, 0]} size={[1.2, 2.16, 0.1]} color={DARK} />
        {[-0.27, 0.27].map((x) => (
          <Block
            key={x}
            at={[x, 1.08, 0.04]}
            size={[0.48, 1.96, 0.05]}
            color="#a9c3c9"
            rough={0.15}
            metal={0.2}
          />
        ))}
        <mesh position={[0, 2.36, 0.04]}>
          <planeGeometry args={[0.8, 0.2]} />
          <meshStandardMaterial map={sign('Ausgang', '#ffffff', '#1f7a45')} />
        </mesh>
      </group>
    </group>
  )
}

const ARROWS = [-2, -1, 0, 1, 2]

function Lane({ x }: { x: number }) {
  const length = -PIT_Z
  return (
    <group position={[x, 0, 0]}>
      <Block
        at={[0, -0.055, -length / 2]}
        size={[LANE.width, 0.11, length]}
        color={LANE_WOOD}
        scan="oak"
        round={0.004}
      />
      {ARROWS.map((at) => (
        <mesh
          key={at}
          position={[at * 0.17, 0.003, -4.2 + Math.abs(at) * 0.28]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.55, 1.5, 1]}
        >
          <circleGeometry args={[0.07, 3, Math.PI / 2]} />
          <meshStandardMaterial color="#8a3b2a" roughness={0.4} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            position={[side * GUTTER_X, 0, -length / 2]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry
              args={[
                LANE.gutter / 2,
                LANE.gutter / 2,
                length,
                12,
                1,
                true,
                -Math.PI / 2,
                Math.PI,
              ]}
            />
            <meshStandardMaterial
              color="#5b6166"
              roughness={0.45}
              metalness={0.3}
              side={BackSide}
            />
          </mesh>
          <Block
            at={[
              side * (LANE.width / 2 + LANE.gutter + 0.0675),
              0,
              -length / 2,
            ]}
            size={[0.135, 0.09, length]}
            color="#3b2c4d"
            round={0.01}
          />
          <Block
            at={[
              side * (LANE.width / 2 + LANE.gutter + 0.0675),
              HOOD_FROM_M / 2,
              (HOOD_Z + PIT_Z) / 2 - 0.3,
            ]}
            size={[0.135, HOOD_FROM_M, HOOD_Z - PIT_Z + 0.6]}
            color="#d9d3c6"
            round={0.01}
          />
        </group>
      ))}
    </group>
  )
}

const SHOES = ['#b8402f', '#2f5d7c', '#4f7a4a', '#d9a23a']

function Counter() {
  return (
    <group>
      <Block
        at={[COUNTER.x, 0.5, COUNTER.z]}
        size={[COUNTER.width, 1, COUNTER.depth]}
        color="#7b4a86"
      />
      <Block
        at={[COUNTER.x, 1.03, COUNTER.z]}
        size={[COUNTER.width + 0.12, 0.06, COUNTER.depth + 0.12]}
        color={WOOD}
        scan="oak"
      />
      <Block
        at={[COUNTER.x, 1.22, COUNTER.z - 0.75]}
        size={[0.3, 0.3, 0.42]}
        color={DARK}
      />
      {[0.35, 0.8].map((z, pair) =>
        [-0.07, 0.07].map((aside) => (
          <Shoe
            key={`${z}${aside}`}
            at={[COUNTER.x + 0.05, 1.06, COUNTER.z + z + aside]}
            color={SHOES[pair]}
          />
        )),
      )}
      {[0, 1, 2, 3].map((shelf) => (
        <group key={shelf}>
          <Block
            at={[ROOM.minX + 0.2, 0.75 + shelf * 0.36, COUNTER.z]}
            size={[0.38, 0.035, 2.5]}
            color={WOOD}
            scan="oak"
            round={0.006}
          />
          {Array.from({ length: 6 }, (_, pair) =>
            [-0.065, 0.065].map((aside) => (
              <Shoe
                key={`${pair}${aside}`}
                at={[
                  ROOM.minX + 0.22,
                  0.77 + shelf * 0.36,
                  COUNTER.z - 1 + pair * 0.4 + aside,
                ]}
                color={SHOES[(pair + shelf) % SHOES.length]}
              />
            )),
          )}
        </group>
      ))}
    </group>
  )
}

const Shoe = ({
  at: [x, y, z],
  color,
}: {
  at: [number, number, number]
  color: string
}) => (
  <group position={[x, y, z]}>
    <Block at={[0, 0.012, 0]} size={[0.27, 0.024, 0.1]} color="#f2ead8" />
    <Block
      at={[0.02, 0.05, 0]}
      size={[0.21, 0.06, 0.09]}
      color={color}
      round={0.03}
    />
    <Block
      at={[-0.075, 0.085, 0]}
      size={[0.11, 0.11, 0.09]}
      color="#f2ead8"
      round={0.03}
    />
  </group>
)

const BALLS = ['#2f5d7c', '#4f7a4a', '#d9a23a', '#7b4a86', '#2b2b30', '#c86a8a']

const BallRack = () => (
  <group position={[RACK.x, 0, RACK.z]}>
    <Block at={[0, 0.25, 0]} size={[RACK.w, 0.5, RACK.d]} color="#5b4570" />
    <Block
      at={[0, 0.52, 0]}
      size={[RACK.w + 0.06, 0.05, RACK.d + 0.06]}
      color={STEEL}
      metal={0.4}
      rough={0.4}
    />
    {BALLS.map((color, index) => (
      <group
        key={color}
        position={[
          index % 2 ? 0.11 : -0.11,
          0.54 + BALL_RADIUS_M,
          -0.5 + Math.floor(index / 2) * 0.24,
        ]}
      >
        <BowlingBall color={color} />
      </group>
    ))}
  </group>
)

const Bench = () => (
  <group>
    <group position={[BENCH.x, 0, BENCH.z]}>
      <Block
        at={[0, 0.42, 0]}
        size={[BENCH.width, 0.12, BENCH.depth]}
        color="#b8402f"
        round={0.05}
      />
      <Block
        at={[0, 0.72, 0.24]}
        size={[BENCH.width, 0.5, 0.1]}
        color="#b8402f"
        round={0.05}
      />
      {[-0.85, 0.85].map((x) => (
        <Block
          key={x}
          at={[x, 0.18, 0]}
          size={[0.08, 0.36, 0.42]}
          color={DARK}
        />
      ))}
    </group>
    <group position={[TABLE.x, 0, TABLE.z]}>
      <Rod at={[0, 0.02, 0]} radius={0.22} height={0.04} color={DARK} />
      <Rod at={[0, 0.36, 0]} radius={0.035} height={0.7} color={STEEL} />
      <Rod
        at={[0, 0.72, 0]}
        radius={0.34}
        height={0.04}
        color={WOOD}
        rough={0.4}
      />
      <Rod
        at={[0.1, 0.8, 0.06]}
        radius={0.035}
        top={0.045}
        height={0.13}
        color="#d9a23a"
        rough={0.2}
      />
    </group>
  </group>
)

const GRAVITY = 9.8
const UP = new Vector3(0, 1, 0)
const axis = new Vector3()

function drawPin(pin: Group, at: NonNullable<ReturnType<typeof pinAt>>) {
  const overEdge = Math.max(0, at.y + PIT_Z)
  pin.position.set(
    at.x,
    at.up + 0.05 * Math.sin(at.tilt) - overEdge * 1.6,
    -at.y,
  )
  axis.set(Math.cos(at.way), 0, -Math.sin(at.way))
  pin.quaternion.setFromAxisAngle(axis, at.tilt)
}

function Play({ last, standing, onSettled }: Props) {
  const pins = useRef<Array<Group | null>>([])
  const ball = useRef<Group>(null)
  const playing = useRef<
    | (Replay & {
        at: number
        isLive: boolean
        hasLanded: boolean
        hits: number
        told: boolean
      })
    | null
  >(null)

  useFrame(() => {
    const seconds = last ? (serverNow() - last.at) / 1_000 : Infinity
    if (last && playing.current?.at !== last.at) {
      const lasts = rollsMs(last) / 1_000 - SWING_S
      playing.current = {
        ...newReplay(last, lasts),
        at: last.at,
        isLive: seconds < SWING_S + lasts,
        hasLanded: false,
        hits: 0,
        told: false,
      }
    }
    if (!last) playing.current = null
    const now = playing.current
    if (now && last) {
      playTo(now, seconds)
      const isOver = seconds >= SWING_S + now.endsAt
      if (now.isLive) {
        const { ball: rolling, pins: all } = now.roll
        if (seconds > SWING_S && !now.hasLanded) {
          now.hasLanded = true
          thud()
        }
        if (now.hasLanded && rolling.y < -PIT_Z)
          rumbles(rolling.inGutter ? 0.16 : 0.1)
        const hits = all.filter((pin) => pin && pin.hitAt !== null).length
        if (hits > now.hits) clatter(hits - now.hits)
        now.hits = hits
        if (isOver && !now.told && last.stood === ALL_PINS)
          if (hits === countUp(ALL_PINS)) cheer()
      }
      if (isOver && !now.told) {
        now.told = true
        onSettled(last.at)
      }
    }
    PIN_SPOTS.forEach((_, index) => {
      const pin = pins.current[index]
      if (!pin) return
      const at = pinAt(now, seconds, index, standing)
      pin.visible = at !== null
      if (at) drawPin(pin, at)
    })
    if (!ball.current) return
    const rolling = now?.roll.ball
    ball.current.visible =
      rolling !== undefined &&
      seconds > SWING_S &&
      seconds < SWING_S + now!.endsAt + SETTLES_FOR_S &&
      rolling.y < -ROOM.back
    if (!rolling || !ball.current.visible) return
    const past = Math.max(0, rolling.y + PIT_Z) / Math.max(rolling.vy, 1)
    const height = rolling.inGutter ? BALL_RADIUS_M - 0.1 : BALL_RADIUS_M
    ball.current.position.set(
      rolling.x,
      height - (GRAVITY / 2) * past * past,
      -rolling.y,
    )
    ball.current.rotation.x = -rolling.y / BALL_RADIUS_M
  })

  return (
    <group position={[LANE_X, 0, 0]}>
      {PIN_SPOTS.map((spot, index) => (
        <group
          key={`${spot.x},${spot.y}`}
          position={[spot.x, 0, -spot.y]}
          ref={(node) => {
            pins.current[index] = node
          }}
        >
          <Pin />
        </group>
      ))}
      <group ref={ball} visible={false}>
        <BowlingBall color={BALL_COLOR} />
      </group>
    </group>
  )
}

const CHEVRONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
const CHEVRON_EVERY_M = 1.05

function Direction() {
  const all = useRef<Group>(null)
  const chevrons = useRef<Array<Mesh | null>>([])
  useFrame(() => {
    if (!all.current) return
    const aiming = aimingAtLane()
    all.current.visible = aiming !== null
    if (!aiming) return
    const now = performance.now()
    all.current.position.x = LANE_X + acrossAt(aiming.place)
    all.current.rotation.y = -Math.atan(slopeOf(aimAt(aiming, now)))
    const lit = powerAt(aiming, now) * CHEVRONS.length
    chevrons.current.forEach((mesh, index) => {
      const material = mesh?.material as MeshStandardMaterial | undefined
      if (!material) return
      const isLit = aiming.aim !== null && index < lit
      material.color.set(isLit ? '#b8402f' : '#ffffff')
      material.opacity = aiming.aim === null || isLit ? 0.95 : 0.35
    })
  })
  return (
    <group ref={all} visible={false}>
      {CHEVRONS.map((index) => (
        <mesh
          key={index}
          ref={(node) => {
            chevrons.current[index] = node
          }}
          position={[0, 0.012, -0.7 - index * CHEVRON_EVERY_M]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.8, 1.7, 1]}
        >
          <circleGeometry args={[0.16, 3, Math.PI / 2]} />
          <meshBasicMaterial transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

const BEHIND_M = 3.3
const LOOKS_AHEAD_M = 6
const LINGERS_S = 1.4
const COMES_BACK_S = 1

function Camera({ last }: Pick<Props, 'last'>) {
  const camera = useThree((state) => state.camera)
  const own = useRef({
    eye: new Vector3(),
    look: new Vector3(),
    quaternion: new Quaternion(),
    share: 0,
  })
  const endsAt = useRef({ at: 0, until: 0 })

  useFrame((_, delta) => {
    const { eye, look, quaternion } = own.current
    const now = serverNow()
    if (last && endsAt.current.at !== last.at)
      endsAt.current = {
        at: last.at,
        until: last.at + rollsMs(last) + LINGERS_S * 1_000,
      }
    const isRolling =
      last !== undefined &&
      now < endsAt.current.until + COMES_BACK_S * 1_000 &&
      seesLane(walker)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const aiming = aimingAtLane()
    const share = still ? 1 : 1 - Math.exp(-4.5 * Math.min(delta, 0.1))
    if (!aiming && !isRolling) {
      own.current.share *= 1 - share
      if (own.current.share < 0.005) own.current.share = 0
      else camera.quaternion.slerp(quaternion, own.current.share)
      return
    }
    if (!own.current.share) {
      eye.copy(camera.position)
      camera.getWorldDirection(look).multiplyScalar(LOOKS_AHEAD_M).add(eye)
    }
    own.current.share = 1
    const seconds = last ? (now - last.at) / 1_000 - SWING_S : 0
    const isFollowing = isRolling && now < endsAt.current.until
    const along = isFollowing ? Math.max(0, seconds) * 5.2 : 0
    const from = Math.max(HOOD_Z + 3.4, BEHIND_M - along)
    const near = MathUtils.clamp(from / BEHIND_M, 0, 1)
    eye.lerp(goal.set(LANE_X + 0.95 * near, 1.5 + 1.25 * near, from), share)
    look.lerp(goal.set(LANE_X + 0.2 * near, 0, from - 6.5 - 0.9 * near), share)
    camera.position.copy(eye)
    camera.up.copy(UP)
    camera.lookAt(look)
    quaternion.copy(camera.quaternion)
  })
  return null
}
const goal = new Vector3()
