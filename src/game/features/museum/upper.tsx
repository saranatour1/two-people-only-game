import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import type { Group } from 'three'
import { MathUtils } from 'three'
import { runShare } from '../../../../convex/lib/museum'
import type { Home } from '../../../../convex/lib/museum'
import { serverNow } from '../../clock'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { walker } from '../../world/walker'
import { Stock } from '../store/stock'
import type { Ware } from '../store/stock'
import {
  CAROUSEL,
  DOLL,
  FLIGHT_A,
  ROBOTS,
  STOREY_HEIGHT_M,
  TRAINS,
} from './places'
import {
  BRASS,
  Boards,
  CASE_TOP,
  CREAM,
  Case,
  DARK,
  EAST,
  GREEN,
  Panes,
  RED,
  Railing,
  Sign,
  StairsA,
  StairsB,
  Wall,
} from './shell'

const HOLE = FLIGHT_A.z + FLIGHT_A.width / 2

/** The first floor: everything that runs, spins or stares. */
export function Upper({
  active,
  toys,
  children,
}: {
  active: boolean
  toys: Home['toys']
  /** The board game on the floor. */
  children: ReactNode
}) {
  return (
    <group visible={active}>
      <Baked>
        <Boards
          pieces={[
            [-6.5, FLIGHT_A.to, -4.7, HOLE],
            [FLIGHT_A.from, 6.5, -4.7, HOLE],
            [-6.5, 6.5, HOLE, 4.7],
          ]}
        />
        <Wall at={[0, -4.7]} length={13} posts={[-6.4, -2.35, 2.1, 6.4]} />
        <Wall at={[-6.5, 0]} length={9.4} turn={EAST} posts={[-4.6, 2, 4.6]} />
        {/* The wall goes on down the stairs, and gets darker there. */}
        <Block
          at={[(FLIGHT_A.from + FLIGHT_A.to) / 2, -STOREY_HEIGHT_M / 2, -4.75]}
          size={[FLIGHT_A.from - FLIGHT_A.to, STOREY_HEIGHT_M, 0.1]}
          color="#a89c86"
          scan="plaster"
          round={0.004}
        />
        <Block
          at={[FLIGHT_A.to - 0.02, -STOREY_HEIGHT_M / 2 - 0.1, FLIGHT_A.z]}
          size={[0.04, STOREY_HEIGHT_M - 0.2, FLIGHT_A.width]}
          color="#8d8370"
          round={0.004}
        />
        <StairsA y={-STOREY_HEIGHT_M} />
        <StairsB y={0} />
        <Railing from={[FLIGHT_A.to, HOLE]} to={[FLIGHT_A.from, HOLE]} />
        <Railing from={[FLIGHT_A.from, HOLE]} to={[FLIGHT_A.from, -4.65]} />
        <Layout />
        <Stand />
        <group position={[ROBOTS.x, 0, ROBOTS.z]}>
          <Case width={2.2} depth={0.8} high={0.55} />
        </group>
        <group position={[DOLL.x, 0, DOLL.z]}>
          <Cabinet />
        </group>
        <Sign
          text="Bitte nicht ärgern"
          at={[0, 2.25, -4.66]}
          width={2.5}
          ink="#f8efd8"
          paper={RED}
        />
        <Block
          at={[0, 2.25, -4.68]}
          size={[2.62, 0.74, 0.03]}
          color={BRASS}
          metal={0.5}
        />
        <Sign
          text="Blechspielzeug"
          at={[ROBOTS.x, 0.42, ROBOTS.z + 0.35]}
          width={1}
        />
        <Block
          at={[TRAINS.x, 1.7, -4.55]}
          size={[3.2, 0.05, 0.28]}
          color={DARK}
          scan="oak"
        />
        <Block
          at={[TRAINS.x, 2.18, -4.55]}
          size={[3.2, 0.05, 0.28]}
          color={DARK}
          scan="oak"
        />
      </Baked>
      <Stock wares={WARES} />
      <Panes at={[ROBOTS.x, ROBOTS.z]} width={2.2} depth={0.8} high={0.55} />
      <mesh position={[DOLL.x, 0.3 + GLASS / 2, DOLL.z]} renderOrder={2}>
        <boxGeometry args={[0.88, GLASS, 0.88]} />
        <meshStandardMaterial
          color="#dff0ee"
          transparent
          opacity={0.12}
          roughness={0.08}
          depthWrite={false}
        />
      </mesh>
      <Staring active={active} />
      <Train startedAt={toys?.train} active={active} />
      <Carousel startedAt={toys?.carousel} active={active} />
      {children}
    </group>
  )
}

