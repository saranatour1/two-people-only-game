import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import type { Group } from 'three'
import { runShare } from '../../../../convex/lib/museum'
import type { Home } from '../../../../convex/lib/museum'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { serverNow } from '../../clock'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Stock } from '../store/stock'
import type { Ware } from '../store/stock'
import { DollsHouse } from './dolls-house'
import type { Copied } from './dolls-house'
import { ARK, BEARS, CLERK, DESK, DOOR, JACK } from './places'
import {
  BRASS,
  Boards,
  CASE_TOP,
  CREAM,
  Case,
  DARK,
  EAST,
  GREEN,
  OAK,
  Panes,
  RED,
  Sign,
  StairsA,
  Wall,
} from './shell'

/** She has seen every child in Soltau lose at board games. */
export const EBEL: Look = {
  ...inOriginalColors('daisy', 'cardigan'),
  skin: 'lilac',
  top: 'mustard',
  bottom: 'green',
  glasses: 'round',
}
const AT_DESK = {
  ...CLERK,
  turn: EAST,
  speed: 0,
  crouching: false,
  doing: null,
}

/** The ground floor: tickets, the ark, the bears and Dingley Hall. */
export function Ground({
  active,
  toys,
  dolls,
}: {
  active: boolean
  toys: Home['toys']
  dolls: ReadonlyArray<Copied>
}) {
  return (
    <group visible={active}>
      <Baked>
        <Boards pieces={[[-6.5, 6.5, -4.7, 4.7]]} />
        <Wall at={[0, -4.7]} length={13} posts={[-6.4, -2.35, 2.1, 6.4]} />
        <Wall
          at={[-6.5, 0]}
          length={9.4}
          turn={EAST}
          posts={[-4.6, -2.35, 0.15, 2.6]}
        />
        <StairsA y={0} />
        <Way />
        <Entrance />
        <Desk />
        <group position={[ARK.x, 0, ARK.z]}>
          <Case width={ARK.width} depth={ARK.depth} high={0.8} />
          <Ship />
        </group>
        <group position={[BEARS.x, 0, BEARS.z]}>
          <Case width={BEARS.width} depth={BEARS.depth} high={0.9} />
          {TEDDIES.map((teddy, index) => (
            <Teddy key={index} {...teddy} />
          ))}
        </group>
        <Sign
          text="Arche Noah, Erzgebirge"
          at={[ARK.x, 0.42, ARK.z + ARK.depth / 2 - 0.05]}
          width={1.3}
        />
        <Sign
          text="Bitte nicht füttern"
          at={[BEARS.x, 0.42, BEARS.z + BEARS.depth / 2 - 0.05]}
          width={1.1}
        />
      </Baked>
      <Stock wares={ANIMALS} />
      <Panes
        at={[ARK.x, ARK.z]}
        width={ARK.width}
        depth={ARK.depth}
        high={0.8}
      />
      <Panes
        at={[BEARS.x, BEARS.z]}
        width={BEARS.width}
        depth={BEARS.depth}
        high={0.9}
      />
      <Jack startedAt={toys?.jack} active={active} />
      <DollsHouse dolls={active ? dolls : []} />
      {active && (
        <Suspense>
          <Person look={EBEL} motion={() => AT_DESK} carrying={null} />
        </Suspense>
      )}
    </group>
  )
}

/** So that nobody has to ask how to get upstairs. */
const Way = () => (
  <group position={[1.4, 0, -3.1]}>
    <Rod
      at={[0, 0.7, 0]}
      radius={0.025}
      height={1.4}
      color={BRASS}
      metal={0.7}
      rough={0.35}
    />
    <Rod
      at={[0, 0.02, 0]}
      radius={0.15}
      height={0.04}
      color={BRASS}
      metal={0.7}
      rough={0.35}
    />
    <Block at={[0, 1.42, 0]} size={[0.92, 0.27, 0.04]} color={DARK} />
    <Sign
      text="↖ Nach oben"
      at={[0, 1.42, 0.026]}
      width={0.88}
      ink="#f3ead4"
      paper="#2c6b52"
    />
  </group>
)

