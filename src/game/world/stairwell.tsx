import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { Color, MeshBasicMaterial } from 'three'
import { surname } from '../surname'
import type { Landing } from '../types'
import { daylight } from './daylight'
import { ClosedBox } from './items'
import { HALL, LANDING, DOOR_TO_MAILBOX_M, STAIRS, doorX } from './levels'
import { Block, Floor, Rod } from './parts'
import { sign } from './textures'

const FLATS = [0, 1, 2, 3]

export function Stairwell({
  landing,
  petName,
  post,
}: {
  landing: Landing
  petName: string
  /** Whether something is in your mailbox. */
  post: boolean
}) {
  return (
    <group>
      <Floor
        at={[-0.41, 0, -0.01]}
        size={[9.02, 4.42]}
        scan="stone"
        color="#c4beb2"
      />
      <Floor at={[5, 0, 1.15]} size={[1.8, 2.1]} scan="stone" color="#c4beb2" />
      <Block at={[-0.4, -0.215, 0]} size={[9, 0.24, 4.4]} color="#8d897f" />
      <Block at={[5, -0.215, 1.15]} size={[1.8, 0.24, 2.1]} color="#8d897f" />
      {/* Washable green to shoulder height, white above. */}
      <Block
        at={[-0.5, 0.65, -2.28]}
        size={[9.2, 1.3, 0.16]}
        color="#b9c4a6"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[-0.5, 2, -2.28]}
        size={[9.2, 1.4, 0.16]}
        color="#f1ebdf"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[-4.98, 0.65, 0]}
        size={[0.16, 1.3, 4.56]}
        color="#b9c4a6"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[-4.98, 2, 0]}
        size={[0.16, 1.4, 4.56]}
        color="#f1ebdf"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[-0.5, 1.31, -2.19]}
        size={[9.2, 0.03, 0.02]}
        color="#4d6259"
        round={0.004}
      />
      <Block
        at={[-4.89, 1.31, 0]}
        size={[0.02, 0.03, 4.56]}
        color="#4d6259"
        round={0.004}
      />

      {FLATS.map((flat) => {
        const home = landing.flats.find((one) => one.flat === flat)
        const mine = flat === landing.myFlat
        return (
          <Door
            key={flat}
            x={doorX(flat)}
            plate={
              !home ? null : mine ? petName : surname(landing.building, flat)
            }
            mine={mine}
            lit={home?.lit ?? false}
            box={home?.boxOnMat ?? false}
            post={mine && post}
          />
        )
      })}

      <WayOut />
      <Rod
        at={[4.12, 0.95, -1.1]}
        radius={0.03}
        height={2.3}
        rotation={[Math.PI / 2, 0, 0]}
        color="#d8b88c"
        scan="oak"
      />
      {Array.from({ length: 15 }, (_, index) => (
        <Rod
          key={index}
          at={[4.12, 0.47, 0 - index * 0.155]}
          radius={0.009}
          height={0.94}
          color="#26292a"
          sides={8}
        />
      ))}
      <mesh position={[-4.88, 1.75, 0.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.8, 0.2]} />
        <meshStandardMaterial map={sign('Bitte leise')} />
      </mesh>
      <Rod
        at={[0.2, 2.45, -1.6]}
        radius={0.2}
        top={0.24}
        height={0.1}
        color="#fff3dc"
        glow={0.7}
      />
      <pointLight
        position={[0.2, 2.2, -0.6]}
        color="#ffd9a0"
        intensity={9}
        distance={9}
      />
      {/* A bicycle would not survive the rules, but an umbrella does. */}
      <Rod
        at={[-4.6, 0.28, -1.9]}
        radius={0.13}
        height={0.55}
        color="#4d6259"
        metal={0.3}
      />
      <Rod
        at={[-4.58, 0.6, -1.88]}
        radius={0.03}
        height={0.7}
        color="#7a3b2e"
      />
    </group>
  )
}

/** How far the walls of the hall reach down, below its floor. */
const HALL_WALLS_DOWN_TO = HALL.floor - 0.12
const GREEN = {
  color: '#b9c4a6',
  scan: 'plaster',
  round: 0.004,
} as const
const WHITE = { color: '#f1ebdf', scan: 'plaster', round: 0.004 } as const
const STONE = { color: '#c4beb2', scan: 'stone' } as const
/** The top of the walls, as on the landing. */
const WALLS_TOP_Y = 2.7

