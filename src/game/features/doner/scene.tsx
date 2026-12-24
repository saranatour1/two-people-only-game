import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { CanvasTexture, LatheGeometry, SRGBColorSpace, Vector2 } from 'three'
import type { Group } from 'three'
import {
  BREADS,
  EXTRA_PRICE,
  SHOPS,
  SHOP_IDS,
  idsOf,
} from '../../../../convex/lib/doner'
import type { ShopId } from '../../../../convex/lib/doner'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { serverNow } from '../../clock'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Shutter } from '../../world/shutter'
import { walker } from '../../world/walker'
import { BIN, BOARD, FRONT, TABLES } from './places'
import { carve } from './sounds'

/** What a host stands on, or only the top of them would show. */
const BOX = 0.42
/** How long the host is busy with the knife. */
const CARVING_MS = 3_200
/** Every body costs time to draw, so nobody stands there until you come close. */
const HOST_APPEARS_WITHIN_M = 45
const VANISH = 55
const GREETS = 7

type Style = {
  paint: string
  dark: string
  stripe: string
  /** Every other tile on the counter. */
  tile: string
  look: Look
}
const STYLES: Record<ShopId, Style> = {
  torque: {
    paint: '#1f6f6b',
    dark: '#123f3d',
    stripe: '#e3a72f',
    tile: '#e3a72f',
    look: {
      ...inOriginalColors('swirl', 'apron'),
      top: 'mustard',
      bottom: 'navy',
    },
  },
  daughters: {
    paint: '#a5302d',
    dark: '#5d1a18',
    stripe: '#f1e7d2',
    tile: '#e8b04a',
    look: {
      ...inOriginalColors('bow', 'apron'),
      top: 'white',
      bottom: 'red',
      glasses: 'round',
    },
  },
  platform: {
    paint: '#29456f',
    dark: '#172a47',
    stripe: '#f1e7d2',
    tile: '#7fa6cf',
    look: {
      ...inOriginalColors('beanie', 'apron'),
      top: 'blue',
      bottom: 'navy',
    },
  },
}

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

/** The three shops. `last` is the last order in your flat. */
export default function Town({
  last,
  isOpen,
}: {
  isOpen: boolean
  last: { shop: ShopId; at: number } | undefined
}) {
  return SHOP_IDS.map((id) => (
    <Shop
      key={id}
      id={id}
      isOpen={isOpen}
      carvedAt={last?.shop === id ? last.at : 0}
    />
  ))
}

const isCarving = (carvedAt: number) => serverNow() - carvedAt < CARVING_MS

function Shop({
  id,
  isOpen,
  carvedAt,
}: {
  id: ShopId
  isOpen: boolean
  carvedAt: number
}) {
  const { x, z, turn } = SHOPS[id]
  const style = STYLES[id]
  const [near, setNear] = useState(false)
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.4
    const away = Math.hypot(walker.x - x, walker.z - z)
    setNear((was) => away < (was ? VANISH : HOST_APPEARS_WITHIN_M))
  })
  useEffect(() => {
    if (near && carvedAt && isCarving(carvedAt)) carve()
  }, [near, carvedAt])
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]}>
      <Baked>
        <Shell id={id} style={style} />
        {TABLES.map((at) => (
          <Table key={at.x} {...at} color={style.paint} />
        ))}
        <Slogan style={style} />
        <Rod
          at={[BIN.x, 0.42, BIN.z]}
          radius={0.17}
          top={0.2}
          height={0.84}
          color="#4c5354"
          metal={0.5}
          rough={0.5}
        />
        <Rod
          at={[BIN.x, 0.845, BIN.z]}
          radius={0.15}
          height={0.012}
          color="#141617"
        />
      </Baked>
      {!isOpen && (
        <Shutter width={W - 0.32} from={COUNTER + 0.045} to={2.6} z={0.1} />
      )}
      {near && isOpen && (
        <>
          <Spit carvedAt={carvedAt} />
          <Salads />
          <Suspense>
            <Host id={id} look={style.look} carvedAt={carvedAt} />
          </Suspense>
        </>
      )}
    </group>
  )
}

const { width: W, depth: D } = FRONT
const TALL = 3.14
/** They stand on a step, or some of them could not look over the counter. */
const HOST_STEP_HEIGHT_M = 0.24
const COUNTER = 1.04

