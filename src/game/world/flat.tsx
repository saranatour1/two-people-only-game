import { findItem } from '../../../convex/lib/catalog'
import type { House } from '../types'
import { useLoader } from '@react-three/fiber'
import { SRGBColorSpace, TextureLoader } from 'three'
import { Baked } from './baked'
import { Cloth } from './cloth'
import { Castle, CatTree, ClosedBox, Mouse, Tea, Wand } from './items'
import { FLAT, parcelSpot } from './levels'
import { Ball, Block, Floor, Rod, Sheet, Surface } from './parts'
import { Model, preload } from './real'
import type { Seat } from './seats'

const WHITE = '#efece4'
const PLASTER = '#f1e8d8'
const OAK = '#e8cfae'
const PAINTED = '#f3efe6'
const STEEL = '#b9bdbd'

preload(
  [
    'boots',
    'basket',
    'nightstand',
    'shelves',
    'books',
    'plant-small',
    'clock',
    'plant-tall',
    'table',
    'chair',
    'desk-lamp',
    'stove',
    'pan',
    'cutting-board',
    'croissant',
    'kettle',
    'wine',
    'bowl',
    'apple',
    'tea-set',
    'sofa',
    'pillows',
    'coffee-table',
    'armchair',
    'cabinet',
    'plant-leafy',
    'drawers',
    'easy-chair',
    'side-table',
    'ceiling-lamp',
    'frame-b',
    'box',
  ],
  [
    'parquet',
    'plaster',
    'floor-tiles',
    'wall-tiles',
    'oak',
    'linen',
    'teddy',
    'stone',
  ],
)

export type FlatState = Pick<House, 'boxes'> & {
  /** Item ids of toys the cat actually likes. */
  lovedToys: Array<string>
  /** Parcels still by the door, as [item id, amount]. */
  parcels: Array<[string, number]>
  bowl: 'empty' | 'full'
}

export function Flat({
  boxes,
  lovedToys,
  parcels,
  bowl,
  sofaTaken,
}: FlatState & { sofaTaken: boolean }) {
  return (
    <group>
      <Baked>
        <Shell />
        <Hall />
        <BedCorner />
        <Desk />
        <Kitchen />
        <Living />
      </Baked>
      {/* Beside the sofa while somebody needs the room, or a pet does. */}
      <Model
        name="pillows"
        at={sofaTaken ? [0.85, 0, 0.75] : [0.98, 0.47, 1.75]}
        turn={Math.PI / 2 + 0.2}
        scale={0.8}
      />

      <group position={[FLAT.bowl.x, 0, -2.2]}>
        <Block
          at={[0, 0.006, 0]}
          size={[0.62, 0.012, 0.42]}
          color="#7d8f86"
          scan="linen"
          round={0.004}
        />
        <Rod
          at={[0, 0.05, 0]}
          radius={0.17}
          top={0.14}
          height={0.09}
          color="#f4f2ea"
          rough={0.3}
        />
        <Rod
          at={[0, 0.096, 0]}
          radius={0.12}
          height={0.012}
          color={bowl === 'full' ? '#7a4426' : '#cfd4d2'}
        />
      </group>

      <PedalBin at={[6.1, 0, -4.75]} />
      {/* Cardboard does not go in there. */}
      <group position={[6.52, 0, -4.76]} rotation={[0, 0.25, 0]}>
        <ClosedBox size={0.3} />
      </group>
      {Array.from({ length: boxes }, (_, index) => (
        <group
          key={index}
          position={[6.5, index * 0.32, -3.75]}
          rotation={[0, index * 0.3, 0]}
        >
          <ClosedBox size={0.36} />
        </group>
      ))}

      {parcels.map(([itemId, amount], index) => {
        const { x, z } = parcelSpot(index)
        return (
          <group
            key={itemId}
            position={[x, 0, z]}
            rotation={[0, (index % 3) * 0.15 - 0.15, 0]}
          >
            <ClosedBox size={findItem(itemId)?.kind === 'toy' ? 0.5 : 0.4} />
            {amount > 1 && (
              <group position={[0.02, 0.33, 0]} rotation={[0, 0.4, 0]}>
                <ClosedBox size={0.32} />
              </group>
            )}
          </group>
        )
      })}
      <Toys loved={lovedToys} />
    </group>
  )
}

/** The toy the cat really likes stays out, instead of going back in a parcel. */
function Toys({ loved }: { loved: Array<string> }) {
  const { x, z } = FLAT.toys
  return (
    <group position={[x, 0, z - 0.7]}>
      {loved.includes('tree') && <CatTree />}
      {loved.includes('castle') && <Castle />}
      {loved.includes('wand') && <Wand />}
      {loved.includes('mouse') && <Mouse />}
    </group>
  )
}