/** The rails: two straights and two bends, around the middle of the table. */
const STRAIGHT_RAIL_M = 1.05
const BEND = 0.56
const LAP = 4 * STRAIGHT_RAIL_M + 2 * Math.PI * BEND
const LAPS = 7
const TABLE = 0.8

/** Where something on the rails is, `along` metres from the station. */
function onRails(along: number) {
  let left = ((along % LAP) + LAP) % LAP
  if (left < 2 * STRAIGHT_RAIL_M)
    return { x: -STRAIGHT_RAIL_M + left, z: BEND, turn: EAST }
  left -= 2 * STRAIGHT_RAIL_M
  if (left < Math.PI * BEND) {
    const angle = left / BEND
    return {
      x: STRAIGHT_RAIL_M + Math.sin(angle) * BEND,
      z: Math.cos(angle) * BEND,
      turn: EAST + angle,
    }
  }
  left -= Math.PI * BEND
  if (left < 2 * STRAIGHT_RAIL_M)
    return { x: STRAIGHT_RAIL_M - left, z: -BEND, turn: -EAST }
  const angle = (left - 2 * STRAIGHT_RAIL_M) / BEND
  return {
    x: -STRAIGHT_RAIL_M - Math.sin(angle) * BEND,
    z: -Math.cos(angle) * BEND,
    turn: -EAST + angle,
  }
}

/** How far a run has come. It starts gently, and rolls out at the station. */
function eased(share: number) {
  const soft = 0.12
  const top = 1 / (1 - soft)
  if (share < soft) return (top * share * share) / (2 * soft)
  if (share > 1 - soft) return 1 - (top * (1 - share) ** 2) / (2 * soft)
  return top * (share - soft / 2)
}

/** The table, with a town on it that you may recognise. */
function Layout() {
  const sleepers = Math.round(LAP / 0.09)
  return (
    <group position={[TRAINS.x, 0, TRAINS.z]}>
      <Block
        at={[0, TABLE - 0.1, 0]}
        size={[TRAINS.width, 0.2, TRAINS.depth]}
        color={GREEN}
      />
      <Block
        at={[0, TABLE - 0.004, 0]}
        size={[TRAINS.width - 0.08, 0.02, TRAINS.depth - 0.08]}
        color="#8fae5d"
        rough={1}
        round={0.006}
      />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Block
            key={`${x}${z}`}
            at={[
              x * (TRAINS.width / 2 - 0.12),
              (TABLE - 0.2) / 2,
              z * (TRAINS.depth / 2 - 0.12),
            ]}
            size={[0.12, TABLE - 0.2, 0.12]}
            color={DARK}
            scan="oak"
          />
        )),
      )}
      {Array.from({ length: sleepers }, (_, index) => {
        const { x, z, turn } = onRails((index * LAP) / sleepers)
        return (
          <group
            key={index}
            position={[x, TABLE + 0.01, z]}
            rotation={[0, turn, 0]}
          >
            <Block
              at={[0, 0, 0]}
              size={[0.13, 0.012, 0.035]}
              color="#5d4633"
              round={0.002}
            />
            {[-0.035, 0.035].map((side) => (
              <Block
                key={side}
                at={[side, 0.012, 0]}
                size={[0.01, 0.014, 0.096]}
                color="#c3c8ca"
                metal={0.7}
                rough={0.35}
                round={0.002}
              />
            ))}
          </group>
        )
      })}
      {/* The Böhme, which is not much wider in real life. */}
      {[-0.2, -0.05, 0.1, 0.25].map((z, index) => (
        <Block
          key={z}
          at={[-0.52 + index * 0.05, TABLE + 0.008, z]}
          size={[0.14, 0.008, 0.19]}
          turn={0.3}
          color="#6fa3b8"
          rough={0.15}
          round={0.002}
        />
      ))}
      <Sign
        text="Soltau 1:200"
        at={[0, TABLE - 0.1, TRAINS.depth / 2 + 0.004]}
        width={0.72}
        ink="#f3ead4"
        paper="#2c6b52"
      />
      {/* The museum itself, yellow box and all. */}
      <group position={[-0.1, TABLE, 0.02]}>
        <Block
          at={[0, 0.09, 0]}
          size={[0.42, 0.18, 0.2]}
          color={GREEN}
          round={0.006}
        />
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[0, 0.235, side * 0.05]}
            size={[0.45, 0.016, 0.16]}
            tilt={side * 0.8}
            color="#9a4a35"
            round={0.004}
          />
        ))}
        <Block
          at={[0.29, 0.13, 0]}
          size={[0.13, 0.26, 0.15]}
          color="#a9b4b5"
          round={0.006}
        />
        <Block
          at={[0.31, 0.32, 0.01]}
          size={[0.25, 0.13, 0.2]}
          color="#e8b92f"
          round={0.006}
        />
      </group>
    </group>
  )
}

