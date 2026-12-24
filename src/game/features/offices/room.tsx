import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import type { OfficeId } from '../../../../convex/lib/offices'
import { Block, Floor, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Model } from '../../world/real'
import { sign } from '../../world/textures'
import {
  BOXES,
  CHAIR_X,
  CLERK,
  CORNER,
  DOOR,
  MACHINE,
  TABLE,
  chairs,
} from './places'

const STEEL = '#9aa1a3'
const DARK = '#33383b'
const STYLES = {
  permit: {
    wall: '#dfe0d4',
    band: '#3f6b63',
    chair: '#3f6b63',
    name: 'Ausländerbehörde',
  },
  work: {
    wall: '#e8e3da',
    band: '#b3261e',
    chair: '#a8463f',
    name: 'Agentur für Arbeit',
  },
}
const CLERKS: Record<OfficeId, Look> = {
  permit: { ...inOriginalColors('moth', 'cardigan'), glasses: 'round' },
  work: inOriginalColors('pear', 'shirt'),
}

/** An office: number machine, chairs, a table, and one counter that is open. */
export default function Room({
  office,
  number,
  isYours,
  cardReady,
}: {
  office: OfficeId
  /** On the board above the counter. */
  number: number
  isYours: boolean
  /** Whether a card waits in the boxes. */
  cardReady: boolean
}) {
  const style = STYLES[office]
  return (
    <group>
      <Floor
        at={[0, 0, 0]}
        size={[10, 7.2]}
        scan="floor-tiles"
        color="#c9c6bb"
      />
      <Block at={[0, -0.23, 0]} size={[10.2, 0.24, 7.4]} color="#77756c" />
      <Wall at={[0, -3.68]} length={10.16} style={style} />
      <group rotation={[0, Math.PI / 2, 0]}>
        <Wall at={[0, -5.08]} length={7.2} style={style} />
      </group>
      <Door />
      <Counter office={office} number={number} isYours={isYours} />
      <Machine />
      <Chairs color={style.chair} />
      <Notice at={[0.75, 1.75, -3.59]} text="Bitte Ruhe" />
      <Table office={office} />
      {office === 'permit' ? (
        <>
          <Booth />
          <CardBoxes ready={cardReady} />
        </>
      ) : (
        <>
          <JobBoard />
          <Leaflets />
        </>
      )}
      <Model name="plant-tall" at={[4.6, 0, 3.1]} scale={1.1} />
      {/* The clerk has been here longer than the plant. */}
      <Person
        look={CLERKS[office]}
        carrying={null}
        motion={() => ({
          ...CLERK,
          turn: 0,
          speed: 0,
          crouching: false,
          doing: null,
        })}
      />
      <pointLight position={[-1.5, 2.7, 0]} color="#f4f6ff" intensity={9} />
      <pointLight position={[2.9, 2.6, -1]} color="#fff2dc" intensity={7} />
    </group>
  )
}

function Wall({
  at: [x, z],
  length,
  style,
}: {
  at: [number, number]
  length: number
  style: (typeof STYLES)[OfficeId]
}) {
  return (
    <group position={[x, 0, z]}>
      <Block
        at={[0, 1.4, 0]}
        size={[length, 2.8, 0.16]}
        color={style.wall}
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[0, 1.02, 0.085]}
        size={[length, 0.12, 0.014]}
        color={style.band}
        round={0.004}
      />
      <Block
        at={[0, 0.06, 0.09]}
        size={[length, 0.12, 0.02]}
        color="#8b8a82"
        round={0.004}
      />
    </group>
  )
}

/** Paper taped to a wall. */
const Notice = ({
  at,
  text,
  size = 0.9,
  ink,
  paper,
}: {
  at: [number, number, number]
  text: string
  size?: number
  ink?: string
  paper?: string
}) => (
  <mesh position={at}>
    <planeGeometry args={[size, size / 4]} />
    <meshStandardMaterial map={sign(text, ink, paper)} roughness={0.8} />
  </mesh>
)

