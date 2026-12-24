import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  CanvasTexture,
  MathUtils,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three'
import type { Group } from 'three'
import { isOpenAt } from '../../../convex/lib/hours'
import { serverNow } from '../clock'
import { SLIDING_SECONDS, slidingDoor } from '../sounds/doors'
import { play } from '../sounds/play'
import { isSomebodyAt } from '../world/bodies'
import { Baked } from '../world/baked'
import { Block } from '../world/parts'
import { walker } from '../world/walker'
import { SUPERMARKET_NAME } from './places'
import { DOORWAY, STORE_FRONT } from './storefront'

const MIDDLE = (DOORWAY.from + DOORWAY.to) / 2
const HALF = (DOORWAY.to - DOORWAY.from) / 2
/** The box over the doors with the motor in it. */
const MOTOR_BOX = { y: 2.36, tall: 0.2 }
/** A door, and how far it slides. A bit of it stays in the way, as they do. */
const SLIDING_DOOR = {
  wide: HALF / 2,
  tall: MOTOR_BOX.y - 0.03,
  slides: HALF / 2 - 0.1,
}
/** In front of the pane that shows the shop: what stands still, what slides. */
const FIXED_PANE_OUT = DOORWAY.out + 0.05
const SLIDING_PANE_OUT = DOORWAY.out + 0.12

const ALUMINIUM = { color: '#a3a9ad', metal: 0.55, rough: 0.38, round: 0.004 }
const RUBBER = { color: '#15171a', rough: 0.85, round: 0.002 }
const RED = '#c4161c'

/** Where the sensor looks, how far, and how the doors move, in seconds. */
const [x, z] = STORE_FRONT.at(MIDDLE, 1.6)
const SENSOR = { x, z, reach: 2.9 }
const OPENS_IN_S = 0.9
const STAYS_OPEN_S = 1.2
const CLOSES_IN_S = 1.7
/** How many metres away you still hear them. */
const DOORS_HEARD_WITHIN_M = 14

