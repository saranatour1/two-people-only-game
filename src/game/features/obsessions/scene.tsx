import { useFrame, useLoader } from '@react-three/fiber'
import { memo, useRef } from 'react'
import { SRGBColorSpace } from 'three'
import type { Group } from 'three'
import { PictureLoader } from '../../world/pictures'
import { OpenBox } from '../../world/items'
import { Block } from '../../world/parts'
import { sign } from '../../world/textures'
import PieceBody from './pieces'
import { BOARD, SHELF, pictureOf } from './places'

const OAK = '#e8cfae'
const STEEL = '#2a2c2e'
const LENGTH = 2.44
/** Everything on the shelf looks at you, over the low wall. */
const TILT_TOWARDS_YOU = 0.55

export type Row = {
  name: string
  /** What stands there: one id for each place, or null for a gap. */
  pieces: ReadonlyArray<string | null>
  complete: boolean
}

/** One board for each collector, like steps, so that both can be seen. */
export const Shelf = memo(
  ({ rows }: { rows: ReadonlyArray<Row> }) =>
    rows.map((row, index) => (
      <Shelves
        key={index}
        {...row}
        at={(rows.length > 1 ? SHELF.two : SHELF.one)[index]}
      />
    )),
  // A new list with the same things in it is no reason to draw again.
  (before, after) => JSON.stringify(before.rows) === JSON.stringify(after.rows),
)

function Shelves({
  name,
  pieces,
  complete,
  at: { x, y },
}: Row & { at: { x: number; y: number } }) {
  return (
    <group position={[x, y, SHELF.z]}>
      {[-1, 1].map((end) =>
        [-0.12, 0.12].map((side) => (
          <Block
            key={`${end}${side}`}
            at={[side, (SHELF.top - y) / 2 - 0.02, end * (LENGTH / 2 - 0.03)]}
            size={[0.016, y - SHELF.top, 0.016]}
            color={STEEL}
            metal={0.6}
            rough={0.45}
            round={0.003}
          />
        )),
      )}
      <Block
        at={[0, -0.014, 0]}
        size={[0.29, 0.028, LENGTH]}
        color={OAK}
        scan="oak"
        round={0.006}
      />
      {/* On the end that you walk past. */}
      <mesh position={[0, -0.03, LENGTH / 2 + 0.002]}>
        <planeGeometry args={[0.24, 0.06]} />
        <meshStandardMaterial map={sign(name, '#3b2a08', '#d6ad55')} />
      </mesh>
      {complete && (
        <Block
          at={[0.143, 0.003, 0]}
          size={[0.012, 0.007, LENGTH - 0.04]}
          color="#ffd48a"
          glow={2.4}
          round={0.002}
        />
      )}
      {pieces.map(
        (id, place) =>
          id && (
            <group
              key={place}
              position={[-0.01, 0, 1.02 - place * 0.408]}
              rotation={[0, TILT_TOWARDS_YOU, 0]}
            >
              <PieceBody id={id} />
            </group>
          ),
      )}
    </group>
  )
}

/** "Zu verschenken": a box on the pavement that anyone may take from. */
export const FreeBox = memo(
  ({ piece, x, z }: { piece: string; x: number; z: number }) => {
    const inside = useRef<Group>(null)
    useFrame(({ clock }) => {
      if (!inside.current) return
      const time = clock.elapsedTime
      inside.current.position.y = 0.2 + Math.sin(time * 1.8) * 0.03
      inside.current.rotation.y = time * 0.7
    })
    return (
      <group position={[x, 0, z]} rotation={[0, 0.4, 0]}>
        <OpenBox />
        <Block
          at={[0, 0.5, -0.36]}
          size={[0.035, 1, 0.02]}
          color={OAK}
          scan="oak"
          round={0.004}
        />
        <Block
          at={[0, 0.98, -0.345]}
          size={[0.82, 0.215, 0.012]}
          color="#b98d62"
          rough={0.95}
          round={0.003}
        />
        {/* From both sides, because people come from both. */}
        {[0, Math.PI].map((turn) => (
          <mesh
            key={turn}
            position={[0, 0.98, turn ? -0.3715 : -0.338]}
            rotation={[0, turn, 0]}
          >
            <planeGeometry args={[0.76, 0.19]} />
            <meshStandardMaterial map={sign('Zu verschenken')} />
          </mesh>
        ))}
        <group ref={inside} position={[0, 0.2, 0.03]} scale={1.1}>
          <PieceBody id={piece} />
        </group>
      </group>
    )
  },
)

/** A photo of something, held by a pin. */
function Note({ id, index }: { id: string; index: number }) {
  const photo = useLoader(PictureLoader, pictureOf(id))
  photo.colorSpace = SRGBColorSpace
  return (
    <group
      position={[-0.33 + index * 0.22, -0.06 + (index % 2) * 0.05, 0.025]}
      rotation={[0, 0, ((index * 5) % 3) * 0.07 - 0.07]}
    >
      <mesh>
        <planeGeometry args={[0.2, 0.25]} />
        <meshStandardMaterial color="#f7f2e2" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.015, 0.002]}>
        <planeGeometry args={[0.18, 0.18]} />
        <meshStandardMaterial map={photo} transparent roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.11, 0.008]}>
        <sphereGeometry args={[0.011, 16, 12]} />
        <meshStandardMaterial color="#c22d23" roughness={0.2} />
      </mesh>
    </group>
  )
}

/** Where the neighbours pin up what they have twice. */
export const Board = memo(({ pieces }: { pieces: ReadonlyArray<string> }) => (
  <group position={[BOARD.x, 1.55, BOARD.z]} rotation={[0, Math.PI / 2, 0]}>
    <Block
      at={[0, 0, 0]}
      size={[1.02, 0.72, 0.03]}
      color={OAK}
      scan="oak"
      round={0.006}
    />
    <Block
      at={[0, 0, 0.012]}
      size={[0.94, 0.64, 0.02]}
      color="#c69a63"
      scan="linen"
      round={0.003}
    />
    <mesh position={[0, 0.25, 0.024]}>
      <planeGeometry args={[0.44, 0.11]} />
      <meshStandardMaterial map={sign('Tausche')} />
    </mesh>
    {pieces.slice(0, 4).map((id, index) => (
      <Note key={`${id}${index}`} id={id} index={index} />
    ))}
  </group>
))