/** Round, with a brass key in its side. */
const Stand = () => (
  <group position={[CAROUSEL.x, 0, CAROUSEL.z]}>
    <Rod
      at={[0, 0.03, 0]}
      radius={0.44}
      height={0.06}
      color={DARK}
      scan="oak"
    />
    <Rod at={[0, 0.32, 0]} radius={0.2} top={0.3} height={0.56} color={GREEN} />
    <Rod at={[0, 0.63, 0]} radius={0.6} height={0.07} color={DARK} scan="oak" />
    <Rod at={[0, 0.7, 0]} radius={0.52} height={0.08} color={RED} />
    {Array.from({ length: 18 }, (_, index) => {
      const angle = (index / 18) * Math.PI * 2
      return (
        <Ball
          key={index}
          at={[Math.sin(angle) * 0.52, 0.7, Math.cos(angle) * 0.52]}
          size={0.018}
          color="#ffe3a0"
        />
      )
    })}
  </group>
)

const HORSES = [
  '#f6f1e6',
  '#7a4b2c',
  '#e2ae3c',
  '#2f5d7c',
  '#b8402f',
  '#548f62',
]
/** Turns a whole run in seconds, and comes to rest where it began. */
const CAROUSEL_TURNS = 6

/** Tin horses, six of them, that have been in the same race since 1905. */
function Carousel({
  startedAt,
  active,
}: {
  startedAt: number | undefined
  active: boolean
}) {
  const plate = useRef<Group>(null)
  const key = useRef<Group>(null)
  const horses = useRef<Array<Group | null>>([])
  useFrame(() => {
    if (!active || !plate.current) return
    const share = runShare(startedAt, 'carousel', serverNow())
    // It slows down as the spring does.
    const way = share === null ? 0 : 1 - (1 - share) ** 1.7
    const turn = way * CAROUSEL_TURNS * Math.PI * 2
    plate.current.rotation.y = turn
    if (key.current) key.current.rotation.x = -turn * 0.5
    horses.current.forEach((horse, index) => {
      if (horse)
        horse.position.y = 0.2 + Math.sin(turn * 3 + index * 2.1) * 0.035
    })
  })
  return (
    <group position={[CAROUSEL.x, 0.74, CAROUSEL.z]}>
      <group ref={plate}>
        <Rod at={[0, 0.02, 0]} radius={0.49} height={0.03} color={CREAM} />
        <Rod
          at={[0, 0.34, 0]}
          radius={0.045}
          height={0.66}
          color={BRASS}
          metal={0.7}
          rough={0.35}
        />
        <Rod at={[0, 0.66, 0]} radius={0.53} height={0.05} color={BRASS} />
        {Array.from({ length: 12 }, (_, index) => (
          <mesh key={index} position={[0, 0.82, 0]} castShadow>
            <coneGeometry
              args={[
                0.55,
                0.28,
                4,
                1,
                true,
                (index * Math.PI) / 6,
                Math.PI / 6,
              ]}
            />
            <meshStandardMaterial
              color={index % 2 ? RED : '#f8efd8'}
              roughness={0.5}
            />
          </mesh>
        ))}
        <Ball at={[0, 0.98, 0]} size={0.045} color={BRASS} metal={0.7} />
        {HORSES.map((color, index) => {
          const angle = (index / HORSES.length) * Math.PI * 2
          return (
            <group key={color} rotation={[0, angle, 0]}>
              <Rod
                at={[0.36, 0.34, 0]}
                radius={0.008}
                height={0.62}
                color={BRASS}
                metal={0.7}
                sides={8}
              />
              <group
                ref={(horse) => {
                  horses.current[index] = horse
                }}
                position={[0.36, 0.2, 0]}
              >
                <Horse color={color} />
              </group>
            </group>
          )
        })}
      </group>
      <group ref={key} position={[-0.53, -0.04, 0.12]}>
        <Rod
          at={[-0.05, 0, 0]}
          radius={0.012}
          height={0.12}
          rotation={[0, 0, Math.PI / 2]}
          color={BRASS}
          metal={0.8}
          sides={10}
        />
        {[-0.05, 0.05].map((side) => (
          <Ball
            key={side}
            at={[-0.12, side, 0]}
            size={[0.014, 0.05, 0.035]}
            color={BRASS}
            metal={0.8}
          />
        ))}
      </group>
    </group>
  )
}

