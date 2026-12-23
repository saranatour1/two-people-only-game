import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, DoubleSide, MathUtils, PlaneGeometry } from 'three'
import type { Group } from 'three'
import type { WindowIs } from '../../../../convex/lib/air'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { Handle, Sash, WindowFrame, sashOf } from '../../world/window'
import { WINDOW } from './places'
import { handle } from './sound'

/** How far it leans in and swings round, in radians, and where the handle is. */
const POSITIONS = {
  closed: { leans: 0, swings: 0, handle: 0 },
  tilted: { leans: 0.13, swings: 0, handle: Math.PI },
  open: { leans: 0, swings: 1.62, handle: Math.PI / 2 },
} satisfies Record<WindowIs, unknown>
const { damp } = MathUtils

const WHITE = '#efece4'

/** Around the middle of the hole in the wall, with the room in front of it. */
export function LivingWindow({
  window: is,
  steam,
  fromOutside = false,
}: {
  window: WindowIs
  /** From 0 for clear glass to 1. */
  steam: number
  /** Without its sill and strap, which are in the room. */
  fromOutside?: boolean
}) {
  const { width, height } = WINDOW
  const sash = sashOf(width)
  const swing = useRef<Group>(null)
  const lean = useRef<Group>(null)
  const grip = useRef<Group>(null)
  const goal = POSITIONS[is]
  /** How much wind comes in, from 0 to 1. */
  const wind = useRef(0)

  const last = useRef(is)
  useEffect(() => {
    if (last.current === is) return
    last.current = is
    handle(is !== 'closed')
  }, [is])
  useFrame((_, delta) => {
    if (!swing.current || !lean.current || !grip.current) return
    const seconds = Math.min(delta, 0.1)
    // The handle first, and the last bit of closing waits for nothing.
    const turned = damp(grip.current.rotation.z, goal.handle, 14, seconds)
    grip.current.rotation.z = turned
    const ready = Math.abs(turned - goal.handle) < 0.5 || is === 'closed'
    if (ready) {
      swing.current.rotation.y = damp(
        swing.current.rotation.y,
        goal.swings,
        4,
        seconds,
      )
      lean.current.rotation.x = damp(
        lean.current.rotation.x,
        goal.leans,
        7,
        seconds,
      )
    }
    wind.current =
      swing.current.rotation.y / POSITIONS.open.swings +
      (lean.current.rotation.x / POSITIONS.tilted.leans) * 0.18
  })

  return (
    <group>
      <Baked>
        {!fromOutside && <WindowFrame width={width} height={height} />}
        {/* What stays in the wall when a half of it is open. */}
        {[
          [0, height / 2 - 0.02, width, 0.04],
          [0, -height / 2 + 0.02, width, 0.04],
          [-width / 2 + 0.02, 0, 0.04, height],
          [width / 2 - 0.02, 0, 0.04, height],
          [0, 0, 0.05, height],
        ].map(([across, up, wide, high]) => (
          <Block
            key={`${across} ${up}`}
            at={[across, up, -0.06]}
            size={[wide, high, 0.045]}
            color={WHITE}
            rough={0.35}
            round={0.004}
          />
        ))}
      </Baked>
      <group position={[-width / 4, -height / 2, 0]}>
        <Sash width={sash} height={height}>
          <Steam sash={sash} height={height} thick={steam} />
        </Sash>
      </group>
      {/* It swings on its outer edge, and leans in on its lower one. */}
      <group ref={swing} position={[width / 4 + sash / 2, -height / 2, 0]}>
        <group ref={lean} position={[-sash / 2, 0, 0]}>
          <Sash width={sash} height={height}>
            <Handle ref={grip} sash={sash} height={height} />
            <Steam sash={sash} height={height} thick={steam} />
          </Sash>
        </group>
      </group>
      <Curtain wind={wind} />
    </group>
  )
}