function Door() {
  return (
    <group position={[DOOR.x - 0.08, 0, DOOR.z]} rotation={[0, Math.PI / 2, 0]}>
      <Block at={[0, 1.08, 0]} size={[1.2, 2.16, 0.08]} color={DARK} />
      {[-0.27, 0.27].map((x) => (
        <Block
          key={x}
          at={[x, 1.08, 0.03]}
          size={[0.48, 1.96, 0.05]}
          color="#a9c3c9"
          rough={0.15}
          metal={0.2}
        />
      ))}
      <Notice
        at={[0, 2.36, 0.03]}
        text="Ausgang"
        ink="#ffffff"
        paper="#1f7a45"
        size={0.8}
      />
    </group>
  )
}

function Counter({
  office,
  number,
  isYours,
}: {
  office: OfficeId
  number: number
  isYours: boolean
}) {
  const style = STYLES[office]
  return (
    <group position={[2.9, 0, 0]}>
      <Block
        at={[0, 0.5, -1.95]}
        size={[3, 1, 0.7]}
        color="#d9c9a8"
        scan="oak"
      />
      <Block at={[0, 1.02, -1.92]} size={[3.1, 0.05, 0.84]} color="#ece9e1" />
      <Block at={[0, 0.5, -1.59]} size={[3, 0.1, 0.02]} color={style.band} />
      {/* Glass, with a gap for paper and none for arguments. */}
      <mesh position={[0, 1.55, -1.95]}>
        <boxGeometry args={[3, 0.8, 0.02]} />
        <meshStandardMaterial
          color="#d6ecec"
          transparent
          opacity={0.18}
          roughness={0.1}
        />
      </mesh>
      {[-1.5, 1.5].map((x) => (
        <Rod
          key={x}
          at={[x, 1.5, -1.95]}
          radius={0.02}
          height={0.94}
          color={STEEL}
          metal={0.7}
        />
      ))}
      <Block at={[1.05, 1.3, -2.12]} size={[0.5, 0.32, 0.03]} color={DARK} />
      <Rod at={[1.05, 1.1, -2.12]} radius={0.03} height={0.12} color={DARK} />
      {/* What came in this week. */}
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <Block
          key={index}
          at={[-1.1 + (index % 2) * 0.02, 1.07 + index * 0.045, -2.1]}
          size={[0.32, 0.04, 0.24]}
          turn={index * 0.09}
          color={['#d9b23a', '#7a9cb5', '#c7705f'][index % 3]}
          round={0.004}
        />
      ))}
      <Notice
        at={[-0.7, 2.48, -3.59]}
        text={style.name}
        size={2.1}
        ink="#ffffff"
        paper={style.band}
      />
      <Board number={number} isYours={isYours} />
    </group>
  )
}