/** From the landing down to the hall, and the front door to the street. */
function WayOut() {
  const { x, width, steps, rise, tread } = STAIRS
  const foot = -(steps - 0.5) * tread
  const side = LANDING.right - 0.04
  const middle = (LANDING.back + HALL.back) / 2
  const long = LANDING.back - HALL.back
  // Green to shoulder height, seen from the hall.
  const line = HALL.floor + 1.3
  return (
    <group>
      {/* Solid down to the floor, because you see them from the side. */}
      {Array.from({ length: steps }, (_, index) => {
        const top = -index * rise - 0.005
        return (
          <Block
            key={index}
            at={[x, (top + HALL_WALLS_DOWN_TO) / 2, -index * tread]}
            size={[width - 0.1, top - HALL_WALLS_DOWN_TO, tread + 0.02]}
            {...STONE}
            round={0.012}
          />
        )
      })}
      <Block
        at={[x, (HALL.floor + HALL_WALLS_DOWN_TO) / 2, (foot + HALL.back) / 2]}
        size={[width, HALL.floor - HALL_WALLS_DOWN_TO, foot - HALL.back]}
        {...STONE}
        round={0.004}
      />
      {/* Beside the stairs, up to the landing. */}
      <Block
        at={[side, (HALL_WALLS_DOWN_TO - 0.33) / 2, -1.05]}
        size={[0.08, -0.33 - HALL_WALLS_DOWN_TO, 2.3]}
        {...GREEN}
      />
      {/* Beside the hall, and behind it. */}
      {(
        [
          [HALL_WALLS_DOWN_TO, line, GREEN],
          [line, WALLS_TOP_Y, WHITE],
        ] as const
      ).map(([from, to, paint]) => (
        <group key={from} position={[0, (from + to) / 2, 0]}>
          <Block
            at={[side, 0, middle - 0.08]}
            size={[0.08, to - from, long]}
            {...paint}
          />
          <Block
            at={[x, 0, HALL.back - 0.08]}
            size={[width + 0.08, to - from, 0.16]}
            {...paint}
          />
        </group>
      ))}
      <Block
        at={[side + 0.05, line, middle]}
        size={[0.02, 0.03, long]}
        color="#4d6259"
        round={0.004}
      />
      <Block
        at={[x, line, HALL.back + 0.01]}
        size={[width, 0.03, 0.02]}
        color="#4d6259"
        round={0.004}
      />
      <group position={[HALL.door.x, HALL.floor, HALL.back]}>
        <FrontDoor />
        <mesh position={[0, 2.62, 0.015]}>
          <planeGeometry args={[0.9, 0.225]} />
          <meshStandardMaterial map={sign('Ausgang', '#ffffff', '#3d7a52')} />
        </mesh>
      </group>
    </group>
  )
}

const DAY = new Color('#dfeaf0')
const NIGHT = new Color('#27324d')

/** Painted wood with a pane on top, which shows whether it is light outside. */
function FrontDoor() {
  const pane = useMemo(() => new MeshBasicMaterial({ toneMapped: false }), [])
  useFrame(() => void pane.color.lerpColors(DAY, NIGHT, daylight().dark))
  const wood = { color: '#5b3a26', rough: 0.5, round: 0.008 }
  const brass = { color: '#c9a45c', metal: 0.8, rough: 0.3 }
  return (
    <>
      {[-0.56, 0.56].map((edge) => (
        <Block
          key={edge}
          at={[edge, 1.22, 0.04]}
          size={[0.1, 2.44, 0.14]}
          color="#f1efe8"
          rough={0.45}
        />
      ))}
      {[2.09, 2.43].map((up) => (
        <Block
          key={up}
          at={[0, up, 0.04]}
          size={[1.2, 0.08, 0.14]}
          color="#f1efe8"
          rough={0.45}
        />
      ))}
      <Block at={[0, 1.03, 0.03]} size={[1.02, 2.05, 0.06]} {...wood} />
      {/* The panel below, and the panes in the door and over it. */}
      <Block at={[0, 0.5, 0.065]} size={[0.7, 0.62, 0.02]} {...wood} />
      <mesh position={[0, 1.42, 0.062]} material={pane}>
        <planeGeometry args={[0.66, 0.9]} />
      </mesh>
      <mesh position={[0, 2.26, 0.04]} material={pane}>
        <planeGeometry args={[1.02, 0.26]} />
      </mesh>
      <Block at={[0, 1.42, 0.065]} size={[0.035, 0.9, 0.02]} {...wood} />
      <Block at={[0, 1.42, 0.065]} size={[0.66, 0.035, 0.02]} {...wood} />
      <Block at={[0.43, 1.05, 0.075]} size={[0.04, 0.2, 0.02]} {...brass} />
      <Rod
        at={[0.38, 1.08, 0.11]}
        radius={0.012}
        height={0.13}
        rotation={[0, 0, Math.PI / 2]}
        {...brass}
      />
      <Block
        at={[0, 0.012, 0.42]}
        size={[0.95, 0.02, 0.5]}
        color="#5d5a54"
        scan="teddy"
        round={0.006}
      />
    </>
  )
}