function Entrance() {
  return (
    <group position={[DOOR.x, 0, DOOR.z]} rotation={[0, EAST, 0]}>
      <Block at={[0, 1.15, 0]} size={[1.5, 2.3, 0.1]} color={DARK} scan="oak" />
      {[-0.33, 0.33].map((x) => (
        <group key={x}>
          <Block
            at={[x, 1.1, 0.05]}
            size={[0.6, 2.1, 0.05]}
            color="#7a4a33"
            scan="oak"
          />
          <Block
            at={[x, 1.5, 0.08]}
            size={[0.4, 0.95, 0.02]}
            color="#bcd6d8"
            rough={0.12}
            metal={0.1}
          />
          <Rod
            at={[x * 0.24, 1.02, 0.13]}
            radius={0.018}
            height={0.24}
            color={BRASS}
            metal={0.8}
            rough={0.3}
          />
        </group>
      ))}
      <Sign
        text="Ausgang"
        at={[0, 2.5, 0.07]}
        width={0.86}
        ink="#ffffff"
        paper="#1f7a45"
      />
      <Block
        at={[0, 0.012, 0.75]}
        size={[1.5, 0.02, 0.9]}
        color="#5a3a2c"
        rough={1}
        round={0.004}
      />
    </group>
  )
}

/** Postcards, a bell, and a till that is an exhibit itself. */
function Desk() {
  return (
    <group position={[DESK.x, 0, DESK.z]} rotation={[0, EAST, 0]}>
      <Block at={[0, 0.45, 0]} size={[2.3, 0.9, 0.6]} color={GREEN} />
      {[-0.86, -0.29, 0.29, 0.86].map((x) => (
        <Block
          key={x}
          at={[x, 0.46, 0.305]}
          size={[0.46, 0.62, 0.02]}
          color="#347a5e"
          round={0.008}
        />
      ))}
      <Block
        at={[0, 0.93, 0]}
        size={[2.42, 0.06, 0.74]}
        color={OAK}
        scan="oak"
      />
      {/* The till. */}
      <Block
        at={[-0.7, 1.08, -0.05]}
        size={[0.42, 0.24, 0.36]}
        color={BRASS}
        metal={0.6}
        rough={0.4}
      />
      <Block
        at={[-0.7, 1.27, -0.1]}
        size={[0.36, 0.18, 0.2]}
        color={BRASS}
        metal={0.6}
        rough={0.4}
      />
      <Block
        at={[-0.7, 1.41, -0.1]}
        size={[0.26, 0.12, 0.05]}
        color={CREAM}
        round={0.01}
      />
      {[0, 1, 2, 3, 4, 5].map((key) => (
        <Rod
          key={key}
          at={[
            -0.82 + (key % 3) * 0.11,
            1.18 + Math.floor(key / 3) * 0.05,
            0.14 - Math.floor(key / 3) * 0.05,
          ]}
          radius={0.024}
          height={0.03}
          rotation={[0.5, 0, 0]}
          color={CREAM}
          sides={12}
        />
      ))}
      {/* A bell. Ringing it changes nothing. */}
      <Ball
        at={[0.1, 0.96, 0.18]}
        size={[0.07, 0.055, 0.07]}
        color={BRASS}
        metal={0.8}
        rough={0.25}
      />
      <Rod at={[0.1, 1.02, 0.18]} radius={0.01} height={0.03} color={DARK} />
      {/* Postcards. */}
      <Block
        at={[0.75, 1.13, 0]}
        size={[0.46, 0.34, 0.05]}
        tilt={-0.25}
        color={DARK}
      />
      {['#e2ae3c', '#5b8bcb', RED, '#548f62', '#ead9b5', '#8a63ab'].map(
        (color, index) => (
          <Block
            key={color}
            at={[
              0.61 + (index % 3) * 0.14,
              1.21 - Math.floor(index / 3) * 0.15,
              0.01 + Math.floor(index / 3) * 0.04,
            ]}
            size={[0.12, 0.12, 0.012]}
            tilt={-0.25}
            color={color}
            round={0.004}
          />
        ),
      )}
      <Sign
        text="Kasse"
        at={[0, 0.62, 0.32]}
        width={0.9}
        ink="#2b2118"
        paper="#e9cf8a"
      />
      <Sign
        text="Spielmuseum Soltau"
        at={[0, 2.3, -2.36]}
        width={1.9}
        ink="#f3ead4"
        paper="#2c6b52"
      />
    </group>
  )
}

