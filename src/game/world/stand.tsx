import { useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Texture } from 'three'
import { Block } from './parts'
import { Shutter } from './shutter'
import { STAND, STAND_STEP_M } from './stand-size'

export const STAND_COUNTER_M = 1.04
export type StandStyle = {
  paint: string
  dark: string
  stripe: string
  tile: string
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
export function painted(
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

const { width: W, depth: D } = STAND
const TALL = 3.14
const COUNTER = STAND_COUNTER_M

export function Stand({
  name: words,
  style,
  menu,
  isFreestanding = false,
}: {
  name: string
  style: StandStyle
  menu: ReadonlyArray<readonly [what: string, price: string]>
  isFreestanding?: boolean
}) {
  const { paint: main, dark, stripe, tile } = style
  const name = useMemo(
    () =>
      painted(1024, 160, (pen) => {
        pen.fillStyle = main
        pen.fillRect(0, 0, 1024, 160)
        pen.fillStyle = '#fff6e2'
        pen.textAlign = 'center'
        pen.textBaseline = 'middle'
        pen.font = `800 104px ${FONT}`
        pen.fillText(words, 512, 86, 960)
      }),
    [words, main],
  )
  const stripes = 13
  return (
    <>
      <Block at={[0, 0.06, -D / 2]} size={[W, 0.12, D]} color="#77787a" />
      <Block
        at={[0, STAND_STEP_M / 2 + 0.06, -0.95]}
        size={[W - 0.2, STAND_STEP_M, 1.4]}
        color="#8b8577"
      />
      <Block
        at={[0, TALL / 2, -D + 0.04]}
        size={[W, TALL, 0.08]}
        color="#efe8d8"
        rough={0.5}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[side * (W / 2 - 0.04), TALL / 2, -D / 2]}
            size={[0.08, TALL, D]}
            color={main}
            rough={0.5}
          />
          <Block
            at={[side * (W / 2 - 0.08), TALL / 2, -0.06]}
            size={[0.16, TALL, 0.14]}
            color={dark}
            rough={0.5}
          />
        </group>
      ))}
      <Block
        at={[0, TALL + 0.04, -D / 2 + 0.04]}
        size={[W + 0.16, 0.1, D + 0.2]}
        color={dark}
        rough={0.6}
      />
      <Block
        at={[0, COUNTER / 2, -0.06]}
        size={[W - 0.3, COUNTER, 0.36]}
        color={main}
        rough={0.35}
      />
      {Array.from({ length: 12 }, (_, index) => (
        <Block
          key={index}
          at={[(index - 5.5) * 0.29, 0.56, 0.124]}
          size={[0.27, 0.27, 0.012]}
          color={index % 2 ? tile : '#fff6e2'}
          rough={0.25}
          round={0.004}
        />
      ))}
      <Block
        at={[0, COUNTER + 0.02, 0]}
        size={[W - 0.24, 0.05, 0.6]}
        color="#c6cbcd"
        metal={0.85}
        rough={0.3}
      />
      <Block
        at={[0, 2.86, 0.06]}
        size={[W, 0.56, 0.12]}
        color={main}
        rough={0.5}
      />
      <mesh position={[0, 2.86, 0.125]}>
        <planeGeometry args={[W - 0.3, 0.54]} />
        <meshStandardMaterial
          map={name}
          emissiveMap={name}
          emissive="#ffffff"
          emissiveIntensity={0.35}
          roughness={0.5}
        />
      </mesh>
      {Array.from({ length: stripes }, (_, index) => {
        const width = W / stripes
        const x = (index + 0.5) * width - W / 2
        const color = index % 2 ? main : stripe
        return (
          <group key={index}>
            <Block
              at={[x, 2.5, 0.44]}
              size={[width, 0.025, 0.8]}
              tilt={0.2}
              color={color}
              rough={0.9}
              round={0.002}
            />
            <Block
              at={[x, 2.37, 0.83]}
              size={[width, 0.12, 0.02]}
              color={color}
              rough={0.9}
              round={0.002}
            />
          </group>
        )
      })}
      {isFreestanding && <Back name={name} style={style} />}
      <Menu lines={menu} dark={dark} />
      <Block
        at={[0, 2.62, -1.1]}
        size={[W - 0.6, 0.04, 0.1]}
        color="#ffe9c2"
        glow={1.6}
      />
    </>
  )
}

function Menu({
  lines,
  dark,
}: {
  lines: ReadonlyArray<readonly [what: string, price: string]>
  dark: string
}) {
  const board = useMemo(
    () =>
      painted(768, 384, (pen) => {
        pen.fillStyle = '#1d2221'
        pen.fillRect(0, 0, 768, 384)
        pen.textBaseline = 'middle'
        lines.forEach(([what, price], index) => {
          const y = 62 + index * 86
          pen.fillStyle = index === 3 ? '#f0c35a' : '#fff6e2'
          pen.font = `600 50px ${FONT}`
          pen.textAlign = 'left'
          pen.fillText(what, 40, y, 540)
          pen.textAlign = 'right'
          pen.fillText(price, 728, y)
        })
      }),
    [lines],
  )
  return (
    <group position={[0.85, 1.88, -D + 0.1]}>
      <Block at={[0, 0, 0]} size={[1.66, 0.84, 0.03]} color={dark} />
      <mesh position={[0, 0, 0.018]}>
        <planeGeometry args={[1.58, 0.79]} />
        <meshStandardMaterial
          map={board}
          emissiveMap={board}
          emissive="#ffffff"
          emissiveIntensity={0.5}
          roughness={0.5}
        />
      </mesh>
    </group>
  )
}

export const ClosedStand = () => (
  <Shutter width={W - 0.32} from={COUNTER + 0.045} to={2.6} z={0.1} />
)

const BOARDS = 13
function Back({ name, style }: { name: Texture; style: StandStyle }) {
  const width = W / BOARDS
  return (
    <group position={[0, 0, -D]} rotation={[0, Math.PI, 0]}>
      {Array.from({ length: BOARDS }, (_, index) => (
        <Block
          key={index}
          at={[(index + 0.5) * width - W / 2, TALL / 2, 0.015]}
          size={[width - 0.012, TALL, 0.05]}
          color={style.paint}
          rough={0.7}
          round={0.006}
        />
      ))}
      <Block at={[0, 0.16, 0.05]} size={[W, 0.32, 0.05]} color={style.dark} />
      <Block at={[0, 2.44, 0.05]} size={[W, 0.08, 0.05]} color={style.dark} />
      <mesh position={[0, 2.78, 0.046]}>
        <planeGeometry args={[W - 0.3, 0.54]} />
        <meshStandardMaterial
          map={name}
          emissiveMap={name}
          emissive="#ffffff"
          emissiveIntensity={0.35}
          roughness={0.5}
        />
      </mesh>
    </group>
  )
}

export function FarStand({ style }: { style: StandStyle }) {
  const shapes = [
    { at: [0, TALL / 2, -D / 2], size: [W, TALL, D], color: style.paint },
    { at: [0, 1.8, 0.01], size: [W - 0.32, 1.4, 0.02], color: '#8f8a80' },
    { at: [0, 2.44, 0.42], size: [W, 0.16, 0.82], color: style.stripe },
    {
      at: [0, TALL + 0.04, -D / 2],
      size: [W + 0.16, 0.1, D],
      color: style.dark,
    },
  ] as const
  return shapes.map(({ at, size, color }) => (
    <mesh key={color} position={at} castShadow receiveShadow>
      <boxGeometry args={[...size]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  ))
}