/** Drops ran down through it. The same on every computer. */
function drawSteam() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const brush = canvas.getContext('2d')!
  const fog = brush.createLinearGradient(0, 0, 0, 256)
  fog.addColorStop(0, '#6d6d6d')
  fog.addColorStop(0.45, '#b0b0b0')
  fog.addColorStop(1, '#f4f4f4')
  brush.fillStyle = fog
  brush.fillRect(0, 0, 128, 256)
  brush.strokeStyle = '#2b2b2b'
  brush.lineCap = 'round'
  for (let index = 0; index < 9; index++) {
    const across = 8 + ((index * 47) % 112)
    const from = 70 + ((index * 83) % 110)
    brush.lineWidth = 1.5 + (index % 3) * 0.8
    brush.beginPath()
    brush.moveTo(across, from)
    brush.quadraticCurveTo(across + 3, from + 30, across, 256)
    brush.stroke()
  }
  return new CanvasTexture(canvas)
}

/** Nobody opened a window for a long time. */
function Steam({
  sash,
  height,
  thick,
}: {
  sash: number
  height: number
  thick: number
}) {
  const drops = useMemo(drawSteam, [])
  useEffect(() => () => drops.dispose(), [drops])
  return (
    <mesh position={[0, height / 2, 0.012]} visible={thick > 0.01}>
      <planeGeometry args={[sash - 0.13, height - 0.13]} />
      <meshStandardMaterial
        color="#f3f6f6"
        alphaMap={drops}
        transparent
        opacity={thick * 0.85}
        depthWrite={false}
        roughness={0.9}
      />
    </mesh>
  )
}

/** Its width in folds, its length, and how many points each has. */
const CLOTH = { width: 0.5, height: 1.62, across: 28, down: 12 }

/** Thin, on the side that stays closed, and the first to notice a draught. */
function Curtain({ wind }: { wind: { current: number } }) {
  const { width, height, across, down } = CLOTH
  const cloth = useMemo(() => {
    const plane = new PlaneGeometry(width, height, across, down)
    plane.translate(0, -height / 2, 0)
    return plane
  }, [width, height, across, down])
  useEffect(() => () => cloth.dispose(), [cloth])
  const seconds = useRef(0)
  const blown = useRef(0)
  const hangs = useRef(false)
  useFrame((_, delta) => {
    seconds.current += Math.min(delta, 0.1)
    blown.current = damp(blown.current, wind.current, 2.2, Math.min(delta, 0.1))
    const { position } = cloth.attributes
    // It hangs still behind a closed window.
    const blows = blown.current < 0.001 ? 0 : blown.current
    if (!blows && hangs.current) return
    hangs.current = !blows
    const gust =
      0.62 +
      Math.sin(seconds.current * 1.3) * 0.24 +
      Math.sin(seconds.current * 2.9) * 0.14
    for (let index = 0; index < position.count; index++) {
      const side = (index % (across + 1)) / across
      const low = Math.floor(index / (across + 1)) / down
      const fold = Math.sin(side * Math.PI * 9) * 0.022
      const wave =
        Math.sin(low * 5 - seconds.current * 3.4 + side * 1.4) * 0.05 * low
      position.setXYZ(
        index,
        (side - 0.5) * width * (1 + blows * low * 0.35) +
          blows * gust * low * low * 0.12,
        -low * height * (1 - blows * gust * low * 0.1),
        fold + blows * (gust * low ** 1.6 * 0.55 + wave),
      )
    }
    position.needsUpdate = true
    cloth.computeVertexNormals()
  })
  return (
    <group position={[-WINDOW.width / 2 + 0.2, 0.86, 0.15]}>
      <Rod
        at={[0.7, 0.012, 0]}
        radius={0.01}
        height={1.95}
        rotation={[0, 0, Math.PI / 2]}
        color="#8f7a4e"
        metal={0.9}
        rough={0.35}
      />
      <mesh geometry={cloth} receiveShadow>
        <meshStandardMaterial
          color="#fbf8f0"
          side={DoubleSide}
          // One layer, so nothing behind it has to be drawn first.
          forceSinglePass
          transparent
          opacity={0.72}
          depthWrite={false}
          roughness={0.95}
        />
      </mesh>
    </group>
  )
}
