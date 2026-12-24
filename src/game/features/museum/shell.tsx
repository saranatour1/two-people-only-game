import { Block, Floor, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { FLIGHT_A, FLIGHT_B, STOREY_HEIGHT_M } from './places'

export const EAST = Math.PI / 2
export const GREEN = '#2c6b52'
export const CREAM = '#efe6d2'
export const OAK = '#b98a58'
export const DARK = '#3a2c22'
export const BRASS = '#c9a24a'
export const RED = '#b8402f'

/** Printed on card or painted on wood. Four times as wide as it is high. */
export const Sign = ({
  text,
  at,
  width,
  turn = 0,
  ink = '#2b2118',
  paper = '#f3ead4',
}: {
  text: string
  at: [number, number, number]
  width: number
  turn?: number
  ink?: string
  paper?: string
}) => (
  <mesh position={at} rotation={[0, turn, 0]}>
    <planeGeometry args={[width, width / 4]} />
    <meshStandardMaterial map={sign(text, ink, paper)} roughness={0.75} />
  </mesh>
)

/** An old house from inside: green boards below, plaster above, dark posts. */
export function Wall({
  at: [x, z],
  length,
  turn = 0,
  high = 3,
  posts = [],
}: {
  at: [number, number]
  length: number
  turn?: number
  high?: number
  posts?: ReadonlyArray<number>
}) {
  const boards = Math.round(length / 0.3)
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]}>
      <Block
        at={[0, high / 2, -0.09]}
        size={[length, high, 0.18]}
        color={CREAM}
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[0, 0.5, 0.012]}
        size={[length, 1, 0.024]}
        color={GREEN}
        round={0.004}
      />
      {Array.from({ length: boards - 1 }, (_, index) => (
        <Block
          key={index}
          at={[-length / 2 + ((index + 1) * length) / boards, 0.5, 0.03]}
          size={[0.022, 1, 0.014]}
          color="#235643"
          round={0.004}
        />
      ))}
      <Block
        at={[0, 1.03, 0.03]}
        size={[length, 0.07, 0.07]}
        color="#235643"
        round={0.01}
      />
      <Block
        at={[0, 0.08, 0.035]}
        size={[length, 0.16, 0.03]}
        color="#235643"
        round={0.006}
      />
      <Block
        at={[0, high - 0.08, 0.03]}
        size={[length, 0.18, 0.1]}
        color={DARK}
        scan="oak"
        round={0.01}
      />
      {posts.map((along) => (
        <Block
          key={along}
          at={[along, high / 2 + 0.5, 0.02]}
          size={[0.16, high - 1, 0.07]}
          color={DARK}
          scan="oak"
          round={0.01}
        />
      ))}
    </group>
  )
}

/** What the whole floor stands on, cut off cleanly like a doll's house. */
export const Boards = ({
  pieces,
  color = '#c49a6c',
}: {
  /** From where to where, along x and then along z. */
  pieces: ReadonlyArray<readonly [number, number, number, number]>
  color?: string
}) =>
  pieces.map(([x0, x1, z0, z1]) => (
    <group key={`${x0},${z0}`}>
      <Floor
        at={[(x0 + x1) / 2, 0, (z0 + z1) / 2]}
        size={[x1 - x0, z1 - z0]}
        scan="parquet"
        color={color}
      />
      <Block
        at={[(x0 + x1) / 2, -0.23, (z0 + z1) / 2]}
        size={[x1 - x0, 0.26, z1 - z0]}
        color="#6b5137"
        round={0.004}
      />
    </group>
  ))

const STEPS = 15

/**
 * One flight, climbing along x from the left end of its box. It is drawn on
 * both floors: `from` is how high its foot is there.
 */
function Flight({ length, width }: { length: number; width: number }) {
  const rise = STOREY_HEIGHT_M / STEPS
  const run = length / STEPS
  return (
    <>
      {Array.from({ length: STEPS }, (_, index) => {
        const x = -length / 2 + (index + 0.5) * run
        const y = (index + 1) * rise
        return (
          <group key={index}>
            <Block
              at={[x - 0.02, y - 0.03, 0]}
              size={[run + 0.05, 0.05, width]}
              color={OAK}
              scan="oak"
              round={0.012}
            />
            <Block
              at={[x + run / 2 - 0.01, y - rise / 2 - 0.03, 0]}
              size={[0.03, rise, width - 0.04]}
              color={CREAM}
              round={0.004}
            />
            {/* The red runner, worn in the middle by a million small feet. */}
            <Block
              at={[x - 0.02, y - 0.001, 0]}
              size={[run + 0.056, 0.012, width * 0.56]}
              color={index % 5 === 2 ? '#a94536' : RED}
              rough={1}
              round={0.004}
            />
          </group>
        )
      })}
    </>
  )
}

