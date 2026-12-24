import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  CanvasTexture,
  Euler,
  MathUtils,
  Quaternion,
  SRGBColorSpace,
} from 'three'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import {
  WAITING_IN_HOUSE,
  PIECES,
  movesFor,
  newPieces,
  other,
  stepOf,
} from '../../../../convex/lib/museum'
import type { Game, Move } from '../../../../convex/lib/museum'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { BOARD } from './places'
import { DARK } from './shell'
import { boing, clack, hop } from './sounds'
import { FIELDS, HOUSES, LANES, placeOf, wayOf } from './track'

const TOP = 0.075
/** Seconds: the die in the air, one field, and the flight back to the start. */
const DIE_TUMBLES_S = 0.95
const STEP = 0.19
const FLIES = 0.75
/** Time to see what happened. */
const PAUSE_AFTER_STEP_S = 0.25
const DIE = 0.34
const REST = { x: 2.15, z: 0.65 }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How the die lies when each number is up. */
const FACES = [3, 4, 1, 6, 2, 5]
const UP: Record<number, Quaternion> = Object.fromEntries(
  (
    [
      [1, 0, 0],
      [2, -Math.PI / 2, 0],
      [3, 0, Math.PI / 2],
      [4, 0, -Math.PI / 2],
      [5, Math.PI / 2, 0],
      [6, Math.PI, 0],
    ] as const
  ).map(([face, x, z]) => [
    face,
    new Quaternion().setFromEuler(new Euler(x, 0, z)),
  ]),
)