function Shell() {
  return (
    <group>
      <Floor at={[0, 0, 0]} size={[14, 10]} scan="parquet" color="#ffffff" />
      <Floor
        at={[3.8, 0.006, -3.95]}
        size={[6.4, 2.1]}
        scan="floor-tiles"
        color="#ffffff"
      />
      <Block at={[0, -0.23, 0]} size={[14.3, 0.24, 10.3]} color="#4a3a2c" />

      {/* Back wall, built around the kitchen window. */}
      <Wall at={[-1.72, 1.35, -5.08]} size={[10.84, 2.7, 0.16]} />
      <Wall at={[6.22, 1.35, -5.08]} size={[1.84, 2.7, 0.16]} />
      <Wall at={[4.5, 0.55, -5.08]} size={[1.6, 1.1, 0.16]} />
      <Wall at={[4.5, 2.5, -5.08]} size={[1.6, 0.4, 0.16]} />
      {/* Left wall, built around the living room window and the front door. */}
      <Wall at={[-7.08, 1.35, -2.35]} size={[0.16, 2.7, 5.3]} />
      <Wall at={[-7.08, 0.45, 1.2]} size={[0.16, 0.9, 1.8]} />
      <Wall at={[-7.08, 2.5, 1.2]} size={[0.16, 0.4, 1.8]} />
      <Wall at={[-7.08, 1.35, 2.75]} size={[0.16, 2.7, 1.3]} />
      <Wall at={[-7.08, 2.39, 3.9]} size={[0.16, 0.62, 1]} />
      <Wall at={[-7.08, 1.35, 4.7]} size={[0.16, 2.7, 0.6]} />
      {/* The sage wall behind the bed. */}
      <Block
        at={[-5.4, 1.35, -4.99]}
        size={[3.1, 2.7, 0.02]}
        color="#8d9c88"
        scan="plaster"
        round={0.002}
      />
      {/* Tiles between the counter and the wall cupboards. */}
      <Sheet
        at={[3.55, 1.26, -5]}
        outline={TILED}
        thick={0.016}
        color="#ffffff"
        scan="wall-tiles"
      />

      <Block
        at={[0, 0.06, -4.98]}
        size={[14, 0.12, 0.025]}
        color={WHITE}
        rough={0.45}
        round={0.008}
      />
      <Block
        at={[-6.985, 0.06, -0.8]}
        size={[0.025, 0.12, 8.4]}
        color={WHITE}
        rough={0.45}
        round={0.008}
      />
      {/* The two cut-away walls. */}
      <Block
        at={[0, 0.02, 5.08]}
        size={[14.3, 0.2, 0.16]}
        color={PLASTER}
        scan="plaster"
      />
      <Block
        at={[7.08, 0.02, 0]}
        size={[0.16, 0.2, 10.3]}
        color={PLASTER}
        scan="plaster"
      />

      <group position={[4.5, 1.7, -5]}>
        <Window width={1.6} height={1.2} sill={0.11} strap={0.95} />
      </group>
      <group position={[-7, 1.6, 1.2]} rotation={[0, Math.PI / 2, 0]}>
        <Window width={1.8} height={1.4} tilted />
      </group>
      {/* Radiator under the window, as in every German living room. */}
      <group position={[-6.9, 0.45, 1.2]}>
        {Array.from({ length: 14 }, (_, index) => (
          <Block
            key={index}
            at={[0, 0, -0.65 + index * 0.1]}
            size={[0.09, 0.55, 0.075]}
            color={WHITE}
            rough={0.3}
            round={0.03}
          />
        ))}
        <Rod
          at={[0, 0.2, 0.75]}
          radius={0.028}
          height={0.09}
          rotation={[Math.PI / 2, 0, 0]}
          color="#ffffff"
          rough={0.3}
        />
      </group>
    </group>
  )
}

/** Around the kitchen window, which starts just above the counter. */
const TILED = [
  [-2.2, -0.35],
  [2.2, -0.35],
  [2.2, 0.35],
  [1.75, 0.35],
  [1.75, -0.2],
  [0.15, -0.2],
  [0.15, 0.35],
  [-2.2, 0.35],
] as const

function Wall({
  at,
  size,
}: {
  at: [number, number, number]
  size: [number, number, number]
}) {
  return (
    <Block at={at} size={size} scan="plaster" color={PLASTER} round={0.004} />
  )
}