/** It runs along -z, which is where the plate turns to. */
const Horse = ({ color }: { color: string }) => (
  <>
    <Ball at={[0, 0, 0]} size={[0.045, 0.05, 0.1]} color={color} />
    <group position={[0, 0.07, -0.085]} rotation={[-0.5, 0, 0]}>
      <Ball at={[0, 0, 0]} size={[0.026, 0.07, 0.034]} color={color} />
      <Ball at={[0, 0.06, -0.03]} size={[0.022, 0.025, 0.045]} color={color} />
      <Ball at={[0, 0.02, 0.035]} size={[0.01, 0.07, 0.016]} color="#26201b" />
    </group>
    {[-1, 1].flatMap((x) =>
      [-1, 1].map((z) => (
        <Rod
          key={`${x}${z}`}
          at={[x * 0.024, -0.075, z * 0.075]}
          radius={0.01}
          height={0.1}
          rotation={[z * 0.6, 0, 0]}
          color={color}
          sides={8}
        />
      )),
    )}
    <Ball at={[0, 0.035, 0.01]} size={[0.05, 0.022, 0.04]} color={RED} />
    <Ball at={[0, 0.0, 0.11]} size={[0.012, 0.04, 0.02]} color="#26201b" />
  </>
)

const WAGONS = [0, 0.27, 0.51, 0.75]

/** A locomotive with three carriages that pulls into the station by itself. */
function Train({
  startedAt,
  active,
}: {
  startedAt: number | undefined
  active: boolean
}) {
  const cars = useRef<Array<Group | null>>([])
  const smoke = useRef<Array<Group | null>>([])
  useFrame(({ clock }) => {
    if (!active) return
    const share = runShare(startedAt, 'train', serverNow())
    const gone = (share === null ? 0 : eased(share)) * LAPS * LAP + 1.45
    cars.current.forEach((car, index) => {
      if (!car) return
      const { x, z, turn } = onRails(gone - WAGONS[index])
      car.position.set(x, TABLE + 0.028, z)
      car.rotation.y = turn
    })
    smoke.current.forEach((puff, index) => {
      if (!puff) return
      puff.visible = share !== null && share < 0.94
      const age = (clock.elapsedTime * 0.9 + index / smoke.current.length) % 1
      const { x, z } = onRails(gone - age * 0.16 + 0.06)
      puff.position.set(x, TABLE + 0.2 + age * 0.24, z)
      puff.scale.setScalar(0.018 + Math.sin(age * Math.PI) * 0.035)
    })
  })
  return (
    <group position={[TRAINS.x, 0, TRAINS.z]}>
      {WAGONS.map((_, index) => (
        <group
          key={index}
          ref={(car) => {
            cars.current[index] = car
          }}
        >
          {index === 0 ? <Engine /> : <Carriage index={index} />}
        </group>
      ))}
      {[0, 1, 2, 3].map((index) => (
        <group
          key={index}
          ref={(puff) => {
            smoke.current[index] = puff
          }}
          visible={false}
        >
          <Ball at={[0, 0, 0]} size={1} color="#f2f0ea" rough={1} />
        </group>
      ))}
    </group>
  )
}