/** The ark, with a house on it and a ramp down to the queue. */
function Ship() {
  return (
    <group position={[-1.05, CASE_TOP, 0]}>
      <Block
        at={[0, 0.1, 0]}
        size={[0.86, 0.2, 0.42]}
        color="#9a6236"
        scan="oak"
        round={0.09}
      />
      <Block
        at={[0, 0.2, 0]}
        size={[0.96, 0.035, 0.48]}
        color="#7c4b28"
        scan="oak"
      />
      <Block at={[-0.03, 0.33, 0]} size={[0.5, 0.24, 0.28]} color="#e8d6a8" />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[-0.03, 0.49, side * 0.085]}
          size={[0.56, 0.025, 0.24]}
          tilt={side * 0.72}
          color={RED}
        />
      ))}
      {[-0.17, -0.03, 0.11].map((x) => (
        <Block
          key={x}
          at={[x, 0.34, 0.142]}
          size={[0.07, 0.09, 0.01]}
          color="#3f6f86"
          round={0.004}
        />
      ))}
      <group position={[0.68, 0.1, 0]} rotation={[0, 0, -0.42]}>
        <Block
          at={[0, 0, 0]}
          size={[0.5, 0.02, 0.2]}
          color="#7c4b28"
          scan="oak"
          round={0.004}
        />
      </group>
      {/* The dove, back early. */}
      <Ball at={[-0.03, 0.6, 0]} size={[0.035, 0.026, 0.022]} color="#ffffff" />
      <Ball at={[0.003, 0.625, 0]} size={0.015} color="#ffffff" />
    </group>
  )
}

type Beast = {
  color: string
  /** Length, height of the legs, thickness of the body. */
  body: readonly [number, number, number]
  /** How long and how steep the neck is. */
  neck?: number
  head?: number
  extra?: 'trunk' | 'ears' | 'stripes' | 'mane' | 'beak' | 'horns'
}
const BEASTS: ReadonlyArray<Beast> = [
  { color: '#8f959b', body: [0.17, 0.08, 0.11], head: 0.08, extra: 'trunk' },
  { color: '#e0b04a', body: [0.12, 0.13, 0.055], neck: 0.16, head: 0.04 },
  {
    color: '#f2efe6',
    body: [0.12, 0.08, 0.055],
    neck: 0.05,
    head: 0.045,
    extra: 'stripes',
  },
  {
    color: '#c98a3c',
    body: [0.12, 0.06, 0.06],
    neck: 0.02,
    head: 0.065,
    extra: 'mane',
  },
  {
    color: '#8a5a35',
    body: [0.13, 0.09, 0.06],
    neck: 0.04,
    head: 0.05,
    extra: 'horns',
  },
  {
    color: '#2c2f33',
    body: [0.05, 0.02, 0.05],
    neck: 0.03,
    head: 0.045,
    extra: 'beak',
  },
  {
    color: '#e6a0a4',
    body: [0.11, 0.035, 0.065],
    neck: 0,
    head: 0.055,
    extra: 'ears',
  },
]

/** Two by two, up the ramp. The last one has found something better. */
const ANIMALS: ReadonlyArray<Ware> = [
  ...BEASTS.flatMap((beast, index) =>
    [-0.13, 0.13].flatMap((side) =>
      animal(
        beast,
        ARK.x - 0.42 + index * 0.28,
        ARK.z + side + (index % 2) * 0.03,
      ),
    ),
  ),
  {
    shape: 'box',
    at: [ARK.x + 1.5, CASE_TOP, ARK.z + 0.45],
    size: [0.17, 0.09, 0.15],
    color: '#c39a62',
  },
  ...animal(
    {
      color: '#dd8a3e',
      body: [0.09, 0.0, 0.06],
      neck: 0.03,
      head: 0.055,
      extra: 'ears',
    },
    ARK.x + 1.5,
    ARK.z + 0.45,
    0.085,
  ),
]

