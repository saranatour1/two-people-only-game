import { useFrame } from '@react-three/fiber'
import { Suspense, useMemo, useRef, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { DRINKS, DRINK_IDS, MENU, PUB } from '../../../../convex/lib/drinks'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Shutter } from '../../world/shutter'
import { walker } from '../../world/walker'
import { BARRELS, FRONT } from './places'
import { BeerBottle, WineBottle } from './things'

const HANNES: Look = {
  ...inOriginalColors('honey', 'apron'),
  top: 'white',
  bottom: 'navy',
  glasses: 'round',
  width: 2,
}
/** Every body costs time to draw, so he waits until you come close. */
const HOST_APPEARS_WITHIN_M = 45
const VANISH = 55
const GREETS = 7

const { width: W, depth: D } = FRONT
const TALL = 2.9
const COUNTER = 1.02
/** He stands on a step, or he could not look over the counter. */
const HOST_STEP_HEIGHT_M = 0.62
const GREEN = '#28473a'
const OAK = '#9a6b3f'
const DARK = '#4a2f1d'
/** How far the house has sunk on one side, in radians. */
const HOUSE_TILT = 0.035

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
function paint(
  width: number,
  height: number,
  draw: (pen: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** The pub in the lane: a counter with a roof, and barrels to stand at. */
export default function Pub({ isOpen }: { isOpen: boolean }) {
  const [near, setNear] = useState(false)
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.4
    const away = Math.hypot(walker.x - PUB.x, walker.z - PUB.z)
    setNear((was) => away < (was ? VANISH : HOST_APPEARS_WITHIN_M))
  })
  return (
    <group position={[PUB.x, 0, PUB.z]} rotation={[0, PUB.turn, 0]}>
      <Baked>
        <Shell />
        {BARRELS.map((at) => (
          <Barrel key={at.x} {...at} />
        ))}
      </Baked>
      <Lettering />
      {!isOpen && (
        <Shutter width={W - 0.36} from={COUNTER + 0.06} to={2.6} z={0.27} />
      )}
      {near && isOpen && (
        <Suspense>
          <Host />
        </Suspense>
      )}
    </group>
  )
}

function Shell() {
  return (
    <>
      <Block at={[0, 0.05, -D / 2]} size={[W, 0.1, D]} color="#77787a" />
      <Block
        at={[0, TALL / 2, -D + 0.05]}
        size={[W, TALL, 0.1]}
        color={OAK}
        scan="oak"
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[side * (W / 2 - 0.05), TALL / 2, -D / 2]}
            size={[0.1, TALL, D]}
            color={GREEN}
            rough={0.6}
          />
          <Block
            at={[side * (W / 2 - 0.09), TALL / 2, 0]}
            size={[0.18, TALL, 0.16]}
            color={DARK}
            scan="oak"
          />
        </group>
      ))}
      {/* The counter, with a tap on it. */}
      <Block
        at={[0, COUNTER / 2, 0]}
        size={[W - 0.36, COUNTER, 0.34]}
        color={GREEN}
        rough={0.5}
      />
      {[-1.1, -0.37, 0.37, 1.1].map((x) => (
        <Block
          key={x}
          at={[x, 0.52, 0.175]}
          size={[0.6, 0.72, 0.02]}
          color="#33594a"
          rough={0.5}
        />
      ))}
      <Block
        at={[0, COUNTER + 0.03, 0.05]}
        size={[W - 0.3, 0.06, 0.52]}
        color={DARK}
        scan="oak"
      />
      <group position={[0.85, COUNTER + 0.06, 0]}>
        <Rod
          at={[0, 0.17, 0]}
          radius={0.035}
          height={0.34}
          color="#d2a53c"
          metal={0.85}
          rough={0.25}
        />
        <Rod
          at={[0, 0.34, 0]}
          radius={0.04}
          height={0.34}
          rotation={[0, 0, Math.PI / 2]}
          color="#d2a53c"
          metal={0.85}
          rough={0.25}
        />
        {[-0.1, 0.1].map((x) => (
          <group key={x}>
            <Rod
              at={[x, 0.27, 0.06]}
              radius={0.01}
              height={0.1}
              color="#d2a53c"
              metal={0.85}
              rough={0.25}
            />
            <Rod
              at={[x, 0.46, 0]}
              radius={0.014}
              height={0.16}
              color="#f4efe4"
            />
          </group>
        ))}
      </group>
      {/* Bottles on two boards behind him. */}
      {[1.55, 2.02].map((y, board) => (
        <group key={y}>
          <Block
            at={[0, y, -D + 0.2]}
            size={[W - 0.4, 0.04, 0.22]}
            color={DARK}
            scan="oak"
          />
          {Array.from({ length: 11 }, (_, index) => (
            <group
              key={index}
              position={[(index - 5) * 0.26, y + 0.02, -D + 0.2]}
            >
              {(index + board) % 3 ? <BeerBottle /> : <WineBottle />}
            </group>
          ))}
        </group>
      ))}
      {/* The roof hangs over to one side. */}
      <group position={[0, TALL, 0]} rotation={[0, 0, HOUSE_TILT]}>
        <Block
          at={[0, 0.08, -D / 2 + 0.3]}
          size={[W + 0.3, 0.14, D + 0.7]}
          color="#7c3527"
          rough={0.85}
        />
      </group>
      <Block
        at={[0, 2.52, -0.1]}
        size={[W - 0.5, 0.04, 0.1]}
        color="#ffdf9e"
        glow={1.6}
      />
    </>
  )
}