const Wheels = ({ at }: { at: ReadonlyArray<number> }) =>
  at.flatMap((z) =>
    [-0.045, 0.045].map((x) => (
      <Rod
        key={`${x}${z}`}
        at={[x, 0.022, z]}
        radius={0.024}
        height={0.012}
        rotation={[0, 0, Math.PI / 2]}
        color="#b8402f"
        sides={16}
      />
    )),
  )

/** Goes towards +z, like everybody who walks. */
const Engine = () => (
  <>
    <Wheels at={[-0.07, 0, 0.07]} />
    <Block at={[0, 0.045, 0]} size={[0.085, 0.02, 0.23]} color="#26201b" />
    <Rod
      at={[0, 0.095, 0.035]}
      radius={0.042}
      height={0.15}
      rotation={[Math.PI / 2, 0, 0]}
      color="#2c6b52"
      rough={0.35}
    />
    <Rod
      at={[0, 0.095, 0.113]}
      radius={0.036}
      height={0.01}
      rotation={[Math.PI / 2, 0, 0]}
      color={BRASS}
      metal={0.7}
    />
    <Rod
      at={[0, 0.155, 0.08]}
      radius={0.012}
      top={0.02}
      height={0.055}
      color="#26201b"
    />
    <Ball
      at={[0, 0.138, 0.02]}
      size={[0.02, 0.02, 0.02]}
      color={BRASS}
      metal={0.7}
    />
    <Block
      at={[0, 0.11, -0.075]}
      size={[0.088, 0.11, 0.075]}
      color="#2c6b52"
      round={0.006}
    />
    <Block
      at={[0, 0.17, -0.075]}
      size={[0.1, 0.014, 0.095]}
      color="#26201b"
      round={0.006}
    />
  </>
)
const Carriage = ({ index }: { index: number }) => (
  <>
    <Wheels at={[-0.065, 0.065]} />
    <Block
      at={[0, 0.085, 0]}
      size={[0.085, 0.085, 0.21]}
      color={['', '#b8402f', '#2f5d7c', '#d49a2f'][index]}
      rough={0.4}
      round={0.008}
    />
    <Block
      at={[0, 0.1, 0]}
      size={[0.0865, 0.032, 0.17]}
      color="#fbe9b8"
      round={0.002}
    />
    <Block
      at={[0, 0.135, 0]}
      size={[0.095, 0.016, 0.22]}
      color={CREAM}
      round={0.007}
    />
  </>
)

const GLASS = 1.5