function Shell({ id, style }: { id: ShopId; style: Style }) {
  const { paint: main, dark, stripe, tile } = style
  const name = useMemo(
    () =>
      paint(1024, 160, (pen) => {
        pen.fillStyle = main
        pen.fillRect(0, 0, 1024, 160)
        pen.fillStyle = '#fff6e2'
        pen.textAlign = 'center'
        pen.textBaseline = 'middle'
        pen.font = `800 104px ${FONT}`
        pen.fillText(SHOPS[id].name, 512, 86, 960)
      }),
    [id, main],
  )
  const stripes = 13
  return (
    <>
      <Block at={[0, 0.06, -D / 2]} size={[W, 0.12, D]} color="#77787a" />
      <Block
        at={[0, HOST_STEP_HEIGHT_M / 2 + 0.06, -0.95]}
        size={[W - 0.2, HOST_STEP_HEIGHT_M, 1.4]}
        color="#8b8577"
      />
      {/* Back, sides and roof. */}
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
      {/* The counter, with a steel top to lean on. */}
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
      {/* The name, with a lamp behind it. */}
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
      <Menu id={id} dark={dark} />
      {/* A strip of light under the roof. */}
      <Block
        at={[0, 2.62, -1.1]}
        size={[W - 0.6, 0.04, 0.1]}
        color="#ffe9c2"
        glow={1.6}
      />
    </>
  )
}

