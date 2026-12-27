import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
} from 'three'
import type { Group } from 'three'
import { LINE } from '../../../../convex/lib/racing'
import type { Colour } from '../../../../convex/lib/racing'
import { serverNow } from '../../clock'
import Car from '../driving/scene'
import { carInLot, carOfRacer } from './cars'
import { POSTS, arrowsFrom } from './course'
import type { Lap } from './course'

const ARROWS_SHOWN = 5
const LAMPS = 3
const LAMP_EVERY_MS = 1_000
const HIGH = 4.6
const BANNER = { high: 0.8, thick: 0.1 }
const MIDDLE = (POSTS.left + POSTS.right) / 2
const WIDE = POSTS.left - POSTS.right
const OFF = new Color('#3a1210')
const RED = new Color('#ff2a1c')
const GREEN = new Color('#35d45a')

function chequers(across: number, down: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#f4f1e6'
  pen.fillRect(0, 0, 64, 64)
  pen.fillStyle = '#1b1a1c'
  pen.fillRect(0, 0, 32, 32)
  pen.fillRect(32, 32, 32, 32)
  const picture = new CanvasTexture(canvas)
  picture.colorSpace = SRGBColorSpace
  picture.wrapS = picture.wrapT = RepeatWrapping
  picture.repeat.set(across, down)
  return picture
}

function arrowShape() {
  const shape = new Shape()
  shape.moveTo(0, 2.6)
  shape.lineTo(1.4, -0.4)
  shape.lineTo(1.4, -2.6)
  shape.lineTo(0, 0.4)
  shape.lineTo(-1.4, -2.6)
  shape.lineTo(-1.4, -0.4)
  shape.closePath()
  return shape
}

const onGround = { polygonOffset: true, polygonOffsetFactor: -4 } as const
const make = () => ({
  arrow: arrowShape(),
  yellow: new MeshBasicMaterial({
    color: '#f2b33d',
    side: DoubleSide,
    toneMapped: false,
    ...onGround,
  }),
  banner: new MeshStandardMaterial({ map: chequers(10, 0.9), roughness: 0.8 }),
  line: new MeshStandardMaterial({
    map: chequers(7, 1),
    roughness: 0.9,
    ...onGround,
  }),
  post: new MeshStandardMaterial({ color: '#d8382b', roughness: 0.5 }),
  box: new MeshStandardMaterial({ color: '#1b1a1c', roughness: 0.6 }),
  lamps: Array.from(
    { length: LAMPS },
    () => new MeshBasicMaterial({ color: OFF, toneMapped: false }),
  ),
})
let made: ReturnType<typeof make> | undefined

export type Racing = { id: string; colour: Colour }

export default function Race({
  mine,
  others,
  lot,
  lap,
  startsAt,
}: {
  mine: Colour | null
  others: ReadonlyArray<Racing>
  lot: ReadonlyArray<Colour>
  lap: () => Lap
  startsAt: number | null
}) {
  const parts = useMemo(() => (made ??= make()), [])
  return (
    <>
      <Gate parts={parts} startsAt={startsAt} />
      {lot.map((colour) => (
        <Car
          key={`lot-${colour}`}
          at={() => carInLot(colour)}
          driver={null}
          racer={colour}
          isTheirs
        />
      ))}
      {others.map(({ id, colour }) => (
        <Car
          key={id}
          at={() => carOfRacer(id) ?? carInLot(colour)}
          driver="other"
          racer={colour}
          isTheirs
        />
      ))}
      {mine && (
        <>
          <Car at={() => carOfRacer('you')!} driver="me" racer={mine} isHeard />
          <Arrows parts={parts} lap={lap} />
        </>
      )}
    </>
  )
}

function Gate({
  parts,
  startsAt,
}: {
  parts: NonNullable<typeof made>
  startsAt: number | null
}) {
  useFrame(() => {
    const left = startsAt === null ? Infinity : startsAt - serverNow()
    parts.lamps.forEach(({ color }, index) => {
      const isGreen = left <= 0 && left > -4_000
      const isRed = left > 0 && left <= (LAMPS - index) * LAMP_EVERY_MS
      color.copy(isGreen ? GREEN : isRed ? RED : OFF)
    })
  })
  return (
    <group position={[LINE.x, 0, LINE.z]} rotation={[0, LINE.turn, 0]}>
      {[POSTS.left, POSTS.right].map((x) => (
        <mesh
          key={x}
          position={[x, HIGH / 2, 0]}
          material={parts.post}
          castShadow
        >
          <cylinderGeometry args={[0.1, 0.12, HIGH, 14]} />
        </mesh>
      ))}
      <mesh
        position={[MIDDLE, HIGH - BANNER.high / 2, 0]}
        material={parts.banner}
        castShadow
      >
        <boxGeometry args={[WIDE, BANNER.high, BANNER.thick]} />
      </mesh>
      <mesh
        position={[0, HIGH - BANNER.high - 0.24, -0.02]}
        material={parts.box}
      >
        <boxGeometry args={[1.7, 0.48, 0.16]} />
      </mesh>
      {parts.lamps.map((lamp, index) => (
        <mesh
          key={lamp.uuid}
          position={[(1 - index) * 0.52, HIGH - BANNER.high - 0.24, -0.105]}
          rotation={[0, Math.PI, 0]}
          material={lamp}
        >
          <circleGeometry args={[0.18, 24]} />
        </mesh>
      ))}
      <mesh
        position={[0, 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={parts.line}
        receiveShadow
      >
        <planeGeometry args={[7, 1]} />
      </mesh>
    </group>
  )
}

function Arrows({
  parts,
  lap,
}: {
  parts: NonNullable<typeof made>
  lap: () => Lap
}) {
  const arrows = useRef<Array<Group | null>>([])
  useFrame(() => {
    const at = arrowsFrom(lap(), ARROWS_SHOWN)
    arrows.current.forEach((arrow, index) => {
      if (!arrow) return
      const pose = at.at(index)
      arrow.visible = pose !== undefined
      if (!pose) return
      arrow.position.set(pose.x, 0.05, pose.z)
      arrow.rotation.y = pose.turn
    })
  })
  return Array.from({ length: ARROWS_SHOWN }, (_, index) => (
    <group key={index} ref={(arrow) => void (arrows.current[index] = arrow)}>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        material={parts.yellow}
        renderOrder={3}
      >
        <shapeGeometry args={[parts.arrow]} />
      </mesh>
    </group>
  ))
}
