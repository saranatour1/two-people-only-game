import { asset } from '~/assets'
import { useTexture } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Home } from '../../../../convex/lib/museum'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { Outside } from '../../world/window'
import { Teddy } from './ground'
import {
  BENCHES,
  CHALKBOARD,
  CHESS,
  FLIGHT_B,
  GLASS,
  STOREY_HEIGHT_M,
  TEACHER,
} from './places'
import {
  BRASS,
  Boards,
  CREAM,
  DARK,
  EAST,
  OAK,
  Railing,
  Sign,
  StairsB,
} from './shell'

const YELLOW = '#e9b832'
const FRAME = '#33383b'
const HOLE = FLIGHT_B.x + FLIGHT_B.width / 2
const HIGH = 2.9
const BACK = -3.6
const [LEFT, RIGHT] = [-6.5, 5.3]

/** The yellow box on top: a schoolroom that looks as if it could take off. */
export function Top({
  active,
  chalk,
  honoured,
}: {
  active: boolean
  chalk: Home['chalk']
  /** Whether the chess piece is back. */
  honoured: boolean
}) {
  return (
    <group visible={active}>
      <Baked>
        <Boards
          pieces={[
            [LEFT, RIGHT, BACK, FLIGHT_B.from],
            [LEFT, RIGHT, FLIGHT_B.to, 4.4],
            [HOLE, RIGHT, FLIGHT_B.from, FLIGHT_B.to],
          ]}
          color="#cfa878"
        />
        {/* The back wall ends where the glass begins. */}
        <Planks
          at={[(LEFT + GLASS.from) / 2, BACK]}
          length={GLASS.from - LEFT}
        />
        <Planks at={[(GLASS.to + RIGHT) / 2, BACK]} length={RIGHT - GLASS.to} />
        <Planks at={[LEFT, 0.4]} length={8} turn={EAST} />
        <Block
          at={[LEFT - 0.05, -STOREY_HEIGHT_M / 2, 0.6]}
          size={[0.1, STOREY_HEIGHT_M, 4.4]}
          color="#a89c86"
          scan="plaster"
          round={0.004}
        />
        <StairsB y={-STOREY_HEIGHT_M} />
        <Railing from={[HOLE, FLIGHT_B.from]} to={[HOLE, FLIGHT_B.to]} />
        <Railing
          from={[LEFT + 0.05, FLIGHT_B.from]}
          to={[HOLE, FLIGHT_B.from]}
        />
        <Frames />
        <Slate />
        {BENCHES.map(({ x, z }) => (
          <SchoolBench key={z} at={[x, z]} />
        ))}
        <group position={[TEACHER.x, 0, TEACHER.z]}>
          <Block
            at={[0, 0.3, 0]}
            size={[0.62, 0.6, 0.5]}
            color={OAK}
            scan="oak"
          />
          <Block
            at={[0, 0.62, 0]}
            size={[0.72, 0.05, 0.6]}
            color={DARK}
            scan="oak"
          />
          <Teddy
            x={0}
            y={0.64}
            turn={0.35}
            size={0.9}
            color="#a8743c"
            bow="#26201b"
          />
        </group>
        <Chess />
        <Sign
          text="Fliegendes Klassenzimmer"
          at={[-3, 2.62, BACK + 0.05]}
          width={2.2}
          ink="#3a2c22"
          paper="#f3ead4"
        />
      </Baked>
      <Gap honoured={honoured} />
      <Writing text={chalk?.text ?? 'Heute: Fliegen'} />
      <Outlook />
    </group>
  )
}