/** Tilt-and-turn window: two tall sashes, one handle, a roller shutter above. */
function Window({
  width,
  height,
  tilted = false,
  sill = 0.28,
  strap = height + 0.4,
}: {
  width: number
  height: number
  tilted?: boolean
  /** How far the board below it comes into the room. */
  sill?: number
  /** How long the strap of the shutter is, from the top of the window. */
  strap?: number
}) {
  const sash = width / 2 - 0.05
  const view = useLoader(TextureLoader, '/textures/view.webp')
  view.colorSpace = SRGBColorSpace
  return (
    <group>
      {/* Its top stays below the wall, or you would see it from above. */}
      <mesh position={[0, height / 2 - 0.95, -0.4]}>
        <planeGeometry args={[width + 1.4, 1.9]} />
        <meshBasicMaterial map={view} toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[(side * width) / 4, -height / 2, 0]}
          rotation={[tilted && side === 1 ? 0.13 : 0, 0, 0]}
        >
          {[-1, 1].map((edge) => (
            <Block
              key={edge}
              at={[(edge * (sash - 0.07)) / 2, height / 2, 0]}
              size={[0.07, height, 0.07]}
              color={WHITE}
              rough={0.35}
            />
          ))}
          <Block
            at={[0, 0.035, 0]}
            size={[sash, 0.07, 0.07]}
            color={WHITE}
            rough={0.35}
          />
          <Block
            at={[0, height - 0.035, 0]}
            size={[sash, 0.07, 0.07]}
            color={WHITE}
            rough={0.35}
          />
          <mesh position={[0, height / 2, 0]}>
            <planeGeometry args={[sash - 0.1, height - 0.1]} />
            <meshStandardMaterial
              color="#dbeaf0"
              transparent
              opacity={0.16}
              roughness={0.05}
            />
          </mesh>
          {side === 1 && (
            <Block
              at={[-sash / 2 + 0.035, height / 2, 0.055]}
              size={[0.025, 0.13, 0.03]}
              color={STEEL}
              rough={0.3}
              metal={0.8}
            />
          )}
        </group>
      ))}
      <Block
        at={[0, height / 2 + 0.16, 0.03]}
        size={[width + 0.2, 0.26, 0.1]}
        color={WHITE}
        rough={0.6}
      />
      <Block
        at={[0, -height / 2 - 0.03, sill / 2 - 0.02]}
        size={[width + 0.16, 0.035, sill]}
        color="#e6e2da"
        rough={0.25}
        round={0.01}
      />
      <Block
        at={[width / 2 + 0.16, height / 2 + 0.05 - strap / 2, 0.02]}
        size={[0.02, strap, 0.008]}
        color="#b9ad94"
        round={0.002}
      />
      <Block
        at={[width / 2 + 0.16, height / 2 + 0.15 - strap, 0.03]}
        size={[0.05, 0.16, 0.03]}
        color={WHITE}
      />
    </group>
  )
}

function Hall() {
  return (
    <group>
      <group position={[-7.02, 0, 3.9]}>
        <Block
          at={[0, 1.03, 0]}
          size={[0.06, 2.05, 0.92]}
          color="#efede6"
          rough={0.45}
          round={0.008}
        />
        {[-0.5, 0.5].map((z) => (
          <Block
            key={z}
            at={[0.02, 1.05, z]}
            size={[0.12, 2.12, 0.09]}
            color={WHITE}
            rough={0.45}
          />
        ))}
        <Block
          at={[0.02, 2.12, 0]}
          size={[0.12, 0.09, 1.09]}
          color={WHITE}
          rough={0.45}
        />
        <Block
          at={[0.04, 1.05, -0.36]}
          size={[0.02, 0.24, 0.045]}
          color={STEEL}
          metal={0.8}
          rough={0.3}
        />
        <Rod
          at={[0.09, 1.1, -0.3]}
          radius={0.011}
          height={0.13}
          rotation={[Math.PI / 2, 0, 0]}
          color={STEEL}
          metal={0.8}
          rough={0.3}
        />
        <Rod
          at={[0.04, 1.5, 0]}
          radius={0.014}
          height={0.02}
          rotation={[0, 0, Math.PI / 2]}
          color="#333333"
        />
      </group>
      <Block
        at={[-6.35, 0.012, 3.9]}
        size={[0.55, 0.024, 0.85]}
        color="#8a6b48"
        scan="teddy"
        round={0.008}
      />
      <Block
        at={[-6.99, 1.05, 3.2]}
        size={[0.02, 0.08, 0.08]}
        color="#ffffff"
        rough={0.4}
        round={0.004}
      />

      <group position={[-6.84, 0, 2.6]}>
        {[0.12, 0.32].map((y) => (
          <Block
            key={y}
            at={[0, y, 0]}
            size={[0.28, 0.02, 0.85]}
            color={OAK}
            scan="oak"
            round={0.006}
          />
        ))}
        {[-0.41, 0.41].map((z) => (
          <Block
            key={z}
            at={[0, 0.2, z]}
            size={[0.28, 0.4, 0.02]}
            color={OAK}
            scan="oak"
            round={0.006}
          />
        ))}
        <Model
          name="boots"
          only="rubber_boots_l"
          at={[0.02, 0.33, -0.2]}
          turn={Math.PI / 2}
          scale={0.85}
        />
        <Model
          name="basket"
          at={[0.02, 0.33, 0.22]}
          turn={Math.PI / 2}
          scale={0.85}
        />
        <Block
          at={[-0.13, 1.68, 0]}
          size={[0.025, 0.1, 0.9]}
          color={OAK}
          scan="oak"
        />
        {[-0.3, -0.1, 0.1, 0.3].map((z) => (
          <Rod
            key={z}
            at={[-0.09, 1.68, z]}
            radius={0.01}
            top={0.016}
            height={0.07}
            rotation={[0, 0, -Math.PI / 2 + 0.3]}
            color="#2b2d2e"
            metal={0.7}
            rough={0.4}
          />
        ))}
      </group>
    </group>
  )
}

