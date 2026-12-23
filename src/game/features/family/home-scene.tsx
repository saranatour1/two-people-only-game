import { Html } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Group } from 'three'
import type { Age } from '../../../../convex/lib/family'
import { FLAT_LEVEL } from '../../world/levels'
import type { Block as Solid } from '../../world/levels'
import { Ball, Block } from '../../world/parts'
import { walker } from '../../world/walker'
import { Bubble } from '../people/bubble'
import type { Speech } from '../people/folk'
import { ChildBody, HEIGHTS } from './child-body'
import {
  BED,
  SULKS_AT,
  arrivedAt,
  childSpot,
  placeAt,
  walkOn,
} from './child-life'

export type ChildLook = {
  name: string
  color: string
  age: Age
  sulks: boolean
  /** It wants something, and is thinking about it hard. */
  wants: boolean
}

/** What a family adds to the flat. */
export default function HomeScene({
  child,
  hasBed,
  speech,
  others,
  certificate,
}: {
  child: ChildLook | null
  /** It is there before the child is. */
  hasBed: boolean
  speech: Speech | null
  /** What other features put in the way. */
  others: ReadonlyArray<Solid>
  /** Who is married, and since when. */
  certificate: { names: string; on: string } | null
}) {
  return (
    <>
      {certificate && <Certificate {...certificate} />}
      {hasBed && <Bed color={child?.color ?? '#efe9dc'} />}
      {child && <Child look={child} speech={speech} others={others} />}
    </>
  )
}

/** It stops for you when you are this close, but not all day. */
const POLITE = 1.25
const PATIENCE = 12

function Child({
  look,
  speech,
  others,
}: {
  look: ChildLook
  speech: Speech | null
  others: ReadonlyArray<Solid>
}) {
  const over = useRef<Group>(null)
  const floor = useMemo(
    () => ({ ...FLAT_LEVEL, blocks: [...FLAT_LEVEL.blocks, BED, ...others] }),
    [others],
  )
  const goal = () => (look.sulks ? SULKS_AT : placeAt(Date.now() / 1000))
  const walk = useRef(arrivedAt(goal()))
  const waited = useRef(0)
  const motion = (seconds: number) => {
    const now = walk.current
    const isNear = Math.hypot(now.x - walker.x, now.z - walker.z) < POLITE
    waited.current = isNear ? waited.current + seconds : 0
    const waits = speech !== null || (isNear && waited.current < PATIENCE)
    if (waits) {
      now.walking = false
      now.turn = Math.atan2(walker.x - now.x, walker.z - now.z)
    } else walkOn(now, goal(), seconds, floor)
    childSpot.x = now.x
    childSpot.z = now.z
    over.current?.position.set(now.x, 0, now.z)
    return {
      ...now,
      does: waits || now.walking || look.sulks ? null : now.goal.does,
      sulks: look.sulks,
    }
  }
  const top = HEIGHTS[look.age]
  return (
    <>
      <ChildBody color={look.color} age={look.age} motion={motion} />
      <group ref={over}>
        {speech && <Bubble speech={speech} y={top + 0.45} />}
        <Thought y={top + 0.3} shows={look.wants && !speech} />
      </group>
    </>
  )
}

/** Stays, and only hides, or it would jump each time it comes back. */
const Thought = ({ y, shows }: { y: number; shows: boolean }) => (
  <Html
    center
    position={[0, y, 0]}
    zIndexRange={[6, 6]}
    style={{ pointerEvents: 'none' }}
  >
    <span
      aria-hidden="true"
      hidden={!shows}
      className="grid size-7 [&[hidden]]:hidden place-items-center rounded-full bg-card text-base font-bold text-card-foreground shadow-md"
    >
      ?
    </span>
  </Html>
)

function Bed({ color }: { color: string }) {
  // Built lying along x, and then turned to stand along the sofa.
  const { x, z, w: d, d: w } = BED
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
      <Block at={[0, 0.16, 0]} size={[w, 0.16, d]} color="#c79a63" scan="oak" />
      <Block
        at={[w / 2 - 0.03, 0.32, 0]}
        size={[0.06, 0.5, d]}
        color="#c79a63"
        scan="oak"
      />
      <Block
        at={[-w / 2 + 0.03, 0.22, 0]}
        size={[0.06, 0.3, d]}
        color="#c79a63"
        scan="oak"
      />
      <Block
        at={[0, 0.29, 0]}
        size={[w - 0.14, 0.14, d - 0.06]}
        round={0.05}
        color="#f5f1e8"
        rough={0.95}
      />
      <Block
        at={[-0.17, 0.35, 0]}
        size={[w - 0.46, 0.09, d - 0.02]}
        round={0.04}
        color={color}
        rough={0.95}
      />
      <Block
        at={[0.52, 0.4, 0]}
        size={[0.28, 0.1, d - 0.24]}
        round={0.05}
        color="#ffffff"
        rough={0.95}
      />
      {/* It came with somebody of its own. */}
      <group position={[0.3, 0.44, 0.12]} rotation={[0, -0.9, 0]}>
        <Ball
          at={[0, 0.06, 0]}
          size={[0.07, 0.08, 0.06]}
          color="#a8743f"
          rough={1}
        />
        <Ball at={[0, 0.17, 0]} size={0.06} color="#a8743f" rough={1} />
        {[-1, 1].map((side) => (
          <Ball
            key={side}
            at={[side * 0.045, 0.22, 0]}
            size={0.022}
            color="#8a5c2e"
            rough={1}
          />
        ))}
      </group>
    </group>
  )
}

/** Where it hangs. */
const WALL = { x: -5.55, y: 1.8, z: -4.94 }

function Certificate({ names, on }: { names: string; on: string }) {
  const picture = useMemo(() => print(names, on), [names, on])
  return (
    <group position={[WALL.x, WALL.y, WALL.z]}>
      <Block
        at={[0, 0, 0]}
        size={[0.6, 0.78, 0.035]}
        color="#b8893d"
        metal={0.35}
        rough={0.4}
        round={0.01}
      />
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[0.52, 0.7]} />
        <meshStandardMaterial map={picture} roughness={0.8} />
      </mesh>
    </group>
  )
}

function print(names: string, on: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 416
  canvas.height = 560
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fbf7ec'
  pen.fillRect(0, 0, 416, 560)
  pen.strokeStyle = '#b8893d'
  pen.lineWidth = 6
  pen.strokeRect(20, 20, 376, 520)
  pen.fillStyle = '#2b2622'
  pen.textAlign = 'center'
  const write = (text: string, y: number, size: number) => {
    pen.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
    pen.fillText(text, 208, y, 340)
  }
  write('Eheurkunde', 100, 50)
  write(names, 390, 38)
  write(on, 440, 28)
  // Two rings, and a stamp that says it counts.
  pen.lineWidth = 13
  for (const x of [172, 244]) {
    pen.beginPath()
    pen.arc(x, 230, 56, 0, Math.PI * 2)
    pen.stroke()
  }
  pen.strokeStyle = pen.fillStyle = '#2f5da8'
  pen.lineWidth = 5
  pen.beginPath()
  pen.arc(330, 490, 34, 0, Math.PI * 2)
  pen.stroke()
  pen.font = '700 30px system-ui, sans-serif'
  pen.fillText('IV', 330, 501)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