/** Turned wood and a drop of paint. They all walk to the left, to the ship. */
function animal(
  { color, body: [long, legs, thick], neck = 0, head = 0.05, extra }: Beast,
  x: number,
  z: number,
  up = 0,
): Array<Ware> {
  const y = CASE_TOP + up
  const front = x - long / 2
  const top = y + legs + thick * 0.9
  const face = top + neck
  const parts: Array<Ware> = [
    { shape: 'ball', at: [x, y + legs, z], size: [long, thick, thick], color },
    { shape: 'ball', at: [front, face, z], size: [head, head, head], color },
  ]
  if (legs > 0)
    for (const dx of [-0.3, 0.3])
      for (const dz of [-0.28, 0.28])
        parts.push({
          shape: 'jar',
          at: [x + dx * long, y, z + dz * thick],
          size: [thick * 0.26, legs + thick * 0.3, thick * 0.26],
          color,
        })
  if (neck > 0.02)
    parts.push({
      shape: 'jar',
      at: [front + 0.012, y + legs + thick * 0.5, z],
      size: [head * 0.6, neck + thick * 0.5, head * 0.6],
      color,
    })
  if (extra === 'trunk')
    parts.push(
      {
        shape: 'jar',
        at: [front - head * 0.45, y + 0.03, z],
        size: [0.022, legs + 0.06, 0.022],
        color,
      },
      ...[-1, 1].map((side): Ware => ({
        shape: 'ball',
        at: [front + 0.02, face, z + side * 0.045],
        size: [0.03, 0.08, 0.02],
        color,
      })),
    )
  if (extra === 'ears')
    for (const side of [-1, 1])
      parts.push({
        shape: 'jar',
        at: [front, face + head * 0.75, z + side * head * 0.3],
        size: [0.016, head * 0.5, 0.016],
        color,
      })
  if (extra === 'stripes')
    for (const at of [-0.3, 0, 0.3])
      parts.push({
        shape: 'ball',
        at: [x + at * long, y + legs - 0.001, z],
        size: [0.012, thick * 1.05, thick * 1.05],
        color: '#26282b',
      })
  if (extra === 'mane')
    parts.push({
      shape: 'ball',
      at: [front + 0.018, face - 0.018, z],
      size: [head * 0.8, head * 1.5, head * 1.5],
      color: '#7a4420',
    })
  if (extra === 'horns')
    for (const side of [-1, 1])
      parts.push({
        shape: 'jar',
        at: [front + 0.005, face + head * 0.8, z + side * 0.022],
        size: [0.012, 0.07, 0.012],
        color: '#e8dcc0',
      })
  if (extra === 'beak')
    parts.push(
      {
        shape: 'ball',
        at: [front - 0.02, face + 0.012, z],
        size: [0.035, 0.014, 0.016],
        color: '#e58242',
      },
      {
        shape: 'ball',
        at: [x - 0.012, y + 0.02, z],
        size: [0.04, 0.07, 0.038],
        color: '#f4f1e6',
      },
    )
  return parts
}

const TEDDIES = [
  { x: -1.35, size: 1, color: '#a8743c', bow: RED },
  { x: -0.72, size: 0.74, color: '#d9b57c', bow: '#5b8bcb' },
  { x: -0.22, size: 1.1, color: '#6d4526', bow: '#e2ae3c' },
  { x: 0.38, size: 0.8, color: '#e9dfca', bow: '#548f62' },
  { x: 0.86, size: 0.62, color: '#c98d50', bow: '#8a63ab' },
  { x: 1.36, size: 0.95, color: '#8d8a86', bow: RED },
]

/** Sits, and has done so since 1908. */
export function Teddy({
  x,
  y = CASE_TOP,
  z = 0,
  turn = 0,
  size,
  color,
  bow,
}: {
  x: number
  y?: number
  z?: number
  turn?: number
  size: number
  color: string
  bow: string
}) {
  const snout = '#ead6b0'
  return (
    <group position={[x, y, z]} rotation={[0, turn, 0]} scale={size}>
      <Ball
        at={[0, 0.2, 0]}
        size={[0.15, 0.18, 0.13]}
        color={color}
        rough={1}
      />
      <Ball
        at={[0, 0.46, 0.02]}
        size={[0.135, 0.125, 0.12]}
        color={color}
        rough={1}
      />
      <Ball
        at={[0, 0.43, 0.13]}
        size={[0.06, 0.048, 0.045]}
        color={snout}
        rough={1}
      />
      <Ball
        at={[0, 0.45, 0.175]}
        size={[0.02, 0.015, 0.012]}
        color="#1d1a18"
        rough={0.3}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball
            at={[side * 0.105, 0.565, 0]}
            size={[0.052, 0.052, 0.028]}
            color={color}
            rough={1}
          />
          <Ball
            at={[side * 0.05, 0.49, 0.125]}
            size={0.014}
            color="#1d1a18"
            rough={0.2}
          />
          <Ball
            at={[side * 0.17, 0.25, 0.05]}
            size={[0.05, 0.12, 0.05]}
            color={color}
            rough={1}
          />
          <Ball
            at={[side * 0.1, 0.07, 0.16]}
            size={[0.062, 0.062, 0.13]}
            color={color}
            rough={1}
          />
          <Ball
            at={[side * 0.1, 0.07, 0.275]}
            size={[0.044, 0.044, 0.018]}
            color={snout}
            rough={1}
          />
          <Ball
            at={[side * 0.045, 0.34, 0.12]}
            size={[0.045, 0.028, 0.018]}
            color={bow}
          />
        </group>
      ))}
    </group>
  )
}