const DUVETS = ['#d9c4a4', '#7f9399'] as const

/** The duvet over whoever lies in bed, thick enough to go around them. */
export function Covers({ seats }: { seats: ReadonlyArray<Seat> }) {
  return seats
    .filter(({ group }) => group === 'bed')
    .map(({ id, x, side = 0 }) => (
      <Cloth
        key={id}
        at={[x, 0.72, -3.38]}
        size={[0.86, 0.38, 1.34]}
        color={DUVETS[side]}
        seed={side ? 4 : 9}
        creases={0.03}
      />
    ))
}

function BedCorner() {
  return (
    <group>
      <group position={[-6.1, 0, -3.9]}>
        <Block
          at={[0, 0.23, 0]}
          size={[1.72, 0.2, 2.1]}
          color={OAK}
          scan="oak"
        />
        {[-0.8, 0.8].map((x) =>
          [-0.98, 0.98].map((z) => (
            <Block
              key={`${x}${z}`}
              at={[x, 0.07, z]}
              size={[0.07, 0.14, 0.07]}
              color={OAK}
              scan="oak"
            />
          )),
        )}
        <Block
          at={[0, 0.62, -1.03]}
          size={[1.76, 0.95, 0.06]}
          color={OAK}
          scan="oak"
        />
        <Cloth
          at={[0, 0.43, 0.02]}
          size={[1.62, 0.26, 1.98]}
          color="#f4f0e6"
          creases={0.004}
        />
        {/* Two separate duvets: the German way to share a bed. */}
        {[-0.41, 0.41].map((x, side) => (
          <group key={x}>
            <Cloth
              at={[x, 0.6, 0.32]}
              size={[0.84, 0.17, 1.42]}
              color={DUVETS[side]}
              seed={side ? 4 : 9}
              creases={0.026}
            />
            <Cloth
              at={[x, 0.65, -0.68]}
              size={[0.7, 0.2, 0.5]}
              color="#f8f5ec"
              seed={side + 2}
              tilt={0.18}
            />
          </group>
        ))}
      </group>
      <Block
        at={[-5.1, 0.012, -2.9]}
        size={[2, 0.024, 1.3]}
        color="#d9c8ab"
        scan="teddy"
        round={0.01}
      />
      <Model name="nightstand" at={[-4.9, 0, -4.7]} scale={0.9} />
      <Rod
        at={[-4.95, 0.64, -4.74]}
        radius={0.06}
        top={0.035}
        height={0.17}
        color="#a7674c"
        rough={0.35}
      />
      <Rod
        at={[-4.95, 0.82, -4.74]}
        radius={0.14}
        top={0.09}
        height={0.19}
        color="#ffe0ac"
        glow={0.75}
      />
      <pointLight
        position={[-4.95, 0.98, -4.45]}
        color="#ffc27a"
        intensity={1.8}
        distance={3.5}
      />

      <group position={[-6.65, 0, -0.95]}>
        <Block
          at={[0, 1.03, 0]}
          size={[0.58, 2.06, 1.4]}
          color={PAINTED}
          rough={0.45}
          round={0.006}
        />
        {[-0.35, 0.35].map((z) => (
          <group key={z}>
            <Block
              at={[0.3, 1.05, z]}
              size={[0.022, 1.9, 0.68]}
              color={PAINTED}
              rough={0.45}
              round={0.004}
            />
            {/* A raised panel in each half of the door. */}
            {[0.55, 1.5].map((y) => (
              <Block
                key={y}
                at={[0.312, y, z]}
                size={[0.014, 0.78, 0.5]}
                color={PAINTED}
                rough={0.45}
                round={0.006}
              />
            ))}
            <Rod
              at={[0.345, 1.02, z > 0 ? 0.06 : -0.06]}
              radius={0.009}
              height={0.16}
              color="#a38a5c"
              metal={0.9}
              rough={0.35}
            />
          </group>
        ))}
        <Model
          name="basket"
          at={[0, 2.06, 0.3]}
          turn={Math.PI / 2}
          scale={1.3}
        />
      </group>

      {[-4.43, -3.33].map((z) => (
        <Model key={z} name="shelves" at={[-3.85, 0, z]} />
      ))}
      {BOOKS.map(([y, z, height, thickness, color]) => (
        <Block
          key={`${y}${z}`}
          at={[0.03 - 3.85, y + height / 2, z]}
          size={[0.17, height, thickness]}
          color={color}
          scan="linen"
          round={0.005}
        />
      ))}
      <Model name="books" at={[-3.95, 1.55, -4.2]} turn={Math.PI / 2} />
      <Model name="plant-small" at={[-3.85, 1.55, -3.1]} scale={1.2} />
      <Model name="clock" at={[-4, 1.75, -4.95]} />
      <Model name="plant-tall" at={[-3.1, 0, -4.5]} scale={1.15} />
    </group>
  )
}