/** Tall, on a low plinth, for a lady of a metre thirty. */
const Cabinet = () => (
  <>
    <Block at={[0, 0.15, 0]} size={[0.95, 0.3, 0.95]} color={DARK} scan="oak" />
    <Block
      at={[0, 0.3 + GLASS + 0.03, 0]}
      size={[0.95, 0.07, 0.95]}
      color={DARK}
      scan="oak"
    />
    {[-1, 1].flatMap((x) =>
      [-1, 1].map((z) => (
        <Block
          key={`${x}${z}`}
          at={[x * 0.455, 0.3 + GLASS / 2, z * 0.455]}
          size={[0.035, GLASS, 0.035]}
          color={BRASS}
          metal={0.6}
          rough={0.4}
          round={0.006}
        />
      )),
    )}
    <Sign
      text="Mathilde, Paris 1872"
      at={[0, 0.16, 0.48]}
      width={0.84}
      ink="#f3ead4"
      paper="#3a2c22"
    />
    {/* Her dress, in tiers. */}
    {[
      [0.0, 0.34, 0.24],
      [0.17, 0.29, 0.22],
      [0.33, 0.23, 0.2],
    ].map(([y, wide, high], index) => (
      <group key={y}>
        <Rod
          at={[0, 0.32 + y + high / 2, 0]}
          radius={wide}
          top={wide * 0.72}
          height={high}
          color={index % 2 ? '#a96b8c' : '#8c4f74'}
          rough={0.55}
        />
        <Rod
          at={[0, 0.335 + y, 0]}
          radius={wide + 0.012}
          height={0.03}
          color="#f3e4ea"
          rough={0.8}
        />
      </group>
    ))}
    <Rod
      at={[0, 0.93, 0]}
      radius={0.14}
      top={0.115}
      height={0.24}
      color="#8c4f74"
      rough={0.5}
    />
    <Rod
      at={[0, 1.06, 0]}
      radius={0.1}
      top={0.075}
      height={0.05}
      color="#f3e4ea"
    />
    {[1.0, 0.94, 0.88].map((y) => (
      <Ball key={y} at={[0, y, 0.13]} size={0.013} color={BRASS} metal={0.6} />
    ))}
    {[-1, 1].map((side) => (
      <group
        key={side}
        position={[side * 0.145, 0.99, 0]}
        rotation={[0.35, 0, side * 0.3]}
      >
        <Ball at={[0, 0, 0]} size={[0.055, 0.06, 0.055]} color="#a96b8c" />
        <Rod at={[0, -0.12, 0]} radius={0.032} height={0.2} color="#8c4f74" />
        <Ball
          at={[0, -0.24, 0]}
          size={[0.026, 0.035, 0.026]}
          color="#f4ddcf"
          rough={0.25}
        />
      </group>
    ))}
  </>
)

/** Radians. She does not manage to look right behind herself. */
const MAX_NECK_TURN = 1.9
const NOTICES = 4.2

/**
 * Her head. It follows whoever is close and looks away, and is quite still
 * again as soon as they turn round.
 */
function Staring({ active }: { active: boolean }) {
  const head = useRef<Group>(null)
  useFrame((_, delta) => {
    if (!active || !head.current) return
    const [dx, dz] = [walker.x - DOLL.x, walker.z - DOLL.z]
    const away = Math.hypot(dx, dz)
    const looks =
      (Math.sin(walker.turn) * -dx + Math.cos(walker.turn) * -dz) / away
    if (looks > 0.1) return
    const to = away > NOTICES ? 0.3 : Math.atan2(dx, dz)
    const turn = MathUtils.clamp(to, -MAX_NECK_TURN, MAX_NECK_TURN)
    head.current.rotation.y = MathUtils.damp(
      head.current.rotation.y,
      turn,
      5,
      Math.min(delta, 0.1),
    )
  })
  const skin = '#f6e3d6'
  const hair = '#6b3f26'
  return (
    <group ref={head} position={[DOLL.x, 1.2, DOLL.z]} rotation={[0, 0.3, 0]}>
      <Rod
        at={[0, -0.1, 0]}
        radius={0.042}
        height={0.08}
        color={skin}
        rough={0.2}
      />
      <Ball
        at={[0, 0.05, 0]}
        size={[0.145, 0.155, 0.14]}
        color={skin}
        rough={0.18}
      />
      <Ball
        at={[0, 0.11, -0.035]}
        size={[0.162, 0.135, 0.138]}
        color={hair}
        rough={0.6}
      />
      {[-1, 1].flatMap((side) =>
        [0, 1, 2].map((curl) => (
          <Ball
            key={`${side}${curl}`}
            at={[side * (0.15 - curl * 0.006), 0.03 - curl * 0.062, -0.01]}
            size={[0.036, 0.04, 0.036]}
            color={hair}
            rough={0.6}
          />
        )),
      )}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball
            at={[side * 0.052, 0.045, 0.121]}
            size={[0.026, 0.03, 0.016]}
            color="#ffffff"
            rough={0.1}
          />
          <Ball
            at={[side * 0.052, 0.045, 0.134]}
            size={[0.013, 0.016, 0.008]}
            color="#1f3a55"
            rough={0.1}
          />
          <Ball
            at={[side * 0.085, -0.005, 0.108]}
            size={[0.024, 0.018, 0.012]}
            color="#eba79f"
            rough={0.3}
          />
        </group>
      ))}
      <Ball
        at={[0, -0.034, 0.133]}
        size={[0.018, 0.01, 0.01]}
        color="#b8303a"
        rough={0.3}
      />
      <Rod
        at={[0, 0.2, -0.02]}
        radius={0.17}
        height={0.016}
        rotation={[-0.12, 0, 0]}
        color="#f3e4ea"
      />
      <Rod
        at={[0, 0.235, -0.025]}
        radius={0.095}
        top={0.08}
        height={0.07}
        color="#8c4f74"
      />
      <Ball at={[0.08, 0.24, 0.03]} size={[0.035, 0.03, 0.03]} color={RED} />
    </group>
  )
}