function pips(count: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#f7f1e2'
  pen.fillRect(0, 0, 128, 128)
  pen.fillStyle = count === 1 ? '#b8402f' : '#26201b'
  const [low, middle, high] = [32, 64, 96]
  const spots: Array<readonly [number, number]> = []
  if (count % 2) spots.push([middle, middle])
  if (count > 1) spots.push([low, low], [high, high])
  if (count > 3) spots.push([high, low], [low, high])
  if (count === 6) spots.push([low, middle], [high, middle])
  for (const [x, y] of spots) {
    pen.beginPath()
    pen.arc(x, y, count === 1 ? 18 : 13, 0, Math.PI * 2)
    pen.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

type Acting = {
  /** Seconds on the clock of the scene. */
  began: number
  tumbles: boolean
  side: number
  move: Move | null
  hops: number
}

/**
 * The big board on the floor. The server only says what happened last, and
 * both browsers act that out: the die, the piece that goes, the one that flies.
 * Whatever happens meanwhile waits until that is over.
 */
export function BoardGame({
  game,
  colors,
  yours,
  active,
  onShown,
}: {
  game: Game | undefined
  /** Of the two sides. */
  colors: readonly [string, string]
  /** Your side, if you are playing. */
  yours: number | null
  active: boolean
  /** Called with the step that the board has come to. */
  onShown: (step: string) => void
}) {
  const faces = useMemo(() => FACES.map(pips), [])
  const pieces = useRef<Array<Group | null>>([])
  const rings = useRef<Array<Mesh | null>>([])
  const die = useRef<Mesh>(null)
  const middle = useRef<Mesh>(null)
  const acting = useRef<Acting | null>(null)
  const shown = useRef<Game | null>(null)
  const waiting = useRef<Array<Game>>([])
  const told = useRef<string | null>(null)

  useFrame(({ clock }) => {
    if (!active) return
    const now = clock.elapsedTime
    if (game) {
      const latest = waiting.current.at(-1) ?? shown.current
      if (!latest || stepOf(latest) !== stepOf(game)) waiting.current.push(game)
    }
    if (!acting.current) {
      const next = waiting.current.shift()
      if (next) {
        const before = shown.current
        shown.current = next
        // What happened before you came is not acted out again.
        const follows =
          before?.id === next.id && before.count + 1 === next.count
        if (follows && next.last && !calm()) {
          const tumbles = before.rolled === undefined
          const { side, move } = next.last
          acting.current = { side, move, tumbles, began: now, hops: 0 }
          if (tumbles) clack()
        }
      } else if (shown.current && told.current !== stepOf(shown.current)) {
        told.current = stepOf(shown.current)
        onShown(told.current)
      }
    }
    const playing = shown.current
    const standing = playing?.pieces ?? newPieces()

    const act = acting.current
    const since = act ? now - act.began : 0
    const starts = act?.tumbles ? DIE_TUMBLES_S : 0
    const way = act?.move ? wayOf(act.move.from, act.move.to) : []
    // Out of the corner it is one big jump.
    const pace = way.length === 2 ? STEP * 2 : STEP
    const arrives = starts + Math.max(0, way.length - 1) * pace
    const hops = Math.min(way.length - 1, Math.floor((since - starts) / pace))
    if (act?.move && hops > act.hops) {
      act.hops = hops
      hop(hops)
    }

    standing.forEach((row, side) =>
      row.forEach((step, piece) => {
        const body = pieces.current[side * PIECES + piece]
        if (!body) return
        let at = placeOf(side, piece, step)
        let up = 0
        let tilt = 0
        const move = act?.move
        if (
          act &&
          move &&
          side === act.side &&
          piece === move.piece &&
          since < arrives
        ) {
          const share = MathUtils.clamp(
            (since - starts) / (arrives - starts),
            0,
            1,
          )
          const along = share * (way.length - 1)
          const index = Math.min(way.length - 2, Math.floor(along))
          const [a, b] = [way[index], way[index + 1]].map((one) =>
            placeOf(side, piece, one),
          )
          const part = along - index
          at = {
            x: MathUtils.lerp(a.x, b.x, part),
            z: MathUtils.lerp(a.z, b.z, part),
          }
          up = since < starts ? 0 : Math.sin(part * Math.PI) * 0.14
        } else if (
          act &&
          move?.kicks &&
          side === other(act.side) &&
          piece === move.kicks.piece &&
          since < arrives + FLIES
        ) {
          const share = MathUtils.clamp((since - arrives) / FLIES, 0, 1)
          const a = placeOf(side, piece, move.kicks.from)
          const b = placeOf(side, piece, WAITING_IN_HOUSE)
          at = {
            x: MathUtils.lerp(a.x, b.x, share),
            z: MathUtils.lerp(a.z, b.z, share),
          }
          up = Math.sin(share * Math.PI) * 1.1
          tilt = share * Math.PI * 4
          if (share > 0 && act.hops !== Infinity) {
            act.hops = Infinity
            boing()
          }
        }
        if (!act && playing?.winner === side && !calm())
          up = Math.abs(Math.sin(now * 5 + piece * 0.8)) * 0.16
        body.position.set(at.x, TOP + up, at.z)
        body.rotation.x = tilt
      }),
    )

    if (die.current) {
      const shows = playing?.last?.die ?? 6
      const turning = act?.tumbles && since < DIE_TUMBLES_S
      const share = turning ? since / DIE_TUMBLES_S : 1
      const left = 1 - share
      die.current.position.set(
        REST.x + left * 0.35,
        DIE / 2 + Math.abs(Math.sin(share * Math.PI * 2.5)) * left * 0.95,
        REST.z + left * 1.3,
      )
      die.current.quaternion.copy(UP[shows])
      if (turning) {
        die.current.rotateX(left * 13)
        die.current.rotateZ(left * 9)
      }
    }

    if (
      act &&
      since > arrives + (act.move?.kicks ? FLIES : 0) + PAUSE_AFTER_STEP_S
    )
      acting.current = null

    // The middle takes the colour of whoever is up, and the rings say with what.
    const over = playing?.winner !== undefined
    if (middle.current && playing) {
      const paint = middle.current.material as MeshStandardMaterial
      const whose = act?.side ?? playing.winner ?? playing.turn
      paint.color.set(colors[whose])
      paint.emissive.set(colors[whose])
      paint.emissiveIntensity = over ? 0.6 : 0.25 + Math.sin(now * 3) * 0.12
    }
    const choice =
      playing &&
      !act &&
      !over &&
      playing.rolled !== undefined &&
      playing.turn === yours
        ? movesFor(playing.pieces, playing.turn, playing.rolled)
        : []
    rings.current.forEach((ring, index) => {
      if (!ring) return
      const move = choice[index]
      ring.visible = move !== undefined
      if (!move) return
      const at = placeOf(yours!, move.piece, move.to)
      ring.position.set(at.x, TOP + 0.012, at.z)
      ring.scale.setScalar(1 + Math.sin(now * 5) * 0.06)
    })
  })

  return (
    <group position={[BOARD.x, 0, BOARD.z]}>
      <Baked>
        <Block
          at={[0, 0.035, 0]}
          size={[BOARD.size, 0.07, BOARD.size]}
          color="#ead39a"
          scan="oak"
          round={0.02}
        />
        {[
          [0, BOARD.size / 2 - 0.035, BOARD.size, 0.07],
          [0, -BOARD.size / 2 + 0.035, BOARD.size, 0.07],
          [BOARD.size / 2 - 0.035, 0, 0.07, BOARD.size],
          [-BOARD.size / 2 + 0.035, 0, 0.07, BOARD.size],
        ].map(([x, z, width, depth]) => (
          <Block
            key={`${x},${z}`}
            at={[x, 0.045, z]}
            size={[width, 0.09, depth]}
            color={DARK}
            scan="oak"
          />
        ))}
        {FIELDS.map(({ x, z }, index) => (
          <group key={index}>
            <Rod
              at={[x, 0.071, z]}
              radius={0.185}
              height={0.006}
              color="#4a3626"
              sides={32}
            />
            <Rod
              at={[x, 0.073, z]}
              radius={0.165}
              height={0.006}
              color="#fbf4e2"
              sides={32}
            />
          </group>
        ))}
      </Baked>
      {[0, 1].map((side) => (
        <group key={side}>
          {[placeOf(side, 0, 0), ...LANES[side], ...HOUSES[side]].map(
            ({ x, z }, index) => (
              <Rod
                key={index}
                at={[x, 0.076, z]}
                radius={index === 0 ? 0.165 : 0.15}
                height={0.006}
                color={colors[side]}
                sides={32}
              />
            ),
          )}
          {Array.from({ length: PIECES }, (_, piece) => (
            <group
              key={piece}
              ref={(body) => {
                pieces.current[side * PIECES + piece] = body
              }}
            >
              <Piece color={colors[side]} />
            </group>
          ))}
        </group>
      ))}
      <mesh ref={middle} position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.012, 32]} />
        <meshStandardMaterial color="#4a3626" roughness={0.5} />
      </mesh>
      {[0, 1, 2, 3].map((index) => (
        <mesh
          key={index}
          ref={(ring) => {
            rings.current[index] = ring
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.18, 0.235, 32]} />
          <meshBasicMaterial color="#f2b33d" toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={die} castShadow receiveShadow>
        <boxGeometry args={[DIE, DIE, DIE]} />
        {faces.map((map, index) => (
          <meshStandardMaterial
            key={index}
            attach={`material-${index}`}
            map={map}
            roughness={0.5}
          />
        ))}
      </mesh>
    </group>
  )
}

/** Turned wood with a round head, as high as your knee. */
const Piece = ({ color }: { color: string }) => (
  <>
    <mesh position={[0, 0.16, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.125, 0.32, 20]} />
      <meshStandardMaterial color={color} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.37, 0]} castShadow>
      <sphereGeometry args={[0.092, 20, 16]} />
      <meshStandardMaterial color={color} roughness={0.3} />
    </mesh>
  </>
)