const Barrel = ({ x, z }: { x: number; z: number }) => (
  <group position={[x, 0, z]}>
    <Rod at={[0, 0.22, 0]} radius={0.23} top={0.29} height={0.44} color={OAK} />
    <Rod at={[0, 0.66, 0]} radius={0.29} top={0.23} height={0.44} color={OAK} />
    {[0.1, 0.36, 0.54, 0.79].map((y) => (
      <Rod
        key={y}
        at={[0, y, 0]}
        radius={0.3 - Math.abs(y - 0.44) * 0.12}
        height={0.04}
        color="#3b3f41"
        metal={0.6}
        rough={0.5}
      />
    ))}
    <Rod at={[0, 0.9, 0]} radius={0.33} height={0.04} color={DARK} />
    <Rod
      at={[0.08, 0.95, 0.05]}
      radius={0.03}
      top={0.036}
      height={0.07}
      color="#e2a02c"
      rough={0.15}
    />
    <Ball
      at={[0.08, 0.99, 0.05]}
      size={[0.036, 0.012, 0.036]}
      color="#fffaf0"
    />
  </group>
)

/** The name over the counter, not quite level, and what it costs. */
function Lettering() {
  const [name, menu] = useMemo(
    () => [
      paint(1024, 144, (pen) => {
        pen.fillStyle = GREEN
        pen.fillRect(0, 0, 1024, 144)
        pen.fillStyle = '#f3dfae'
        pen.textAlign = 'center'
        pen.textBaseline = 'middle'
        pen.font = `800 92px ${FONT}`
        pen.fillText(PUB.name, 512, 76, 960)
      }),
      paint(512, 320, (pen) => {
        pen.fillStyle = '#1d2221'
        pen.fillRect(0, 0, 512, 320)
        pen.fillStyle = '#fff6e2'
        pen.textBaseline = 'middle'
        pen.font = `600 52px ${FONT}`
        DRINK_IDS.forEach((id, index) => {
          const y = 72 + index * 88
          pen.textAlign = 'left'
          pen.fillText(GERMAN[id], 36, y, 320)
          pen.textAlign = 'right'
          pen.fillText(`${MENU[id].price} €`, 476, y)
        })
      }),
    ],
    [],
  )
  return (
    <>
      <group position={[0, 2.72, 0.14]} rotation={[0, 0, HOUSE_TILT]}>
        <Block at={[0, 0, 0]} size={[W, 0.5, 0.08]} color={GREEN} rough={0.5} />
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[W - 0.2, 0.45]} />
          <meshStandardMaterial
            map={name}
            emissiveMap={name}
            emissive="#ffffff"
            emissiveIntensity={0.35}
            roughness={0.5}
          />
        </mesh>
      </group>
      <mesh position={[-0.85, COUNTER + 0.27, 0.12]} rotation={[-0.18, 0, 0]}>
        <planeGeometry args={[0.64, 0.4]} />
        <meshStandardMaterial map={menu} roughness={0.8} />
      </mesh>
    </>
  )
}
const GERMAN: Record<keyof typeof DRINKS, string> = {
  beer: 'Pils',
  wine: 'Rotwein',
  schnapps: 'Korn',
}

const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** Waves when you walk up, and looks at you as long as you are there. */
function Host() {
  const greeted = useRef(0)
  const here = useRef(false)
  return (
    <group position={[0, HOST_STEP_HEIGHT_M, 0]}>
      <Person
        look={HANNES}
        carrying={null}
        motion={() => {
          const to = { x: walker.x - PUB.x, z: walker.z - PUB.z }
          const away = Math.hypot(to.x, to.z)
          if (away < GREETS && !here.current) greeted.current++
          here.current = away < (here.current ? GREETS + 3 : GREETS)
          const toYou = wrapped(Math.atan2(to.x, to.z) - PUB.turn)
          return {
            x: 0.1,
            z: -0.75,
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