/** Yellow boards on end, as outside. */
function Planks({
  at: [x, z],
  length,
  turn = 0,
}: {
  at: [number, number]
  length: number
  turn?: number
}) {
  const count = Math.max(1, Math.round(length / 0.32))
  const wide = length / count
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]}>
      <Block
        at={[0, HIGH / 2, -0.11]}
        size={[length, HIGH, 0.04]}
        color="#b98a22"
        round={0.004}
      />
      {Array.from({ length: count }, (_, index) => (
        <Block
          key={index}
          at={[-length / 2 + (index + 0.5) * wide, HIGH / 2, -0.06]}
          size={[wide - 0.012, HIGH, 0.12]}
          color={index % 3 === 1 ? '#e3ae2a' : YELLOW}
          round={0.012}
        />
      ))}
      <Block
        at={[0, 0.07, 0.015]}
        size={[length, 0.14, 0.03]}
        color={FRAME}
        round={0.006}
      />
      <Block
        at={[0, HIGH - 0.05, 0.01]}
        size={[length, 0.1, 0.06]}
        color={FRAME}
        round={0.006}
      />
    </group>
  )
}

/** Radians. The glass leans out over the street. */
const GLASS_LEANS_OUT = 0.2
const WIDE = GLASS.to - GLASS.from
const TALL = HIGH / Math.cos(GLASS_LEANS_OUT)
const PANES = 5

const Frames = () => (
  <group
    position={[(GLASS.from + GLASS.to) / 2, 0, GLASS.z]}
    rotation={[-GLASS_LEANS_OUT, 0, 0]}
  >
    {Array.from({ length: PANES + 1 }, (_, index) => (
      <Block
        key={index}
        at={[-WIDE / 2 + (index * WIDE) / PANES, TALL / 2, 0]}
        size={[index % PANES ? 0.05 : 0.1, TALL, 0.1]}
        color={FRAME}
        round={0.008}
      />
    ))}
    {[0.05, TALL * 0.36, TALL - 0.05].map((y) => (
      <Block
        key={y}
        at={[0, y, 0]}
        size={[WIDE, y === TALL * 0.36 ? 0.05 : 0.1, 0.1]}
        color={FRAME}
        round={0.008}
      />
    ))}
  </group>
)

/** Soltau, as you see it from up here. The picture is from the game's own town. */
function Outlook() {
  const map = useTexture(asset('/soltau/from-museum.webp'))
  map.colorSpace = SRGBColorSpace
  return (
    <mesh
      position={[(GLASS.from + GLASS.to) / 2, HIGH / 2, GLASS.z - 0.34]}
      rotation={[-GLASS_LEANS_OUT, 0, 0]}
    >
      <planeGeometry args={[WIDE, TALL]} />
      <Outside map={map} />
    </mesh>
  )
}

const Slate = () => (
  <group position={[CHALKBOARD.x, 1.55, BACK + 0.05]}>
    <Block
      at={[0, 0, 0]}
      size={[CHALKBOARD.width + 0.16, 1.36, 0.06]}
      color={OAK}
      scan="oak"
    />
    <Block
      at={[0, -0.7, 0.08]}
      size={[CHALKBOARD.width, 0.04, 0.14]}
      color={OAK}
      scan="oak"
    />
    {[-0.3, -0.18, 0.9].map((x, index) => (
      <Rod
        key={x}
        at={[x, -0.67, 0.09]}
        radius={0.012}
        height={0.09}
        rotation={[0, index, Math.PI / 2]}
        color={['#ffffff', '#f6e08a', '#f0b8b0'][index]}
        sides={8}
      />
    ))}
    <Block
      at={[0.6, -0.65, 0.09]}
      size={[0.16, 0.06, 0.08]}
      color="#c98a6a"
      rough={1}
    />
  </group>
)

const HAND =
  '"Chalkboard SE", "Comic Sans MS", "Segoe Print", system-ui, sans-serif'