/** Posts and a handrail that slopes with the steps. `side` is where it stands. */
function Banister({ length, side }: { length: number; side: number }) {
  const slope = Math.atan2(STOREY_HEIGHT_M, length)
  const long = Math.hypot(STOREY_HEIGHT_M, length)
  return (
    <>
      {Array.from({ length: STEPS }, (_, index) => (
        <Rod
          key={index}
          at={[
            -length / 2 + ((index + 0.5) * length) / STEPS,
            ((index + 1) * STOREY_HEIGHT_M) / STEPS + 0.4,
            side,
          ]}
          radius={0.018}
          height={0.84}
          color={CREAM}
          sides={8}
        />
      ))}
      <group
        position={[0, STOREY_HEIGHT_M / 2 + 0.93, side]}
        rotation={[0, 0, slope]}
      >
        <Block
          at={[0, 0, 0]}
          size={[long, 0.07, 0.08]}
          color={DARK}
          round={0.03}
        />
      </group>
      <group
        position={[0, STOREY_HEIGHT_M / 2 - 0.1, side]}
        rotation={[0, 0, slope]}
      >
        <Block
          at={[0, 0, 0]}
          size={[long, 0.36, 0.05]}
          color={GREEN}
          round={0.01}
        />
      </group>
      <Block
        at={[-length / 2 - 0.05, 0.55, side]}
        size={[0.13, 1.1, 0.13]}
        color={DARK}
        round={0.02}
      />
      <mesh position={[-length / 2 - 0.05, 1.18, side]} castShadow>
        <sphereGeometry args={[0.09, 16, 12]} />
        <meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} />
      </mesh>
    </>
  )
}

const LONG_A = FLIGHT_A.from - FLIGHT_A.to
const LONG_B = FLIGHT_B.to - FLIGHT_B.from

/** Up along the back wall. `y` is where its foot is on this floor. */
export const StairsA = ({ y }: { y: number }) => (
  <group
    position={[(FLIGHT_A.from + FLIGHT_A.to) / 2, y, FLIGHT_A.z]}
    rotation={[0, Math.PI, 0]}
  >
    <Flight length={LONG_A} width={FLIGHT_A.width} />
    <Banister length={LONG_A} side={-FLIGHT_A.width / 2 + 0.03} />
  </group>
)

/** Up along the left wall, towards you. */
export const StairsB = ({ y }: { y: number }) => (
  <group
    position={[FLIGHT_B.x, y, (FLIGHT_B.from + FLIGHT_B.to) / 2]}
    rotation={[0, -EAST, 0]}
  >
    <Flight length={LONG_B} width={FLIGHT_B.width} />
    <Banister length={LONG_B} side={-FLIGHT_B.width / 2 + 0.03} />
  </group>
)

/** Around the hole that the stairs come up through. */
export function Railing({
  from,
  to,
}: {
  from: readonly [number, number]
  to: readonly [number, number]
}) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1])
  const count = Math.max(1, Math.round(long / 0.29))
  return (
    <group
      position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]}
      rotation={[0, -Math.atan2(to[1] - from[1], to[0] - from[0]), 0]}
    >
      <Block
        at={[0, 0.95, 0]}
        size={[long, 0.07, 0.08]}
        color={DARK}
        round={0.03}
      />
      <Block
        at={[0, 0.06, 0]}
        size={[long, 0.12, 0.07]}
        color={GREEN}
        round={0.01}
      />
      {Array.from({ length: count + 1 }, (_, index) => (
        <Rod
          key={index}
          at={[-long / 2 + (index * long) / count, 0.5, 0]}
          radius={index % count ? 0.018 : 0.045}
          height={index % count ? 0.86 : 1.04}
          color={index % count ? CREAM : DARK}
          sides={8}
        />
      ))}
    </group>
  )
}

/** Glass on a wooden stand, with whatever is in it standing at `top`. */
export const CASE_TOP = 0.72
export function Case({
  width,
  depth,
  high = 0.85,
  color = DARK,
}: {
  width: number
  depth: number
  high?: number
  color?: string
}) {
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => [x, z] as const))
  return (
    <>
      <Block
        at={[0, CASE_TOP / 2 - 0.02, 0]}
        size={[width - 0.12, CASE_TOP - 0.04, depth - 0.12]}
        color={GREEN}
      />
      <Block
        at={[0, CASE_TOP - 0.03, 0]}
        size={[width, 0.06, depth]}
        color={color}
        scan="oak"
        round={0.014}
      />
      {corners.map(([x, z]) => (
        <Block
          key={`${x}${z}`}
          at={[
            x * (width / 2 - 0.025),
            CASE_TOP + high / 2,
            z * (depth / 2 - 0.025),
          ]}
          size={[0.035, high, 0.035]}
          color={BRASS}
          metal={0.6}
          rough={0.4}
          round={0.006}
        />
      ))}
      {[-1, 1].flatMap((side) => [
        <Block
          key={`x${side}`}
          at={[0, CASE_TOP + high, side * (depth / 2 - 0.025)]}
          size={[width, 0.035, 0.035]}
          color={BRASS}
          metal={0.6}
          rough={0.4}
          round={0.006}
        />,
        <Block
          key={`z${side}`}
          at={[side * (width / 2 - 0.025), CASE_TOP + high, 0]}
          size={[0.035, 0.035, depth]}
          color={BRASS}
          metal={0.6}
          rough={0.4}
          round={0.006}
        />,
      ])}
    </>
  )
}

/** The panes of a case. Drawn last and on its own, because it is see-through. */
export const Panes = ({
  at: [x, z],
  width,
  depth,
  high = 0.85,
}: {
  at: [number, number]
  width: number
  depth: number
  high?: number
}) => (
  <mesh position={[x, CASE_TOP + high / 2, z]} renderOrder={2}>
    <boxGeometry args={[width - 0.03, high, depth - 0.03]} />
    <meshStandardMaterial
      color="#dff0ee"
      transparent
      opacity={0.13}
      roughness={0.08}
      depthWrite={false}
    />
  </mesh>
)