function Menu({ id, dark }: { id: ShopId; dark: string }) {
  const board = useMemo(
    () =>
      paint(768, 384, (pen) => {
        pen.fillStyle = '#1d2221'
        pen.fillRect(0, 0, 768, 384)
        pen.textBaseline = 'middle'
        const lines = [
          ...idsOf(BREADS).map((bread) => [
            `Döner ${BREADS[bread].german}`,
            String(BREADS[bread].price),
          ]),
          [SHOPS[id].extra, `+${EXTRA_PRICE}`],
        ] as const
        lines.forEach(([what, price], index) => {
          const y = 62 + index * 86
          pen.fillStyle = index === 3 ? '#f0c35a' : '#fff6e2'
          pen.font = `600 50px ${FONT}`
          pen.textAlign = 'left'
          pen.fillText(what, 40, y, 540)
          pen.textAlign = 'right'
          pen.fillText(`${price} €`, 728, y)
        })
      }),
    [id],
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

const MEAT_TALL = 0.8
/** How thick it is at a height from 0 to 1: a rounded cone, standing on its tip. */
const thick = (up: number) =>
  (0.085 + 0.15 * Math.min(1, up / 0.72)) *
  Math.sqrt(Math.max(0, 1 - Math.max(0, (up - 0.72) / 0.3) ** 2))
/** Slices on slices, each a little further out than the next. */
const MEAT_LAYERS = 34
const MEAT = Array.from({ length: MEAT_LAYERS * 2 + 1 }, (_, index) => {
  const up = index / (MEAT_LAYERS * 2)
  const slice = index % 2 ? 0.009 + ((index * 7) % 5) * 0.0022 : 0
  const edge = index === 0 || index === MEAT_LAYERS * 2
  return new Vector2(edge ? 0 : thick(up) + slice, up * MEAT_TALL)
})

/** Crisp and dark here, pale and fresh there, in long flat streaks. */
const roasted = () =>
  paint(512, 512, (pen) => {
    pen.fillStyle = '#9c5a30'
    pen.fillRect(0, 0, 512, 512)
    const paints = ['#6a3216', '#b9743c', '#8a4722', '#cf9152', '#54270f']
    for (let index = 0; index < 900; index++) {
      const at = (salt: number) => (index * salt) % 1
      pen.globalAlpha = 0.25 + at(0.7548) * 0.5
      pen.fillStyle = paints[index % paints.length]
      pen.fillRect(
        at(0.618034) * 540 - 28,
        at(0.754878) * 512,
        18 + at(0.3247) * 70,
        3 + at(0.5698) * 7,
      )
    }
  })

function Spit({ carvedAt }: { carvedAt: number }) {
  const meat = useMemo(() => new LatheGeometry(MEAT, 36), [])
  const skin = useMemo(roasted, [])
  const turning = useRef<Group>(null)
  const knife = useRef<Group>(null)
  useFrame((_, delta) => {
    if (turning.current)
      turning.current.rotation.y += Math.min(delta, 0.1) * 0.7
    if (!knife.current) return
    const busy = isCarving(carvedAt)
    knife.current.visible = busy
    if (!busy) return
    const stroke = ((serverNow() - carvedAt) / 500) % 1
    knife.current.position.y = 1.85 - stroke * 0.5
  })
  return (
    <group position={[-1.2, 0, -0.68]}>
      <Baked>
        {/* The grill behind it glows. */}
        <Block
          at={[0, 1.55, -0.42]}
          size={[0.72, 1, 0.1]}
          color="#9da3a5"
          metal={0.8}
          rough={0.35}
        />
        {[0, 1, 2, 3].map((row) => (
          <Block
            key={row}
            at={[0, 1.22 + row * 0.21, -0.36]}
            size={[0.56, 0.13, 0.03]}
            color="#ff6a1f"
            glow={1.5}
          />
        ))}
        <Block
          at={[0, 1.03, -0.05]}
          size={[0.74, 0.06, 0.7]}
          color="#b6bcbe"
          metal={0.85}
          rough={0.3}
        />
        <Block
          at={[0, 0.65, -0.1]}
          size={[0.7, 0.7, 0.6]}
          color="#8d9395"
          metal={0.7}
          rough={0.4}
        />
        <Rod
          at={[0, 1.56, 0]}
          radius={0.012}
          height={1.04}
          color="#d5dadc"
          metal={0.9}
          rough={0.25}
        />
      </Baked>{' '}
      <group ref={turning} position={[0, 1.12, 0]}>
        <mesh geometry={meat} castShadow>
          <meshStandardMaterial map={skin} roughness={0.42} />
        </mesh>
        <Ball
          at={[0, MEAT_TALL + 0.03, 0]}
          size={0.045}
          color="#c23a2b"
          rough={0.35}
        />
      </group>
      <group ref={knife} visible={false} position={[0.27, 1.8, 0.1]}>
        <Block
          at={[0, 0, 0]}
          size={[0.012, 0.42, 0.04]}
          color="#e4e8ea"
          metal={0.95}
          rough={0.15}
          round={0.003}
        />
        <Block at={[0, 0.27, 0]} size={[0.03, 0.14, 0.04]} color="#26201c" />
      </group>
    </group>
  )
}

const BOWLS = [
  ['#7aa63f', '#94bd55'],
  ['#c23a2b', '#d9553f'],
  ['#7a2f5c', '#94487a'],
  ['#f1ece0', '#dcd3e2'],
  ['#cfe0a4', '#8fae5a'],
] as const

/** Salad, tomatoes, red cabbage, onions and cucumber, behind glass. */
function Salads() {
  return (
    <group position={[0.95, COUNTER + 0.045, 0]}>
      <Baked>
        <Block
          at={[0, 0.03, 0]}
          size={[1.56, 0.06, 0.46]}
          color="#aeb4b6"
          metal={0.8}
          rough={0.35}
        />
        {BOWLS.map(([first, second], bowl) => (
          <group key={first} position={[(bowl - 2) * 0.3, 0.06, 0]}>
            <Block
              at={[0, 0.025, 0]}
              size={[0.27, 0.05, 0.4]}
              color="#dfe3e4"
              metal={0.7}
              rough={0.3}
            />
            {Array.from({ length: 11 }, (_, index) => (
              <Ball
                key={index}
                at={[
                  ((index % 3) - 1) * 0.075,
                  0.055 + (index % 2) * 0.015,
                  (Math.floor(index / 3) - 1.5) * 0.095,
                ]}
                size={[0.052, 0.03, 0.055]}
                color={index % 2 ? first : second}
                rough={0.6}
              />
            ))}
          </group>
        ))}
        {/* Herb, garlic and hot. */}
        {['#dfe8c8', '#f6f1e4', '#c5321f'].map((color, index) => (
          <group key={color} position={[-1.32 + index * 0.14, 0, 0.08]}>
            <Rod
              at={[0, 0.09, 0]}
              radius={0.045}
              height={0.18}
              color={color}
              rough={0.35}
            />
            <Rod
              at={[0, 0.21, 0]}
              radius={0.03}
              top={0.008}
              height={0.07}
              color={color}
              rough={0.35}
            />
          </group>
        ))}
      </Baked>{' '}
      <mesh position={[0, 0.17, 0.225]} rotation={[-0.25, 0, 0]}>
        <planeGeometry args={[1.56, 0.26]} />
        <meshStandardMaterial
          color="#dff1f0"
          transparent
          opacity={0.22}
          roughness={0.05}
        />
      </mesh>
    </group>
  )
}

const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** Waves when you walk up, follows you with their eyes, and carves. */
function Host({
  id,
  look,
  carvedAt,
}: {
  id: ShopId
  look: Look
  carvedAt: number
}) {
  const { x, z, turn } = SHOPS[id]
  const greeted = useRef(0)
  const here = useRef(false)
  return (
    <group position={[0, HOST_STEP_HEIGHT_M + BOX, 0]}>
      <Person
        look={look}
        carrying={null}
        motion={() => {
          const away = Math.hypot(walker.x - x, walker.z - z)
          if (away < GREETS && !here.current) greeted.current++
          here.current = away < (here.current ? GREETS + 3 : GREETS)
          const busy = isCarving(carvedAt)
          const toYou = wrapped(Math.atan2(walker.x - x, walker.z - z) - turn)
          return {
            x: -0.35,
            z: -0.85,
            turn: busy
              ? -Math.PI / 2 + 0.2
              : here.current
                ? Math.max(-0.9, Math.min(0.9, toYou))
                : 0,
            speed: 0,
            crouching: false,
            doing: busy
              ? { id: 'point', count: carvedAt }
              : here.current && greeted.current
                ? { id: 'wave', count: greeted.current }
                : null,
          }
        }}
      />
    </group>
  )
}

/** To stand at. There are no chairs, and nobody has ever asked. */
const Table = ({ x, z, color }: { x: number; z: number; color: string }) => (
  <group position={[x, 0, z]}>
    <Rod at={[0, 0.02, 0]} radius={0.24} height={0.04} color="#3b3f41" />
    <Rod
      at={[0, 0.44, 0]}
      radius={0.03}
      height={0.84}
      color="#8a8f91"
      metal={0.8}
      rough={0.35}
    />
    <Rod at={[0, 0.87, 0]} radius={0.34} height={0.035} color={color} />
    <Block
      at={[0.12, 0.95, -0.08]}
      size={[0.11, 0.12, 0.08]}
      color="#c6cbcd"
      metal={0.8}
      rough={0.3}
      turn={0.4}
    />
    <Block
      at={[0.12, 1.01, -0.08]}
      size={[0.08, 0.05, 0.03]}
      color="#fbfaf5"
      turn={0.4}
    />
    <Rod
      at={[-0.13, 0.94, 0.02]}
      radius={0.028}
      height={0.1}
      color="#c5321f"
      rough={0.4}
    />
  </group>
)

/** An old German rhyme: döner makes you prettier. */
function Slogan({ style: { dark } }: { style: Style }) {
  const board = useMemo(
    () =>
      paint(384, 512, (pen) => {
        pen.fillStyle = '#1d2221'
        pen.fillRect(0, 0, 384, 512)
        pen.fillStyle = '#fff6e2'
        pen.textAlign = 'center'
        ;['Döner', 'macht', 'schöner'].forEach((word, index) => {
          pen.font = `700 78px ${FONT}`
          pen.fillText(word, 192, 150 + index * 96, 340)
        })
        pen.fillStyle = '#f0c35a'
        pen.font = `600 34px ${FONT}`
        pen.fillText('auch mit Falafel', 192, 440, 340)
      }),
    [],
  )
  return (
    <group position={[BOARD.x, 0, BOARD.z]} rotation={[0, BOARD.turn, 0]}>
      <group position={[0, 0.5, 0]}>
        {[1, -1].map((side) => (
          <group
            key={side}
            position={[0, 0, side * 0.13]}
            rotation={[side * -0.2, 0, 0]}
          >
            <Block at={[0, 0, 0]} size={[0.66, 1, 0.03]} color={dark} />
            {side === 1 && (
              <mesh position={[0, 0.02, 0.017]}>
                <planeGeometry args={[0.6, 0.8]} />
                <meshStandardMaterial map={board} roughness={0.8} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </group>
  )
}