/** The jointed man from the front of the house. Pull the string. */
function Jack({
  startedAt,
  active,
}: {
  startedAt: number | undefined
  active: boolean
}) {
  const limbs = useRef<Array<Group | null>>([])
  const string = useRef<Group>(null)
  useFrame(() => {
    if (!active) return
    const share = runShare(startedAt, 'jack', serverNow())
    // Up at once, and then swinging out.
    const swing =
      share === null
        ? 0
        : Math.abs(Math.cos(share * Math.PI * 5)) * (1 - share) ** 1.4
    limbs.current.forEach((limb, index) => {
      if (!limb) return
      const side = index % 2 ? 1 : -1
      const rest = index < 2 ? 0.35 : 0.12
      const high = index < 2 ? 2.5 : 1.25
      limb.rotation.z = side * (rest + (high - rest) * swing)
    })
    string.current?.position.setY(-0.12 * swing)
  })
  const button = '#e3c46a'
  return (
    <group position={[JACK.x, 1.62, JACK.z]} rotation={[0, EAST, 0]}>
      <Block
        at={[0, 0.12, -0.05]}
        size={[1.5, 1.9, 0.03]}
        color="#e9cf8a"
        scan="oak"
      />
      <Block
        at={[0, 0.16, 0.05]}
        size={[0.36, 0.56, 0.05]}
        color={RED}
        round={0.04}
      />
      {[0, 0.13, 0.26].map((y) => (
        <Rod
          key={y}
          at={[0, y + 0.02, 0.08]}
          radius={0.025}
          height={0.015}
          rotation={[Math.PI / 2, 0, 0]}
          color={button}
          metal={0.5}
          sides={14}
        />
      ))}
      <Ball at={[0, 0.6, 0.05]} size={[0.15, 0.17, 0.04]} color="#e6b48c" />
      <Block at={[0, 0.79, 0.055]} size={[0.32, 0.12, 0.06]} color="#1d1b1a" />
      <Block at={[0, 0.89, 0.055]} size={[0.24, 0.16, 0.06]} color="#1d1b1a" />
      {[-0.055, 0.055].map((x) => (
        <Ball key={x} at={[x, 0.63, 0.09]} size={0.016} color="#1d1b1a" />
      ))}
      <Ball at={[0, 0.58, 0.095]} size={0.025} color={RED} />
      <Block
        at={[0, 0.52, 0.088]}
        size={[0.11, 0.018, 0.01]}
        color="#7a2a22"
        round={0.004}
      />
      {[-1, 1, -1, 1].map((side, index) => {
        const isArm = index < 2
        return (
          <group
            key={index}
            ref={(limb) => {
              limbs.current[index] = limb
            }}
            position={[
              side * (isArm ? 0.17 : 0.09),
              isArm ? 0.38 : -0.1,
              isArm ? 0.02 : 0.03,
            ]}
          >
            <Block
              at={[0, isArm ? -0.2 : -0.24, 0]}
              size={[0.11, isArm ? 0.42 : 0.5, 0.03]}
              color={isArm ? RED : '#a3372a'}
              round={0.012}
            />
            <Ball
              at={[0, isArm ? -0.44 : -0.52, 0]}
              size={isArm ? [0.055, 0.06, 0.02] : [0.1, 0.05, 0.03]}
              color={isArm ? '#e6b48c' : '#1d1b1a'}
            />
            <Rod
              at={[0, 0, 0.025]}
              radius={0.018}
              height={0.015}
              rotation={[Math.PI / 2, 0, 0]}
              color={button}
              metal={0.5}
              sides={12}
            />
          </group>
        )
      })}
      <group ref={string}>
        <Rod
          at={[0, -0.62, 0.06]}
          radius={0.006}
          height={0.7}
          color="#efe6d2"
          sides={6}
        />
        <Ball at={[0, -0.98, 0.06]} size={0.04} color={RED} />
      </group>
    </group>
  )
}