/** In chalk, as large as it fits, with what is left of the last lesson. */
function Writing({ text }: { text: string }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 410
    const pen = canvas.getContext('2d')!
    pen.fillStyle = '#25382f'
    pen.fillRect(0, 0, 1024, 410)
    for (let smear = 0; smear < 14; smear++) {
      pen.fillStyle = `rgba(220, 230, 222, ${0.012 + (smear % 3) * 0.008})`
      pen.beginPath()
      pen.ellipse(
        (smear * 331) % 1024,
        (smear * 157) % 410,
        190,
        34,
        (smear % 5) * 0.2 - 0.4,
        0,
        Math.PI * 2,
      )
      pen.fill()
    }
    const { size, lines } = fit(pen, text, 920, 330)
    pen.font = `${size}px ${HAND}`
    pen.fillStyle = '#f1f1ea'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    lines.forEach((line, index) =>
      pen.fillText(
        line,
        512,
        205 + (index - (lines.length - 1) / 2) * size * 1.18,
      ),
    )
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    return texture
  }, [text])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={[CHALKBOARD.x, 1.55, BACK + 0.085]}>
      <planeGeometry args={[CHALKBOARD.width, CHALKBOARD.width * 0.4]} />
      <meshStandardMaterial map={map} roughness={0.95} />
    </mesh>
  )
}

/** The largest letters with which all of it stays on the board. */
function fit(
  pen: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
) {
  for (let size = 150; ; size -= 6) {
    pen.font = `${size}px ${HAND}`
    const lines = ['']
    for (const word of text.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim()
      if (lines.at(-1) && pen.measureText(longer).width > width)
        lines.push(word)
      else lines[lines.length - 1] = longer
    }
    const fits =
      lines.length * size * 1.18 <= height &&
      lines.every((line) => pen.measureText(line).width <= width)
    if (fits || size <= 18) return { size, lines }
  }
}

/** Desk and seat in one piece, with an inkwell, so that nobody runs away. */
const SchoolBench = ({ at: [x, z] }: { at: [number, number] }) => (
  <group position={[x, 0, z]}>
    <Block
      at={[0, 0.4, 0.17]}
      size={[1.85, 0.05, 0.36]}
      color={OAK}
      scan="oak"
    />
    <Block
      at={[0, 0.66, 0.36]}
      size={[1.85, 0.2, 0.04]}
      tilt={-0.1}
      color={OAK}
      scan="oak"
    />
    <Block
      at={[0, 0.72, -0.34]}
      size={[1.85, 0.05, 0.44]}
      tilt={0.16}
      color={OAK}
      scan="oak"
    />
    <Block
      at={[0, 0.75, -0.575]}
      size={[1.85, 0.05, 0.08]}
      color={DARK}
      scan="oak"
    />
    {[-0.88, 0.88].map((side) => (
      <group key={side}>
        <Block
          at={[side, 0.36, -0.42]}
          size={[0.06, 0.7, 0.08]}
          color={FRAME}
        />
        <Block at={[side, 0.36, 0.34]} size={[0.06, 0.7, 0.06]} color={FRAME} />
        <Block
          at={[side, 0.05, -0.04]}
          size={[0.06, 0.07, 0.86]}
          color={FRAME}
        />
      </group>
    ))}
    {[-0.45, 0.45].map((side) => (
      <group key={side}>
        <Rod
          at={[side + 0.28, 0.785, -0.575]}
          radius={0.03}
          height={0.03}
          color="#1f2b4a"
          sides={14}
        />
        <Block
          at={[side - 0.05, 0.75, -0.35]}
          size={[0.24, 0.012, 0.17]}
          tilt={0.16}
          color="#2b3a35"
          round={0.004}
        />
      </group>
    ))}
  </group>
)

const BLACK = '#1d1b1a'
const FIELD = 0.5

/** What stands around the gap. The pawn was last seen in the park. */
const PIECES = [
  { column: -1, row: -1, is: 'rook' },
  { column: 0, row: -1, is: 'queen' },
  { column: 1, row: -1, is: 'king' },
  { column: -1, row: 0, is: 'pawn' },
  { column: 1, row: 0, is: 'pawn' },
] as const