/** The one picture everybody in here looks at. It is painted over, not remade. */
function Board({ number, isYours }: { number: number; isYours: boolean }) {
  const { pen, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 192
    const made = new CanvasTexture(canvas)
    made.colorSpace = SRGBColorSpace
    return { pen: canvas.getContext('2d')!, texture: made }
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => {
    pen.fillStyle = '#15181a'
    pen.fillRect(0, 0, 512, 192)
    pen.fillStyle = isYours ? '#8dff9a' : '#ffb347'
    pen.font =
      '700 150px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(String(number), 256, 104)
    texture.needsUpdate = true
  }, [pen, texture, number, isYours])
  return (
    <group position={[-1.1, 1.95, -3.56]}>
      <Block at={[0, 0, 0]} size={[1.24, 0.5, 0.08]} color="#0d0f10" />
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[1.12, 0.42]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Machine() {
  return (
    <group position={[MACHINE.x, 0, MACHINE.z]} rotation={[0, Math.PI / 2, 0]}>
      <Rod at={[0, 0.02, 0]} radius={0.22} height={0.04} color={DARK} />
      <Rod
        at={[0, 0.5, 0]}
        radius={0.04}
        height={0.96}
        color={STEEL}
        metal={0.7}
      />
      <Block
        at={[0, 1.15, 0]}
        size={[0.34, 0.42, 0.24]}
        color="#c4261d"
        rough={0.35}
        round={0.04}
      />
      <Block at={[0, 1.07, 0.125]} size={[0.16, 0.02, 0.02]} color="#17191a" />
      <Block at={[0, 1.0, 0.14]} size={[0.11, 0.13, 0.004]} color="#f5f2e8" />
      <Notice at={[0, 1.27, 0.122]} text="Nummer" size={0.28} />
    </group>
  )
}

function Chairs({ color }: { color: string }) {
  return (
    <group position={[CHAIR_X, 0, 0]}>
      <Block
        at={[0, 0.36, chairs[1]]}
        size={[0.06, 0.05, 2.6]}
        color={STEEL}
        metal={0.7}
      />
      {chairs.map((z) => (
        <group key={z} position={[0, 0, z]}>
          <Block
            at={[0.04, 0.42, 0]}
            size={[0.46, 0.05, 0.48]}
            color={color}
            round={0.02}
          />
          <Block
            at={[-0.2, 0.72, 0]}
            size={[0.05, 0.5, 0.48]}
            color={color}
            round={0.02}
          />
          <Rod
            at={[0, 0.18, 0]}
            radius={0.025}
            height={0.36}
            color={STEEL}
            metal={0.7}
          />
        </group>
      ))}
    </group>
  )
}

function Table({ office }: { office: OfficeId }) {
  return (
    <group position={[TABLE.x, 0, TABLE.z]}>
      <Block
        at={[0, 0.74, 0]}
        size={[1.8, 0.05, 0.8]}
        color="#e5d9bf"
        scan="oak"
      />
      {[-0.8, 0.8].flatMap((x) =>
        [-0.32, 0.32].map((z) => (
          <Rod
            key={`${x}${z}`}
            at={[x, 0.36, z]}
            radius={0.025}
            height={0.72}
            color={STEEL}
            metal={0.7}
          />
        )),
      )}
      {[-0.55, 0, 0.5].map((x, index) => (
        <Block
          key={x}
          at={[x, 0.77 + index * 0.004, 0.08 - index * 0.06]}
          size={[0.21, 0.01 + index * 0.012, 0.3]}
          turn={index * 0.3 - 0.2}
          color={office === 'permit' ? '#f4f1e6' : '#f0d9d3'}
          round={0.002}
        />
      ))}
      {/* One pen, on a chain, because of last time. */}
      <Rod
        at={[0.22, 0.785, 0.2]}
        radius={0.008}
        height={0.15}
        rotation={[Math.PI / 2, 0, 0.7]}
        color="#1d2a6b"
      />
      <Rod
        at={[0.32, 0.775, 0.02]}
        radius={0.003}
        height={0.34}
        rotation={[Math.PI / 2, 0, 0.25]}
        color={STEEL}
        metal={0.8}
        sides={6}
      />
    </group>
  )
}

function Booth() {
  return (
    <group position={[CORNER.x, 0, CORNER.z]}>
      <Block at={[-0.5, 1.05, 0]} size={[0.8, 2.1, 1]} color="#2e5f86" />
      <Block at={[0.35, 1.05, -0.45]} size={[1, 2.1, 0.08]} color="#2e5f86" />
      <Block at={[0.88, 1.05, 0]} size={[0.06, 2.1, 1]} color="#2e5f86" />
      <Block at={[0, 2.13, 0]} size={[1.84, 0.1, 1.06]} color="#244c6c" />
      {/* The curtain that never closes all the way. */}
      {[0, 1, 2, 3].map((fold) => (
        <Rod
          key={fold}
          at={[0.5 + fold * 0.09, 1.4, 0.46]}
          radius={0.05}
          height={1.25}
          color="#8c2f39"
          rough={0.95}
        />
      ))}
      <Rod at={[0.38, 0.28, 0]} radius={0.17} height={0.56} color={DARK} />
      <Notice
        at={[-0.5, 1.75, 0.506]}
        text="Passbilder"
        size={0.7}
        ink="#ffffff"
        paper="#2e5f86"
      />
      <Notice at={[-0.5, 1.45, 0.506]} text="Nicht lächeln" size={0.6} />
    </group>
  )
}

function CardBoxes({ ready }: { ready: boolean }) {
  return (
    <group position={[BOXES.x, 0, BOXES.z]}>
      <Block
        at={[0, 0.9, 0]}
        size={[1.4, 1.8, 0.5]}
        color="#b9bfc0"
        metal={0.3}
      />
      {[0, 1, 2, 3].flatMap((row) =>
        [0, 1, 2].map((column) => {
          const isOurs = ready && row === 2 && column === 1
          return (
            <group
              key={`${row}${column}`}
              position={[-0.44 + column * 0.44, 0.3 + row * 0.4, 0.255]}
            >
              <Block
                at={[0, 0, 0]}
                size={[0.4, 0.36, 0.02]}
                color="#dfe2e0"
                metal={0.2}
              />
              <Rod
                at={[0.14, 0.1, 0.015]}
                radius={0.018}
                height={0.012}
                rotation={[Math.PI / 2, 0, 0]}
                color={isOurs ? '#35d05c' : '#6d7475'}
                glow={isOurs ? 2 : 0}
                sides={12}
              />
            </group>
          )
        }),
      )}
      <Notice at={[0, 1.96, -0.2]} text="Abholung" size={0.9} />
    </group>
  )
}

function JobBoard() {
  const colors = ['#f7f3e6', '#f3dfa0', '#dbe7ea', '#f0cfc6']
  return (
    <group position={[CORNER.x, 0, -3.5]}>
      <Block at={[0, 1.6, 0]} size={[1.9, 1.3, 0.06]} color="#6f4f30" />
      <Block
        at={[0, 1.6, 0.02]}
        size={[1.78, 1.18, 0.05]}
        color="#c69a63"
        rough={1}
      />
      {Array.from({ length: 11 }, (_, index) => (
        <Block
          key={index}
          at={[
            -0.7 + (index % 4) * 0.46,
            1.98 - Math.floor(index / 4) * 0.37,
            0.05,
          ]}
          size={[0.27, 0.32, 0.006]}
          color={colors[(index * 3) % 4]}
          round={0.002}
        />
      ))}
      <Notice
        at={[0, 2.42, 0]}
        text="Stellenangebote"
        size={1.3}
        ink="#ffffff"
        paper="#b3261e"
      />
      {/* A screen for searching, out of order. */}
      <Block at={[0, 0.45, 0.45]} size={[0.7, 0.9, 0.5]} color="#cfd2d0" />
      <Block
        at={[0, 1.02, 0.42]}
        size={[0.6, 0.38, 0.05]}
        tilt={-0.35}
        color={DARK}
      />
      <group position={[0, 1.03, 0.452]} rotation={[-0.35, 0, 0]}>
        <Notice at={[0, 0, 0]} text="Defekt" size={0.42} />
      </group>
    </group>
  )
}

function Leaflets() {
  const colors = ['#b3261e', '#2e5f86', '#d9b23a', '#3f6b63', '#8a5a83']
  return (
    <group position={[BOXES.x, 0, BOXES.z]}>
      <Block
        at={[0, 0.85, -0.12]}
        size={[1.3, 1.7, 0.05]}
        color="#cfd2d0"
        metal={0.3}
      />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2, 3].map((column) => (
          <Block
            key={`${row}${column}`}
            at={[-0.46 + column * 0.31, 0.55 + row * 0.45, 0]}
            size={[0.2, 0.32, 0.04]}
            tilt={-0.2}
            color={colors[(row * 4 + column * 3) % 5]}
            round={0.004}
          />
        )),
      )}
    </group>
  )
}