function Door({
  x,
  plate,
  mine,
  lit,
  box,
  post,
}: {
  x: number
  plate: string | null
  mine: boolean
  lit: boolean
  box: boolean
  post: boolean
}) {
  return (
    <group position={[x, 0, -2.18]}>
      <Block
        at={[0, 1.02, 0]}
        size={[0.92, 2.04, 0.06]}
        color={mine ? '#1b6268' : plate ? '#efede6' : '#c9c6bd'}
        rough={0.45}
        round={0.008}
      />
      {[-0.5, 0.5].map((edge) => (
        <Block
          key={edge}
          at={[edge, 1.05, 0.02]}
          size={[0.09, 2.12, 0.12]}
          color="#f1efe8"
          rough={0.45}
        />
      ))}
      <Block
        at={[0, 2.12, 0.02]}
        size={[1.09, 0.09, 0.12]}
        color="#f1efe8"
        rough={0.45}
      />
      <Rod
        at={[0.36, 1.05, 0.05]}
        radius={0.03}
        height={0.05}
        rotation={[Math.PI / 2, 0, 0]}
        color="#b9bdbd"
        metal={0.8}
        rough={0.3}
      />
      <Rod
        at={[0, 1.5, 0.035]}
        radius={0.014}
        height={0.02}
        rotation={[Math.PI / 2, 0, 0]}
        color="#333333"
      />
      {/* Light under the door: someone is in. */}
      <mesh position={[0, 0.012, 0.18]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.86, 0.26]} />
        <meshBasicMaterial
          color="#ffd48a"
          transparent
          opacity={lit ? 0.85 : 0}
          toneMapped={false}
        />
      </mesh>
      <group position={[0.76, 1.4, 0]}>
        <Block
          at={[0, 0, 0]}
          size={[0.1, 0.16, 0.03]}
          color="#b9bdbd"
          metal={0.7}
          rough={0.35}
        />
        <Rod
          at={[0, -0.02, 0.02]}
          radius={0.022}
          height={0.02}
          rotation={[Math.PI / 2, 0, 0]}
          color="#f4f1ea"
        />
      </group>
      <Mailbox color={mine ? '#1b6268' : '#c9c6bd'} post={post} />
      {plate && (
        <mesh position={[0, 1.72, 0.034]}>
          <planeGeometry args={[0.8, 0.2]} />
          <meshStandardMaterial map={sign(plate)} />
        </mesh>
      )}
      <Block
        at={[0, 0.012, 0.62]}
        size={[0.78, 0.02, 0.46]}
        color={plate ? '#8a6b48' : '#9b978e'}
        scan="teddy"
        round={0.006}
      />
      {box && (
        <group position={[0, 0.02, 0.62]} rotation={[0, 0.3, 0]}>
          <ClosedBox size={0.38} />
        </group>
      )}
    </group>
  )
}

function Mailbox({ color, post }: { color: string; post: boolean }) {
  return (
    <group position={[DOOR_TO_MAILBOX_M, 1.05, 0]}>
      <Block
        at={[0, 0, 0.05]}
        size={[0.36, 0.28, 0.12]}
        color={color}
        metal={0.25}
        rough={0.4}
        round={0.015}
      />
      <Block
        at={[0, 0.08, 0.112]}
        size={[0.27, 0.035, 0.012]}
        color="#1d2021"
        round={0.004}
      />
      <Rod
        at={[0.1, -0.07, 0.112]}
        radius={0.014}
        height={0.012}
        rotation={[Math.PI / 2, 0, 0]}
        color="#d8dada"
        metal={0.8}
      />
      {/* Halfway in, so that it can be seen from the stairs. */}
      {post && (
        <group position={[0.01, 0.12, 0.16]} rotation={[-0.5, 0, 0.06]}>
          <Block
            at={[0, 0.03, 0]}
            size={[0.25, 0.19, 0.01]}
            color="#fbf8ef"
            round={0.003}
          />
          <Block
            at={[0.085, 0.09, 0.007]}
            size={[0.045, 0.05, 0.004]}
            color="#9a5fb0"
            round={0.001}
          />
        </group>
      )}
    </group>
  )
}