/** All but the one in the middle. */
function Chess() {
  return (
    <group position={[CHESS.x, 0, CHESS.z]}>
      <Block
        at={[0, 0.03, 0]}
        size={[1.62, 0.06, 1.62]}
        color={DARK}
        scan="oak"
      />
      {[-1, 0, 1].flatMap((column) =>
        [-1, 0, 1].map((row) => (
          <Block
            key={`${column}${row}`}
            at={[column * FIELD, 0.062, row * FIELD]}
            size={[FIELD, 0.01, FIELD]}
            color={(column + row) % 2 ? '#5a3d29' : '#ecdcb8'}
            scan="oak"
            round={0.002}
          />
        )),
      )}
      {PIECES.map(({ column, row, is }) => (
        <group
          key={`${column}${row}`}
          position={[column * FIELD, 0.065, row * FIELD]}
          scale={0.92}
        >
          <Turned />
          {is === 'pawn' && (
            <Ball at={[0, 0.79, 0]} size={0.135} color={BLACK} rough={0.25} />
          )}
          {is !== 'pawn' && (
            <Rod
              at={[0, 0.82, 0]}
              radius={0.075}
              top={is === 'rook' ? 0.13 : 0.14}
              height={0.3}
              color={BLACK}
              rough={0.25}
            />
          )}
          {is === 'rook' &&
            [0, 1, 2, 3, 4].map((tooth) => {
              const angle = (tooth / 5) * Math.PI * 2
              return (
                <Block
                  key={tooth}
                  at={[Math.sin(angle) * 0.1, 1.0, Math.cos(angle) * 0.1]}
                  size={[0.07, 0.08, 0.05]}
                  turn={angle}
                  color={BLACK}
                  rough={0.25}
                />
              )
            })}
          {is === 'queen' && (
            <Ball
              at={[0, 1.02, 0]}
              size={0.07}
              color={BRASS}
              metal={0.6}
              rough={0.3}
            />
          )}
          {is === 'king' && (
            <>
              <Block
                at={[0, 1.08, 0]}
                size={[0.045, 0.24, 0.045]}
                color={BRASS}
                metal={0.6}
                rough={0.3}
              />
              <Block
                at={[0, 1.1, 0]}
                size={[0.16, 0.045, 0.045]}
                color={BRASS}
                metal={0.6}
                rough={0.3}
              />
            </>
          )}
        </group>
      ))}
    </group>
  )
}

/** Where the pawn belongs: a card, until somebody brings it back. */
const Gap = ({ honoured }: { honoured: boolean }) => (
  <group position={[CHESS.x, 0, CHESS.z]}>
    {honoured ? (
      // It has a medal now, and stands a little apart from the others.
      <group position={[0.03, 0.065, 0.04]} rotation={[0, 0.5, 0]} scale={0.92}>
        <Turned />
        <Ball at={[0, 0.79, 0]} size={0.135} color={BLACK} rough={0.25} />
        <Rod
          at={[0, 0.46, 0.115]}
          radius={0.05}
          height={0.012}
          rotation={[Math.PI / 2, 0, 0]}
          color={BRASS}
          metal={0.7}
          rough={0.3}
        />
        <Block
          at={[0, 0.55, 0.1]}
          size={[0.04, 0.12, 0.01]}
          color="#b8402f"
          round={0.003}
        />
      </group>
    ) : (
      <group position={[0, 0.065, 0]} rotation={[0, 0.62, 0]}>
        <group rotation={[-0.4, 0, 0]} scale={1.1}>
          <Block
            at={[0, 0.09, 0]}
            size={[0.44, 0.14, 0.012]}
            color={CREAM}
            round={0.004}
          />
          <Sign
            text="Vermisst!"
            at={[0, 0.09, 0.008]}
            width={0.4}
            ink="#b3261e"
            paper="#f8f2e2"
          />
        </group>
      </group>
    )}
  </group>
)

/** The foot and body they all share with the one that ran away. */
const Turned = () =>
  (
    [
      [0.06, 0.24, 0.22, 0.12],
      [0.16, 0.2, 0.13, 0.08],
      [0.42, 0.13, 0.075, 0.46],
      [0.66, 0.14, 0.14, 0.04],
    ] as const
  ).map(([y, radius, top, height]) => (
    <Rod
      key={y}
      at={[0, y, 0]}
      radius={radius}
      top={top}
      height={height}
      color={BLACK}
      rough={0.25}
    />
  ))