const SPINES = [
  '#7a3b2e',
  '#2f5f73',
  '#d2b260',
  '#4d6259',
  '#b8b0a0',
  '#543a55',
]
/** Every shelf is filled unevenly, as [height, z, tall, thick, colour]. */
const BOOKS = [0.05, 0.41, 0.79, 1.16].flatMap((y, shelf) =>
  [-4.43, -3.33].flatMap((middle, unit) => {
    const row: Array<[number, number, number, number, string]> = []
    let z = middle - 0.46
    for (let index = shelf * 5 + unit * 11; z < middle + 0.3; index++) {
      const thickness = 0.022 + ((index * 7) % 5) * 0.007
      // A gap here and there, where a book is being read.
      if (index % 9 !== 4)
        row.push([
          y,
          z + thickness / 2,
          0.19 + ((index * 5) % 7) * 0.014,
          thickness,
          SPINES[(index * 5) % SPINES.length],
        ])
      z += index % 9 === 4 ? 0.09 : thickness + 0.002
    }
    return row
  }),
)

function Desk() {
  return (
    <group position={[-1.9, 0, -4.6]}>
      <Model name="table" scale={[1.4, 0.94, 1]} />
      <Model name="chair" at={[0.05, 0, 0.62]} turn={Math.PI - 0.25} />
      <Model name="desk-lamp" at={[-0.62, 0.84, -0.1]} turn={0.9} />
      <Model name="plant-small" at={[0.62, 0.75, -0.15]} />
      <Block
        at={[0, 1.13, -0.16]}
        size={[0.82, 0.48, 0.03]}
        color="#1d2122"
        rough={0.35}
      />
      <mesh position={[0, 1.13, -0.142]}>
        <planeGeometry args={[0.78, 0.44]} />
        <meshStandardMaterial
          color="#f6f9f8"
          emissive="#bfe3e6"
          emissiveIntensity={0.55}
        />
      </mesh>
      {[-0.25, 0, 0.25].map((x) =>
        [1.23, 1.05].map((y) => (
          <mesh key={`${x}${y}`} position={[x, y, -0.14]}>
            <planeGeometry args={[0.19, 0.13]} />
            <meshBasicMaterial color={x + y > 1.1 ? '#1b6268' : '#c96a43'} />
          </mesh>
        )),
      )}
      <Rod at={[0, 0.82, -0.17]} radius={0.03} height={0.14} color="#1d2122" />
      <Block
        at={[0, 0.765, -0.14]}
        size={[0.26, 0.012, 0.18]}
        color="#1d2122"
      />
      <Block
        at={[0, 0.77, 0.12]}
        size={[0.44, 0.018, 0.14]}
        color="#d8dadb"
        rough={0.5}
        round={0.008}
      />
      <Block
        at={[0.33, 0.77, 0.12]}
        size={[0.06, 0.025, 0.1]}
        color="#d8dadb"
        rough={0.5}
        round={0.012}
      />
    </group>
  )
}