function slide(seconds: number) {
  const near =
    1 -
    Math.hypot(SENSOR.x - walker.x, SENSOR.z - walker.z) / DOORS_HEARD_WITHIN_M
  if (near > 0)
    play(slidingDoor, { volume: near, speed: SLIDING_SECONDS / seconds })
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function painted(
  width: number,
  height: number,
  paint: (pen: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')!
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  paint(pen)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** See-through from the front, and more of a mirror from the side. */
function clearGlass() {
  const glass = new MeshStandardMaterial({
    color: '#0c1412',
    roughness: 0.04,
    transparent: true,
    depthWrite: false,
  })
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float slant = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
      diffuseColor.a = mix( 0.13, 0.7, slant * slant * slant );
      #include <opaque_fragment>`,
    )
  }
  return glass
}

const sticker = (map: CanvasTexture) =>
  new MeshStandardMaterial({
    map,
    transparent: true,
    depthWrite: false,
    roughness: 0.8,
  })

const make = () => ({
  glass: clearGlass(),
  // Two rows of dots, so that nobody walks into a door that is shut.
  dots: sticker(
    painted(512, 256, (pen) => {
      pen.fillStyle = 'rgba(238, 242, 242, 0.8)'
      for (const y of [28, 228])
        for (let x = 16; x < 512; x += 32) {
          pen.beginPath()
          pen.arc(x, y, 9, 0, Math.PI * 2)
          pen.fill()
        }
    }),
  ),
  automatic: sticker(
    painted(256, 256, (pen) => {
      pen.fillStyle = '#ffffff'
      pen.beginPath()
      pen.arc(128, 128, 126, 0, Math.PI * 2)
      pen.fill()
      pen.fillStyle = '#1d6b43'
      pen.beginPath()
      pen.arc(128, 128, 114, 0, Math.PI * 2)
      pen.fill()
      pen.fillStyle = '#ffffff'
      pen.font = `700 34px ${FONT}`
      pen.fillText('Automatik', 128, 92, 200)
      pen.fillText('Tür', 128, 130)
      pen.font = `700 56px ${FONT}`
      pen.fillText('↔', 128, 178)
    }),
  ),
  poster: new MeshStandardMaterial({
    roughness: 0.7,
    map: painted(384, 544, (pen) => {
      pen.fillStyle = '#fbf7ec'
      pen.fillRect(0, 0, 384, 544)
      pen.fillStyle = RED
      pen.fillRect(0, 0, 384, 112)
      pen.fillStyle = '#ffffff'
      pen.font = `800 60px ${FONT}`
      pen.fillText('Angebot', 192, 60)
      const apple = (x: number, y: number) => {
        pen.fillStyle = '#b3241c'
        pen.beginPath()
        pen.arc(x - 20, y, 42, 0, Math.PI * 2)
        pen.arc(x + 20, y, 42, 0, Math.PI * 2)
        pen.fill()
        pen.strokeStyle = '#4b3420'
        pen.lineWidth = 8
        pen.beginPath()
        pen.moveTo(x, y - 30)
        pen.lineTo(x + 8, y - 62)
        pen.stroke()
      }
      apple(120, 262)
      apple(264, 262)
      apple(192, 232)
      pen.fillStyle = '#26302e'
      pen.font = `600 40px ${FONT}`
      pen.fillText('Äpfel, 1 kg', 192, 358)
      pen.fillStyle = RED
      pen.font = `900 104px ${FONT}`
      pen.fillText('1,99 €', 192, 452, 340)
    }),
  }),
  name: new MeshStandardMaterial({
    roughness: 0.5,
    map: painted(1024, 128, (pen) => {
      pen.fillStyle = RED
      pen.fillRect(0, 0, 1024, 128)
      pen.fillStyle = '#ffffff'
      pen.font = `800 88px ${FONT}`
      pen.fillText(SUPERMARKET_NAME, 512, 68)
    }),
  }),
})
type Finishes = ReturnType<typeof make>
let finishes: Finishes | undefined

/** Glass in an aluminium frame, standing on y = 0. */
function Framed({
  wide,
  tall,
  look,
  children,
}: {
  wide: number
  tall: number
  look: Finishes
  children?: ReactNode
}) {
  const line = 0.055
  return (
    <>
      <Baked>
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[(side * (wide - line)) / 2, tall / 2, 0]}
            size={[line, tall, 0.045]}
            {...ALUMINIUM}
          />
        ))}
        {/* The rail at the bottom is taller, for trolleys that bump into it. */}
        <Block at={[0, 0.06, 0]} size={[wide, 0.12, 0.045]} {...ALUMINIUM} />
        <Block
          at={[0, tall - line / 2, 0]}
          size={[wide, line, 0.045]}
          {...ALUMINIUM}
        />
      </Baked>
      <mesh position={[0, tall / 2, 0]} material={look.glass} renderOrder={2}>
        <planeGeometry args={[wide - line, tall - line]} />
      </mesh>
      {children}
    </>
  )
}