/** Tin robots in a row, the shelf above the trains, and the trees on them. */
const WARES: ReadonlyArray<Ware> = [
  ...[-0.82, -0.42, 0, 0.42, 0.82].flatMap((x, index) =>
    robot(
      ROBOTS.x + x,
      ROBOTS.z,
      ['#b9c0c2', '#b8402f', '#e2ae3c', '#5b8bcb', '#548f62'][index],
      0.85 + ((index * 2) % 3) * 0.12,
    ),
  ),
  // Balls, cars, blocks and a very patient duck.
  ...[0, 1, 2, 3, 4].flatMap((index): Array<Ware> => {
    const x = TRAINS.x - 1.3 + index * 0.62
    const color = ['#b8402f', '#2f5d7c', '#e2ae3c', '#548f62', '#8a63ab'][index]
    return [
      { shape: 'box', at: [x, 1.76, -4.55], size: [0.3, 0.07, 0.13], color },
      {
        shape: 'box',
        at: [x - 0.02, 1.83, -4.55],
        size: [0.15, 0.06, 0.11],
        color: '#dfeaea',
      },
      ...[-0.09, 0.09].flatMap((dx) =>
        [-0.065, 0.065].map((dz): Ware => ({
          shape: 'ball',
          at: [x + dx, 1.725, -4.55 + dz],
          size: [0.07, 0.07, 0.03],
          color: '#26201b',
        })),
      ),
    ]
  }),
  ...['#e2ae3c', '#b8402f', '#5b8bcb', '#f3ead4'].map((color, index): Ware => ({
    shape: 'ball',
    at: [TRAINS.x - 1.35 + index * 0.26, 2.205, -4.55],
    size: [0.2, 0.2, 0.2],
    color,
  })),
  ...[0, 1, 2, 3, 4, 5].map((index): Ware => ({
    shape: 'box',
    at: [
      TRAINS.x + 0.1 + [0, 0.16, 0.32, 0.08, 0.24, 0.16][index],
      2.205 + (index < 3 ? 0 : index < 5 ? 0.14 : 0.28),
      -4.55,
    ],
    size: [0.135, 0.135, 0.135],
    turn: index * 0.4,
    color: ['#b8402f', '#548f62', '#e2ae3c', '#2f5d7c', '#ead9b5', '#8a63ab'][
      index
    ],
  })),
  {
    shape: 'ball',
    at: [TRAINS.x + 1.2, 2.205, -4.55],
    size: [0.28, 0.17, 0.17],
    color: '#efc62f',
  },
  {
    shape: 'ball',
    at: [TRAINS.x + 1.08, 2.32, -4.55],
    size: [0.13, 0.13, 0.13],
    color: '#efc62f',
  },
  {
    shape: 'ball',
    at: [TRAINS.x + 0.99, 2.36, -4.55],
    size: [0.07, 0.03, 0.06],
    color: '#e58242',
  },
  // The heath, a church, and a street of little houses.
  ...[
    [-1.55, -0.6],
    [-1.6, 0.35],
    [-1.35, 0.72],
    [1.62, 0.6],
    [1.6, -0.55],
    [0.85, 0.3],
    [0.62, -0.32],
    [-0.98, -0.25],
    [-0.85, 0.28],
    [1.2, -0.06],
    [0.2, -0.73],
    [-0.5, 0.74],
    [0.75, 0.74],
  ].flatMap(([x, z], index): Array<Ware> => [
    {
      shape: 'jar',
      at: [TRAINS.x + x, TABLE, TRAINS.z + z],
      size: [0.02, 0.06, 0.02],
      color: '#6b4a30',
    },
    {
      shape: 'ball',
      at: [TRAINS.x + x, TABLE + 0.04, TRAINS.z + z],
      size: [0.11, 0.12 + (index % 3) * 0.03, 0.11],
      color:
        index % 4 === 1
          ? '#a06aa0'
          : ['#4f7a3a', '#5f8c45', '#3f6a38'][index % 3],
    },
  ]),
  ...[
    [0.55, 0.1, '#e9dfca'],
    [0.8, 0.02, '#d9b06a'],
    [1.05, 0.16, '#c98a6a'],
    [0.45, -0.18, '#dfe7dc'],
    [0.92, -0.22, '#e9dfca'],
    [-1.15, 0.05, '#c98a6a'],
  ].flatMap(([x, z, color]): Array<Ware> => [
    {
      shape: 'box',
      at: [TRAINS.x + Number(x), TABLE, TRAINS.z + Number(z)],
      size: [0.13, 0.09, 0.1],
      color: String(color),
    },
    {
      shape: 'box',
      at: [TRAINS.x + Number(x), TABLE + 0.09, TRAINS.z + Number(z)],
      size: [0.14, 0.03, 0.07],
      color: '#9a4a35',
    },
  ]),
]