function Kitchen() {
  return (
    <group>
      <group position={[1, 0, -4.62]}>
        <Block
          at={[0, 0.95, 0]}
          size={[0.7, 1.9, 0.7]}
          color="#eef0ee"
          rough={0.3}
          round={0.03}
        />
        <Block
          at={[0, 0.62, 0.352]}
          size={[0.68, 0.008, 0.01]}
          color="#a9adab"
        />
        <Rod
          at={[-0.28, 1.1, 0.38]}
          radius={0.012}
          height={0.5}
          color={STEEL}
          metal={0.9}
          rough={0.3}
        />
      </group>
      <group position={[3.55, 0, -4.68]}>
        {/* The counter runs either side of the stove. */}
        {[
          [-1.89, 0.62],
          [0.63, 3.14],
        ].map(([x, width]) => (
          <Block
            key={x}
            at={[x, 0.06, -0.03]}
            size={[width, 0.12, 0.5]}
            color="#4a4a46"
          />
        ))}
        {/* The cupboard under the sink is lower, to leave room for it. */}
        {[
          [-1.89, 0.62, 0.86],
          [-0.15, 1.58, 0.86],
          [0.91, 0.54, 0.68],
          [1.69, 1.02, 0.86],
        ].map(([x, width, top]) => (
          <Block
            key={x}
            at={[x, (0.1 + top) / 2, 0]}
            size={[width, top - 0.1, 0.58]}
            color={PAINTED}
            rough={0.5}
            round={0.006}
          />
        ))}
        <Block
          at={[0.91, 0.77, 0.28]}
          size={[0.54, 0.18, 0.02]}
          color={PAINTED}
          rough={0.5}
          round={0.006}
        />
        <Block
          at={[-1.89, 0.88, 0.01]}
          size={[0.64, 0.04, 0.64]}
          color={OAK}
          scan="oak"
          round={0.006}
        />
        <Sheet
          at={[0.63, 0.86, 0]}
          outline={WORKTOP}
          hole={WORKTOP_HOLE}
          thick={0.04}
          lies
          color={OAK}
          scan="oak"
        />
        <Sink />
        <Model name="stove" at={[-1.26, 0, -0.02]} scale={[1.16, 1.04, 1]} />
        <Model name="pan" at={[-1.12, 0.9, 0.12]} turn={0.5} />
        {Array.from({ length: 7 }, (_, index) => {
          const x = -1.89 + index * 0.63
          // The stove stands in the second gap.
          if (index === 1) return null
          return (
            <group key={index} position={[x, 0.48, 0.3]}>
              <Block
                at={[0, 0, 0]}
                size={[0.615, 0.73, 0.02]}
                color="#9aa69c"
                rough={0.5}
                round={0.004}
              />
              <Block
                at={[0, -0.02, 0.008]}
                size={[0.47, 0.54, 0.014]}
                color="#9aa69c"
                rough={0.5}
                round={0.005}
              />
              <Rod
                at={[0, 0.3, 0.03]}
                radius={0.007}
                height={0.2}
                rotation={[0, 0, Math.PI / 2]}
                color={STEEL}
                metal={0.9}
                rough={0.3}
              />
            </group>
          )
        })}
        <Model name="cutting-board" at={[-0.4, 0.9, 0.06]} turn={0.2} />
        <Model name="croissant" at={[-0.46, 0.935, 0.04]} turn={0.5} />
        <Model name="croissant" at={[-0.32, 0.935, 0.1]} turn={-0.6} />
        <Model name="kettle" at={[0.2, 0.9, 0.02]} turn={-0.6} />
        {/* In the corner beyond the window. */}
        {(
          [
            ['bordeaux', 2.02, -0.2],
            ['alsace', 2.12, -0.17],
            ['burgundy', 2.05, -0.08],
          ] as const
        ).map(([wine, x, z]) => (
          <Model
            key={wine}
            name="wine"
            only={`wine_bottles_01_${wine}`}
            at={[x, 0.9, z]}
            scale={0.95}
          />
        ))}
        <Block
          at={[-1.75, 1.95, -0.13]}
          size={[0.86, 0.7, 0.34]}
          color="#9aa69c"
          rough={0.5}
          round={0.006}
        />
        {/* Up to the window, and not in front of it. */}
        <Block
          at={[-0.28, 1.95, -0.13]}
          size={[0.6, 0.7, 0.34]}
          color="#9aa69c"
          rough={0.5}
          round={0.006}
        />
        <Block
          at={[-0.95, 1.75, -0.08]}
          size={[0.62, 0.08, 0.44]}
          color={STEEL}
          rough={0.35}
          metal={0.85}
        />
        <Block
          at={[-0.95, 2.08, -0.15]}
          size={[0.26, 0.6, 0.26]}
          color={STEEL}
          rough={0.35}
          metal={0.85}
        />
      </group>

      <group position={[6.78, 0, 0.3]}>
        <Block
          at={[0, 0.13, 0]}
          size={[0.3, 0.26, 0.4]}
          color="#2e6b3f"
          rough={0.6}
        />
        {[-0.08, 0.08].map((x) =>
          [-0.13, 0, 0.13].map((z) => (
            <Rod
              key={`${x}${z}`}
              at={[x, 0.29, z]}
              radius={0.03}
              top={0.013}
              height={0.14}
              color="#5b3a1c"
              rough={0.15}
              sides={12}
            />
          )),
        )}
      </group>

      <group position={[3.9, 0, -1.7]}>
        <Model name="table" scale={[1.45, 0.94, 1.25]} />
        {[-0.4, 0.4].map((x) =>
          [-1, 1].map((side) => (
            <Model
              key={`${x}${side}`}
              name="chair"
              at={[x + side * 0.03, 0, side * 0.66]}
              turn={(side > 0 ? Math.PI : 0) + x * 0.25}
            />
          )),
        )}
        <Model name="bowl" at={[-0.28, 0.75, 0]} scale={1.1} />
        {[
          [-0.33, 0.772, 0.03],
          [-0.24, 0.772, -0.05],
          [-0.24, 0.772, 0.05],
        ].map((at) => (
          <Model
            key={`${at[0]}${at[2]}`}
            name="apple"
            at={[at[0], at[1], at[2]]}
            turn={at[0] * 40}
            scale={0.8}
          />
        ))}
      </group>
    </group>
  )
}

const rectangle = (left: number, right: number, low: number, high: number) =>
  [
    [left, low],
    [right, low],
    [right, high],
    [left, high],
  ] as const
/** Seen from above, so what is further back counts as higher. */
const WORKTOP = rectangle(-1.58, 1.58, -0.33, 0.31)
const WORKTOP_HOLE = rectangle(0.04, 0.52, -0.21, 0.16)
const RIM = rectangle(-0.28, 0.72, -0.27, 0.24)
const BASIN = rectangle(-0.21, 0.21, -0.18, 0.13)