/** The way into the supermarket. Its doors open for whoever comes close, in opening hours. */
export function Entrance() {
  const look = useMemo(() => (finishes ??= make()), [])
  const leaves = useRef<Array<Group | null>>([])
  /** From shut at 0 to open at 1, and for how long nobody has been there. */
  const doors = useRef({ open: 0, alone: STAYS_OPEN_S })
  useFrame((_, delta) => {
    const now = doors.current
    const seconds = Math.min(delta, 0.1)
    const opened = now.alone < STAYS_OPEN_S
    const called =
      isSomebodyAt(SENSOR, SENSOR.reach) && isOpenAt('market', serverNow())
    now.alone = called ? 0 : now.alone + seconds
    const opens = now.alone < STAYS_OPEN_S
    if (opens !== opened) slide(opens ? OPENS_IN_S : CLOSES_IN_S)
    now.open = MathUtils.clamp(
      now.open + (opens ? seconds / OPENS_IN_S : -seconds / CLOSES_IN_S),
      0,
      1,
    )
    const far = MathUtils.smoothstep(now.open, 0, 1) * SLIDING_DOOR.slides
    leaves.current.forEach((leaf, index) => {
      if (leaf)
        leaf.position.x = (index ? 1 : -1) * (SLIDING_DOOR.wide / 2 + far)
    })
  })
  const over = MOTOR_BOX.y + MOTOR_BOX.tall
  return (
    <group
      position={STORE_FRONT.up(MIDDLE, 0, 0)}
      rotation={[0, STORE_FRONT.turn, 0]}
    >
      {[-1, 1].map((side, index) => (
        <group key={side}>
          <group
            position={[
              side * (HALF - SLIDING_DOOR.wide / 2),
              0,
              FIXED_PANE_OUT,
            ]}
          >
            <Framed wide={SLIDING_DOOR.wide} tall={MOTOR_BOX.y} look={look}>
              {side < 0 && (
                <mesh position={[0, 1.42, 0.012]} material={look.poster}>
                  <planeGeometry args={[0.6, 0.85]} />
                </mesh>
              )}
            </Framed>
          </group>
          <group
            ref={(leaf) => {
              leaves.current[index] = leaf
            }}
            position={[(side * SLIDING_DOOR.wide) / 2, 0.02, SLIDING_PANE_OUT]}
          >
            <Framed
              wide={SLIDING_DOOR.wide}
              tall={SLIDING_DOOR.tall}
              look={look}
            >
              <mesh
                position={[0, 1.25, 0.008]}
                material={look.dots}
                renderOrder={3}
              >
                <planeGeometry args={[SLIDING_DOOR.wide - 0.12, 0.62]} />
              </mesh>
              <mesh
                position={[-side * 0.36, 1.25, 0.01]}
                material={look.automatic}
                renderOrder={4}
              >
                <planeGeometry args={[0.2, 0.2]} />
              </mesh>
              {/* Where the two meet. */}
              <Block
                at={[
                  -side * (SLIDING_DOOR.wide / 2 - 0.004),
                  SLIDING_DOOR.tall / 2,
                  0,
                ]}
                size={[0.012, SLIDING_DOOR.tall, 0.05]}
                {...RUBBER}
              />
            </Framed>
          </group>
          <group position={[(side * HALF) / 2, over, FIXED_PANE_OUT]}>
            <mesh
              position={[0, (DOORWAY.tall - over) / 2, 0]}
              material={look.glass}
              renderOrder={2}
            >
              <planeGeometry args={[HALF, DOORWAY.tall - over]} />
            </mesh>
          </group>
        </group>
      ))}
      <Baked>
        {/* The outer posts. */}
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * (HALF + 0.04), DOORWAY.tall / 2, FIXED_PANE_OUT]}
            size={[0.08, DOORWAY.tall, 0.14]}
            {...ALUMINIUM}
          />
        ))}
        <Block
          at={[0, (over + DOORWAY.tall) / 2, FIXED_PANE_OUT]}
          size={[0.05, DOORWAY.tall - over, 0.05]}
          {...ALUMINIUM}
        />
        <Block
          at={[0, MOTOR_BOX.y + MOTOR_BOX.tall / 2, FIXED_PANE_OUT + 0.05]}
          size={[HALF * 2, MOTOR_BOX.tall, 0.2]}
          {...ALUMINIUM}
        />
        {/* The sensor that sees you coming. */}
        <Block
          at={[0, MOTOR_BOX.y + 0.09, FIXED_PANE_OUT + 0.175]}
          size={[0.26, 0.075, 0.06]}
          {...RUBBER}
        />
        <Block
          at={[0, DOORWAY.tall + 0.17, FIXED_PANE_OUT + 0.06]}
          size={[HALF * 2 + 0.3, 0.34, 0.24]}
          color={RED}
          rough={0.5}
          round={0.01}
        />
        {/* The rail in the floor, and a grate to knock the snow off your shoes. */}
        <Block
          at={[0, 0.01, SLIDING_PANE_OUT]}
          size={[HALF * 2, 0.02, 0.16]}
          {...ALUMINIUM}
        />
        <Block
          at={[0, 0.012, SLIDING_PANE_OUT + 0.72]}
          size={[SLIDING_DOOR.wide * 2, 0.024, 1.1]}
          {...RUBBER}
        />
      </Baked>
      <mesh
        position={[0, DOORWAY.tall + 0.17, FIXED_PANE_OUT + 0.183]}
        material={look.name}
      >
        <planeGeometry args={[2.4, 0.3]} />
      </mesh>
    </group>
  )
}