function robot(
  x: number,
  z: number,
  color: string,
  scale: number,
): Array<Ware> {
  const at = (dx: number, y: number, dz: number): [number, number, number] => [
    x + dx * scale,
    CASE_TOP + y * scale,
    z + dz * scale,
  ]
  const size = (w: number, h: number, d: number): [number, number, number] => [
    w * scale,
    h * scale,
    d * scale,
  ]
  const steel = '#7d8587'
  return [
    { shape: 'box', at: at(0, 0.13, 0), size: size(0.18, 0.18, 0.12), color },
    { shape: 'box', at: at(0, 0.33, 0), size: size(0.13, 0.11, 0.11), color },
    {
      shape: 'jar',
      at: at(0, 0.31, 0),
      size: size(0.05, 0.03, 0.05),
      color: steel,
    },
    {
      shape: 'jar',
      at: at(0, 0.44, 0),
      size: size(0.012, 0.06, 0.012),
      color: steel,
    },
    {
      shape: 'ball',
      at: at(0, 0.49, 0),
      size: size(0.03, 0.03, 0.03),
      color: RED,
    },
    {
      shape: 'box',
      at: at(0, 0.18, 0.06),
      size: size(0.1, 0.08, 0.01),
      color: '#f3ead4',
    },
    ...[-1, 1].flatMap((side): Array<Ware> => [
      {
        shape: 'ball',
        at: at(side * 0.03, 0.375, 0.052),
        size: size(0.035, 0.035, 0.02),
        color: '#ffe08a',
      },
      {
        shape: 'box',
        at: at(side * 0.05, 0, 0.01),
        size: size(0.06, 0.13, 0.08),
        color: steel,
      },
      {
        shape: 'box',
        at: at(side * 0.115, 0.14, 0.01),
        size: size(0.035, 0.16, 0.05),
        color: steel,
      },
      {
        shape: 'ball',
        at: at(side * 0.115, 0.11, 0.01),
        size: size(0.045, 0.045, 0.045),
        color,
      },
    ]),
  ]
}