/** A steel sink with a board to drain on, let into the counter. */
function Sink() {
  const steel = { color: '#c2c8c9', rough: 0.36, metal: 0.55 }
  const deep = 0.17
  return (
    <group position={[0.91, 0.9, 0]}>
      <Sheet
        at={[0, 0, 0]}
        outline={RIM}
        hole={BASIN}
        thick={0.006}
        lies
        {...steel}
      />
      {[-0.215, 0.215].map((x) => (
        <Block
          key={x}
          at={[x, 0.003 - deep / 2, 0.025]}
          size={[0.01, deep, 0.33]}
          round={0.002}
          {...steel}
        />
      ))}
      {[-0.135, 0.185].map((z) => (
        <Block
          key={z}
          at={[0, 0.003 - deep / 2, z]}
          size={[0.44, deep, 0.01]}
          round={0.002}
          {...steel}
        />
      ))}
      <Block
        at={[0, -deep, 0.025]}
        size={[0.44, 0.01, 0.33]}
        round={0.002}
        {...steel}
      />
      <Rod
        at={[0, 0.006 - deep, 0.025]}
        radius={0.04}
        height={0.006}
        color="#5c6262"
        rough={0.4}
        metal={0.9}
      />
      {Array.from({ length: 7 }, (_, index) => (
        <Rod
          key={index}
          at={[0.3 + index * 0.058, 0.004, 0.02]}
          radius={0.005}
          height={0.38}
          rotation={[Math.PI / 2, 0, 0]}
          sides={8}
          {...steel}
        />
      ))}
      {/* The tap stands behind it and bends over. */}
      <group position={[0, 0.006, -0.19]}>
        <Rod at={[0, 0.012, 0]} radius={0.026} height={0.024} {...steel} />
        <Rod at={[0, 0.1, 0]} radius={0.013} height={0.2} {...steel} />
        <mesh
          position={[0, 0.2, 0.075]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
          receiveShadow
        >
          <torusGeometry args={[0.075, 0.013, 12, 24, Math.PI]} />
          <Surface {...steel} />
        </mesh>
        <Rod at={[0, 0.18, 0.15]} radius={0.014} height={0.04} {...steel} />
        <Rod
          at={[0.045, 0.05, 0]}
          radius={0.007}
          height={0.08}
          rotation={[0, 0, Math.PI / 2 - 0.35]}
          {...steel}
        />
      </group>
    </group>
  )
}

function Living() {
  return (
    <group>
      <Block
        at={[3.2, 0.01, 2.5]}
        size={[3.4, 0.02, 3.2]}
        color="#e9dcc4"
        scan="teddy"
        round={0.009}
      />
      <Model name="sofa" at={[1, 0, 2.3]} turn={Math.PI / 2} scale={1.2} />
      <Model name="coffee-table" at={[2.5, 0.02, 2.3]} scale={0.68} />
      {/* Tea for two. What people put down here goes on the free side. */}
      <group position={[2.5, 0.352, 2.3]}>
        <Tea piece="pot" at={[0.08, 0, -0.2]} turn={0.9} />
        <Tea piece="saucer" at={[-0.2, 0, -0.17]} />
        <Tea piece="cup" at={[-0.2, 0.005, -0.17]} turn={-1.9} />
        <Tea piece="saucer" at={[-0.24, 0, 0.16]} />
        <Tea piece="cup" at={[-0.24, 0.005, 0.16]} turn={-1.2} />
      </group>

      <Model name="armchair" at={[-6.1, 0, 1.2]} turn={Math.PI / 2 - 0.2} />
      <Block
        at={[-5.6, 0.012, 1.3]}
        size={[1.7, 0.024, 2]}
        color="#b98f72"
        scan="teddy"
        round={0.01}
      />
      <group position={[-6.65, 0, 0.3]}>
        <Rod
          at={[0, 0.015, 0]}
          radius={0.15}
          height={0.03}
          color="#8f7a4e"
          metal={0.9}
          rough={0.35}
        />
        <Rod
          at={[0, 0.75, 0]}
          radius={0.012}
          height={1.5}
          color="#8f7a4e"
          metal={0.9}
          rough={0.35}
        />
        <Rod
          at={[0, 1.55, 0]}
          radius={0.2}
          top={0.13}
          height={0.26}
          color="#ffe0ac"
          glow={0.8}
        />
        <pointLight
          position={[0.2, 1.4, 0.2]}
          color="#ffc27a"
          intensity={3}
          distance={4.5}
        />
      </group>
      <Model name="cabinet" at={[6.7, 0, 2.3]} turn={-Math.PI / 2} />
      <Model name="plant-small" at={[6.7, 0.68, 3.1]} scale={1.3} />
      <Model name="basket" at={[6.7, 0.68, 1.5]} turn={1.4} />
      <Model name="bowl" at={[6.68, 0.68, 2.3]} />
      <Model name="plant-leafy" at={[6.45, 0, 4.4]} scale={1.2} />
      <Model name="plant-leafy" at={[-6.5, 0, 0.0]} turn={2} />

      <Picture at={[-6.99, 1.7, -2.2]} turn={Math.PI / 2} />
      <Picture at={[-1.6, 1.95, -4.99]} />
      <Model name="drawers" at={[-0.3, 0, -4.72]} />
      <Model name="plant-small" at={[0.05, 1.13, -4.7]} />
      <Model name="wine" at={[-0.5, 1.45, -4.72]} scale={0.9} />
      {/* The phone on its base. */}
      <Block
        at={[-0.3, 1.145, -4.62]}
        size={[0.11, 0.03, 0.1]}
        color="#26292a"
        rough={0.4}
      />
      <Block
        at={[-0.3, 1.23, -4.63]}
        size={[0.05, 0.17, 0.028]}
        color="#17191b"
        rough={0.3}
        tilt={-0.16}
      />
      <Model name="easy-chair" at={[3.9, 0.02, 3.55]} turn={Math.PI + 0.45} />
      <Model name="side-table" at={[4.62, 0.02, 3.5]} turn={0.3} scale={0.9} />
      <Model name="plant-small" at={[4.62, 0.51, 3.5]} turn={1} />
      <Block
        at={[-2, 0.012, 1.2]}
        size={[3.4, 0.024, 2.6]}
        color="#8d9a9c"
        scan="teddy"
        round={0.01}
      />
    </group>
  )
}

/** Glass globe over the table. Outside the shadow pass, or it would blot the table out. */
export function TableLamp() {
  return (
    <group position={[3.9, 1.45, -1.7]}>
      <Model name="ceiling-lamp" />
      <pointLight
        position={[0, 0.2, 0]}
        color="#ffc27a"
        intensity={3}
        distance={4}
      />
    </group>
  )
}

export function Carrier({ open }: { open: boolean }) {
  const { x, z } = FLAT.carrier
  return (
    <group position={[x, 0, z]} rotation={[0, 0.7, 0]}>
      <Block
        at={[0, 0.03, 0]}
        size={[0.5, 0.05, 0.72]}
        color="#c9cdc9"
        rough={0.5}
      />
      {[-0.24, 0.24].map((side) => (
        <Block
          key={side}
          at={[side, 0.24, 0]}
          size={[0.03, 0.42, 0.72]}
          color="#c9cdc9"
          rough={0.5}
        />
      ))}
      <Block
        at={[0, 0.24, -0.35]}
        size={[0.5, 0.42, 0.03]}
        color="#c9cdc9"
        rough={0.5}
      />
      <Block
        at={[0, 0.46, 0]}
        size={[0.52, 0.06, 0.74]}
        color="#1b6268"
        rough={0.5}
        round={0.03}
      />
      <Rod
        at={[0, 0.54, 0]}
        radius={0.016}
        height={0.26}
        rotation={[Math.PI / 2, 0, 0]}
        color="#1b6268"
      />
      <group position={[-0.22, 0.24, 0.36]} rotation={[0, open ? -2 : 0, 0]}>
        {[0.04, 0.12, 0.2, 0.28, 0.36].map((bar) => (
          <Rod
            key={bar}
            at={[bar + 0.02, 0, 0]}
            radius={0.008}
            height={0.38}
            color="#4a5254"
            metal={0.6}
            sides={8}
          />
        ))}
      </group>
      {!open &&
        [-0.07, 0.07].map((eye) => (
          <Ball
            key={eye}
            at={[eye, 0.25, 0.2]}
            size={0.022}
            color="#d9e87c"
            glow={1.2}
          />
        ))}
    </group>
  )
}

/** A framed photograph behind glass. */
function Picture({
  at,
  turn = 0,
}: {
  at: [number, number, number]
  turn?: number
}) {
  const view = useLoader(TextureLoader, '/textures/view.webp')
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Model name="frame-b" scale={1.2} />
      <mesh position={[0, -0.036, 0.024]}>
        <planeGeometry args={[0.74, 0.43]} />
        <meshStandardMaterial map={view} roughness={0.25} />
      </mesh>
    </group>
  )
}

/** What a German kitchen has: brushed steel, and a pedal for the lid. */
const PedalBin = ({ at }: { at: [number, number, number] }) => (
  <group position={at}>
    <Rod at={[0, 0.03, 0]} radius={0.162} height={0.06} color="#26292a" />
    <Rod
      at={[0, 0.33, 0]}
      radius={0.155}
      height={0.54}
      sides={40}
      color={STEEL}
      rough={0.35}
      metal={0.8}
    />
    <Rod at={[0, 0.61, 0]} radius={0.16} height={0.03} color="#26292a" />
    <Rod
      at={[0, 0.645, 0]}
      radius={0.158}
      top={0.12}
      height={0.045}
      sides={40}
      color={STEEL}
      rough={0.35}
      metal={0.8}
    />
    <Block at={[0, 0.63, -0.16]} size={[0.12, 0.05, 0.04]} color="#26292a" />
    <Block
      at={[0, 0.035, 0.185]}
      size={[0.1, 0.018, 0.08]}
      color="#26292a"
      round={0.008}
    />
  </group>
)
