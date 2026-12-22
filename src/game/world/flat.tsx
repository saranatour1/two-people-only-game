import { findItem } from '../../../convex/lib/catalog'
import type { House } from '../types'
import { Castle, CatTree, ClosedBox, Mouse, Wand } from './items'
import { FLAT, parcelSpot } from './levels'
import { Ball, Block, Rod, Surface } from './parts'
import { fabric, planks, rug, sign, street, tiles, woodchip } from './textures'

const WHITE = '#f1efe8'
const WALL = '#ece6da'
const OAK = '#b98a56'
const WALNUT = '#6e4a32'
const STEEL = '#b9bdbd'

export type FlatState = Pick<House, 'boxes'> & {
  /** Item ids of toys the cat actually likes. */
  lovedToys: Array<string>
  /** Parcels still by the door, as [item id, amount]. */
  parcels: Array<[string, number]>
  bowl: 'empty' | 'full'
}

export function Flat({ boxes, lovedToys, parcels, bowl }: FlatState) {
  return (
    <group>
      <Shell />
      <Hall />
      <BedCorner />
      <Desk />
      <Kitchen />
      <Living />

      <group position={[FLAT.bowl.x, 0, -2.2]}>
        <Block
          at={[0, 0.006, 0]}
          size={[0.62, 0.012, 0.42]}
          color="#5f7a74"
          rough={1}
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

      <group position={[6.2, 0, -4.65]}>
        <Rod
          at={[0, 0.33, 0]}
          radius={0.19}
          top={0.22}
          height={0.66}
          color={STEEL}
          rough={0.35}
          metal={0.8}
        />
        <group position={[0.02, 0.6, 0]} rotation={[0.35, 0.5, 0.3]}>
          <ClosedBox size={0.32} />
        </group>
      </group>
      {Array.from({ length: boxes }, (_, index) => (
        <group
          key={index}
          position={[6.55, index * 0.27, -3.75]}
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial
          map={planks()}
          bumpMap={planks()}
          bumpScale={0.6}
          roughness={0.5}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[3.8, 0.004, -3.95]}
        receiveShadow
      >
        <planeGeometry args={[6.4, 2.1]} />
        <meshStandardMaterial map={tiles()} roughness={0.35} />
      </mesh>
      <Block at={[0, -0.13, 0]} size={[14.3, 0.24, 10.3]} color="#4a3a2c" />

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
        color="#7f9486"
        rough={0.95}
        round={0.002}
      />

      <Block
        at={[0, 0.04, -4.98]}
        size={[14, 0.08, 0.04]}
        color={WHITE}
        rough={0.5}
        round={0.008}
      />
      <Block
        at={[-6.98, 0.04, -0.75]}
        size={[0.04, 0.08, 8.3]}
        color={WHITE}
        rough={0.5}
        round={0.008}
      />
      {/* The two cut-away walls. */}
      <Block at={[0, 0.06, 5.08]} size={[14.3, 0.16, 0.16]} color={WALL} />
      <Block at={[7.08, 0.06, 0]} size={[0.16, 0.16, 10.3]} color={WALL} />

      <group position={[4.5, 1.7, -5]}>
        <Window width={1.6} height={1.2} />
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
            rough={0.4}
            round={0.02}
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

function Wall({
  at,
  size,
}: {
  at: [number, number, number]
  size: [number, number, number]
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <Surface color={WALL} rough={0.95} bump={woodchip()} />
    </mesh>
  )
}

/** Tilt-and-turn window: two tall sashes, one handle, a roller shutter above. */
function Window({
  width,
  height,
  tilted = false,
}: {
  width: number
  height: number
  tilted?: boolean
}) {
  const sash = width / 2 - 0.05
  return (
    <group>
      {/* Its top stays below the wall, or you would see it from above. */}
      <mesh position={[0, height / 2 - 1.05, -0.32]}>
        <planeGeometry args={[width + 0.7, 2.2]} />
        <meshBasicMaterial map={street()} toneMapped={false} />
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
        at={[0, -height / 2 - 0.03, 0.12]}
        size={[width + 0.16, 0.035, 0.28]}
        color="#e6e2da"
        rough={0.25}
        round={0.01}
      />
      <Block
        at={[width / 2 + 0.16, -0.35, 0.02]}
        size={[0.02, height + 0.4, 0.008]}
        color="#b9ad94"
        round={0.002}
      />
      <Block
        at={[width / 2 + 0.16, -height / 2 - 0.25, 0.03]}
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
        at={[-6.35, 0.01, 3.9]}
        size={[0.55, 0.02, 0.85]}
        color="#6d5a40"
        rough={1}
        round={0.006}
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
            rough={0.5}
            round={0.006}
          />
        ))}
        {[-0.41, 0.41].map((z) => (
          <Block
            key={z}
            at={[0, 0.2, z]}
            size={[0.28, 0.4, 0.02]}
            color={OAK}
            rough={0.5}
            round={0.006}
          />
        ))}
        {[
          [-0.26, '#3b4a63'],
          [0, '#d9d3c4'],
          [0.25, '#7a3b2e'],
        ].map(([z, color]) => (
          <group key={color} position={[0.02, 0.38, Number(z)]}>
            <Block
              at={[0, 0, -0.05]}
              size={[0.24, 0.09, 0.085]}
              color={String(color)}
              round={0.035}
            />
            <Block
              at={[0.01, 0, 0.05]}
              size={[0.24, 0.09, 0.085]}
              color={String(color)}
              round={0.035}
            />
          </group>
        ))}
        <Block
          at={[-0.12, 1.68, 0]}
          size={[0.03, 0.09, 0.9]}
          color={OAK}
          rough={0.5}
        />
        <Block
          at={[-0.04, 1.27, -0.22]}
          size={[0.13, 0.78, 0.38]}
          color="#e0b02c"
          rough={0.6}
          round={0.06}
        />
        <Block
          at={[-0.04, 1.3, 0.22]}
          size={[0.13, 0.72, 0.36]}
          color="#33475a"
          rough={0.95}
          round={0.06}
          bump={fabric()}
        />
      </group>
    </group>
  )
}

function BedCorner() {
  return (
    <group>
      <group position={[-6.1, 0, -3.9]}>
        <Block
          at={[0, 0.2, 0]}
          size={[1.7, 0.24, 2.1]}
          color={OAK}
          rough={0.55}
        />
        <Block
          at={[0, 0.6, -1.03]}
          size={[1.76, 0.9, 0.07]}
          color={OAK}
          rough={0.55}
          round={0.03}
        />
        <Block
          at={[0, 0.4, 0.02]}
          size={[1.62, 0.22, 2]}
          color="#f4f1ea"
          rough={0.95}
          round={0.07}
        />
        {/* Two separate duvets: the German way to share a bed. */}
        {[-0.41, 0.41].map((x, side) => (
          <group key={x}>
            <Block
              at={[x, 0.54, 0.34]}
              size={[0.78, 0.14, 1.36]}
              color={side ? '#8fa3a6' : '#d8c3a5'}
              rough={0.98}
              round={0.065}
              bump={fabric()}
            />
            <Block
              at={[x, 0.58, -0.66]}
              size={[0.66, 0.16, 0.44]}
              color="#fbf9f4"
              rough={0.98}
              round={0.075}
            />
          </group>
        ))}
      </group>
      <Block
        at={[-4.95, 0.25, -4.72]}
        size={[0.44, 0.5, 0.4]}
        color={OAK}
        rough={0.55}
      />
      <Rod
        at={[-4.95, 0.6, -4.74]}
        radius={0.05}
        height={0.2}
        color="#8a5a44"
        rough={0.4}
      />
      <Rod
        at={[-4.95, 0.78, -4.74]}
        radius={0.15}
        top={0.1}
        height={0.2}
        color="#ffe0ac"
        glow={0.75}
      />
      <pointLight
        position={[-4.95, 0.95, -4.5]}
        color="#ffc27a"
        intensity={1.6}
        distance={3.5}
      />

      <group position={[-6.65, 0, -0.95]}>
        <Block
          at={[0, 1.03, 0]}
          size={[0.6, 2.06, 1.4]}
          color={WHITE}
          rough={0.5}
        />
        {[-0.35, 0.35].map((z) => (
          <group key={z}>
            <Block
              at={[0.305, 1.05, z]}
              size={[0.02, 1.92, 0.67]}
              color="#f8f6f0"
              rough={0.45}
              round={0.008}
            />
            <Rod
              at={[0.33, 1.05, z > 0 ? 0.07 : -0.07]}
              radius={0.01}
              height={0.3}
              color={STEEL}
              metal={0.8}
              rough={0.3}
            />
          </group>
        ))}
        <Block
          at={[-0.02, 2.17, 0.2]}
          size={[0.44, 0.22, 0.6]}
          color="#a98f6a"
          rough={0.95}
        />
      </group>

      <group position={[-3.85, 0, -4.1]}>
        {[0.02, 0.38, 0.74, 1.1].map((y) => (
          <Block
            key={y}
            at={[0, y, 0]}
            size={[0.34, 0.03, 1.6]}
            color={OAK}
            rough={0.55}
            round={0.006}
          />
        ))}
        {[-0.79, 0, 0.79].map((z) => (
          <Block
            key={z}
            at={[0, 0.56, z]}
            size={[0.34, 1.1, 0.03]}
            color={OAK}
            rough={0.55}
            round={0.006}
          />
        ))}
        {BOOKS.map(([y, z, height, color]) => (
          <Block
            key={`${y}${z}`}
            at={[0.02, y + height / 2 + 0.015, z]}
            size={[0.2, height, 0.045]}
            color={color}
            rough={0.8}
            round={0.006}
          />
        ))}
        <Ball
          at={[0, 1.24, 0.45]}
          size={[0.1, 0.12, 0.1]}
          color="#c9785a"
          rough={0.6}
        />
      </group>
      <Plant x={-3.2} z={-4.6} />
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
const BOOKS = [0.02, 0.38, 0.74].flatMap((y, shelf) =>
  Array.from({ length: 16 }, (_, index): [number, number, number, string] => [
    y,
    -0.73 + index * 0.05 + (index > 7 ? 0.42 : 0),
    0.2 + ((index * 7 + shelf * 3) % 5) * 0.022,
    SPINES[(index * 5 + shelf) % SPINES.length],
  ]),
)

function Plant({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Rod
        at={[0, 0.17, 0]}
        radius={0.15}
        top={0.2}
        height={0.34}
        color="#e8e4da"
        rough={0.6}
      />
      <Rod
        at={[0, 0.335, 0]}
        radius={0.18}
        height={0.02}
        color="#3b2b20"
        rough={1}
      />
      {Array.from({ length: 13 }, (_, index) => {
        const turn = index * 2.4
        const lean = 0.25 + (index % 4) * 0.17
        return (
          <group key={index} position={[0, 0.34, 0]} rotation={[0, turn, 0]}>
            <mesh
              position={[0, 0.42, lean * 0.42]}
              rotation={[lean, 0, 0]}
              scale={[0.075, 0.45, 0.018]}
              castShadow
            >
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial
                color={index % 2 ? '#3f6f46' : '#2f5b3b'}
                roughness={0.55}
              />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function Desk() {
  return (
    <group position={[-1.9, 0, -4.6]}>
      <Block
        at={[0, 0.74, 0]}
        size={[1.6, 0.04, 0.7]}
        color={WALNUT}
        rough={0.45}
      />
      {[-0.74, 0.74].map((x) =>
        [-0.3, 0.3].map((z) => (
          <Rod
            key={`${x}${z}`}
            at={[x, 0.36, z]}
            radius={0.02}
            height={0.72}
            color="#2b2d2e"
            rough={0.5}
            metal={0.5}
          />
        )),
      )}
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
      <Rod
        at={[-0.6, 0.81, 0.1]}
        radius={0.04}
        height={0.1}
        color="#c96a43"
        rough={0.5}
      />
      <group position={[0, 0, 0.55]}>
        <Block
          at={[0, 0.47, 0]}
          size={[0.46, 0.07, 0.42]}
          color="#33475a"
          rough={0.95}
          round={0.03}
        />
        <Block
          at={[0, 0.78, 0.2]}
          size={[0.42, 0.42, 0.05]}
          color="#33475a"
          rough={0.95}
          round={0.025}
        />
        <Rod
          at={[0, 0.25, 0]}
          radius={0.025}
          height={0.4}
          color={STEEL}
          metal={0.8}
          rough={0.35}
        />
        <Rod at={[0, 0.04, 0]} radius={0.24} height={0.03} color="#2b2d2e" />
      </group>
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
        <Block at={[0, 0.06, -0.03]} size={[4.36, 0.12, 0.5]} color="#4a4a46" />
        <Block
          at={[0, 0.48, 0]}
          size={[4.4, 0.76, 0.58]}
          color="#e9e7df"
          rough={0.5}
          round={0.006}
        />
        {Array.from({ length: 7 }, (_, index) => {
          const x = -1.89 + index * 0.63
          return index === 1 ? (
            <group key={index} position={[x, 0.48, 0.3]}>
              <Block
                at={[0, 0, 0]}
                size={[0.6, 0.72, 0.02]}
                color="#26292a"
                rough={0.25}
                metal={0.3}
              />
              <Rod
                at={[0, 0.22, 0.04]}
                radius={0.01}
                height={0.48}
                rotation={[0, 0, Math.PI / 2]}
                color={STEEL}
                metal={0.9}
                rough={0.3}
              />
            </group>
          ) : (
            <group key={index} position={[x, 0.48, 0.3]}>
              <Block
                at={[0, 0, 0]}
                size={[0.615, 0.73, 0.02]}
                color="#f3f1ea"
                rough={0.45}
                round={0.006}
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
        <Block
          at={[0, 0.89, 0.01]}
          size={[4.44, 0.04, 0.64]}
          color={OAK}
          rough={0.45}
          round={0.008}
        />
        <Block
          at={[-1.26, 0.915, 0]}
          size={[0.58, 0.012, 0.5]}
          color="#17191a"
          rough={0.12}
        />
        {/* Sink and tap, under the window. */}
        <Block
          at={[0.95, 0.912, 0.02]}
          size={[0.62, 0.012, 0.42]}
          color="#9fa5a5"
          rough={0.3}
          metal={0.9}
        />
        <Rod
          at={[0.95, 1.02, -0.2]}
          radius={0.016}
          height={0.24}
          color={STEEL}
          metal={0.9}
          rough={0.2}
        />
        <Rod
          at={[0.95, 1.14, -0.11]}
          radius={0.013}
          height={0.2}
          rotation={[Math.PI / 2, 0, 0]}
          color={STEEL}
          metal={0.9}
          rough={0.2}
        />
        {/* Bread on a board, and a filter coffee machine. */}
        <Block
          at={[-0.35, 0.922, 0.05]}
          size={[0.44, 0.025, 0.28]}
          color="#d5ab74"
          rough={0.7}
        />
        <Ball
          at={[-0.35, 1, 0.05]}
          size={[0.17, 0.09, 0.11]}
          color="#6b4023"
          rough={0.95}
        />
        <group position={[1.85, 0.91, -0.05]}>
          <Block
            at={[0, 0.16, -0.08]}
            size={[0.2, 0.32, 0.1]}
            color="#26292a"
            rough={0.4}
          />
          <Block
            at={[0, 0.29, 0.03]}
            size={[0.2, 0.08, 0.2]}
            color="#26292a"
            rough={0.4}
          />
          <Rod
            at={[0, 0.1, 0.05]}
            radius={0.075}
            height={0.13}
            color="#4a2e1c"
            rough={0.1}
          />
        </group>
        <Block
          at={[-1.75, 1.95, -0.13]}
          size={[0.86, 0.7, 0.34]}
          color="#f3f1ea"
          rough={0.45}
        />
        <Block
          at={[0.02, 1.95, -0.13]}
          size={[1.2, 0.7, 0.34]}
          color="#f3f1ea"
          rough={0.45}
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

      {/* Paper, packaging, compost: nobody here owns just one bin. */}
      {[
        ['Papier', '#2f6da8'],
        ['Gelber Sack', '#e0b81e'],
        ['Bio', '#6b4a2f'],
      ].map(([label, color], index) => (
        <group key={label} position={[6.82, 0, -0.95 + index * 0.33]}>
          <Block
            at={[0, 0.2, 0]}
            size={[0.28, 0.4, 0.29]}
            color="#5b6164"
            rough={0.6}
          />
          <Block
            at={[0, 0.42, 0]}
            size={[0.3, 0.05, 0.31]}
            color={color}
            rough={0.5}
          />
          <mesh position={[-0.143, 0.25, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.24, 0.06]} />
            <meshStandardMaterial map={sign(label)} />
          </mesh>
        </group>
      ))}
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
        <Block
          at={[0, 0.74, 0]}
          size={[1.6, 0.045, 0.85]}
          color={OAK}
          rough={0.45}
          round={0.02}
        />
        {[-0.7, 0.7].map((x) =>
          [-0.33, 0.33].map((z) => (
            <Block
              key={`${x}${z}`}
              at={[x, 0.36, z]}
              size={[0.06, 0.72, 0.06]}
              color={OAK}
              rough={0.5}
            />
          )),
        )}
        {[-0.4, 0.4].map((x) =>
          [-1, 1].map((side) => (
            <group key={`${x}${side}`} position={[x, 0, side * 0.58]}>
              <Block
                at={[0, 0.45, 0]}
                size={[0.42, 0.04, 0.42]}
                color={WALNUT}
                rough={0.5}
              />
              <Block
                at={[0, 0.76, side * 0.19]}
                size={[0.4, 0.26, 0.03]}
                color={WALNUT}
                rough={0.5}
              />
              {[-0.18, 0.18].map((lx) =>
                [-0.18, 0.18].map((lz) => (
                  <Rod
                    key={`${lx}${lz}`}
                    at={[lx, lz * side > 0 ? 0.42 : 0.22, lz]}
                    radius={0.016}
                    height={lz * side > 0 ? 0.84 : 0.44}
                    color={WALNUT}
                    sides={10}
                  />
                )),
              )}
            </group>
          )),
        )}
        <Rod
          at={[0.1, 0.8, 0]}
          radius={0.1}
          top={0.17}
          height={0.08}
          color="#e8e4da"
          rough={0.4}
        />
        <Ball at={[0.05, 0.87, 0.02]} size={0.05} color="#b8372e" rough={0.4} />
        <Ball
          at={[0.15, 0.87, -0.02]}
          size={0.05}
          color="#8fa53a"
          rough={0.4}
        />
      </group>
    </group>
  )
}

function Living() {
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[3.4, 0.012, 2.3]}
        receiveShadow
      >
        <planeGeometry args={[3.8, 2.9]} />
        <meshStandardMaterial map={rug()} roughness={1} />
      </mesh>
      <group position={[0.9, 0, 2.3]}>
        <Block
          at={[0, 0.25, 0]}
          size={[0.92, 0.26, 2.16]}
          color="#6f8082"
          rough={0.98}
          round={0.06}
          bump={fabric()}
        />
        <Block
          at={[-0.36, 0.55, 0]}
          size={[0.24, 0.62, 2.16]}
          color="#6f8082"
          rough={0.98}
          round={0.09}
          bump={fabric()}
        />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Block
              at={[0.02, 0.42, side * 1.0]}
              size={[0.88, 0.4, 0.2]}
              color="#6f8082"
              rough={0.98}
              round={0.08}
              bump={fabric()}
            />
            <Block
              at={[0.1, 0.44, side * 0.45]}
              size={[0.7, 0.17, 0.88]}
              color="#7d8e90"
              rough={0.98}
              round={0.07}
              bump={fabric()}
            />
          </group>
        ))}
        <group position={[-0.1, 0.68, -0.62]} rotation={[0, 0, 0.35]}>
          <Block
            at={[0, 0, 0]}
            size={[0.14, 0.4, 0.42]}
            color="#c96a43"
            rough={1}
            round={0.065}
            bump={fabric()}
          />
        </group>
      </group>
      <Rod
        at={[2.15, 0.38, 2.3]}
        radius={0.38}
        height={0.035}
        color={OAK}
        rough={0.45}
        sides={40}
      />
      {[0, 2.1, 4.2].map((turn) => (
        <Rod
          key={turn}
          at={[2.15 + Math.cos(turn) * 0.24, 0.18, 2.3 + Math.sin(turn) * 0.24]}
          radius={0.018}
          height={0.37}
          color={OAK}
        />
      ))}
      <Block
        at={[2.1, 0.41, 2.36]}
        size={[0.2, 0.025, 0.27]}
        color="#2f5f73"
        turn={0.4}
        round={0.006}
      />
      <Rod
        at={[2.28, 0.44, 2.12]}
        radius={0.038}
        height={0.09}
        color="#f3efe4"
        rough={0.3}
      />

      <group position={[-6.2, 0, 1.2]}>
        <Block
          at={[0, 0.3, 0]}
          size={[0.78, 0.24, 0.78]}
          color="#b5793f"
          rough={0.95}
          round={0.07}
          bump={fabric()}
        />
        <Block
          at={[-0.32, 0.62, 0]}
          size={[0.18, 0.62, 0.74]}
          color="#b5793f"
          rough={0.95}
          round={0.08}
          bump={fabric()}
        />
        {[-0.34, 0.34].map((z) => (
          <Block
            key={z}
            at={[0.02, 0.46, z]}
            size={[0.68, 0.26, 0.12]}
            color="#b5793f"
            rough={0.95}
            round={0.055}
            bump={fabric()}
          />
        ))}
        {[-0.3, 0.3].map((x) =>
          [-0.3, 0.3].map((z) => (
            <Rod
              key={`${x}${z}`}
              at={[x, 0.09, z]}
              radius={0.02}
              height={0.18}
              color={WALNUT}
            />
          )),
        )}
      </group>
      <group position={[-6.65, 0, 0.35]}>
        <Rod
          at={[0, 0.015, 0]}
          radius={0.15}
          height={0.03}
          color="#2b2d2e"
          metal={0.5}
        />
        <Rod
          at={[0, 0.75, 0]}
          radius={0.012}
          height={1.5}
          color="#2b2d2e"
          metal={0.5}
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
      <group position={[6.7, 0, 2.3]}>
        <Block
          at={[0, 0.24, 0]}
          size={[0.42, 0.44, 1.8]}
          color={WALNUT}
          rough={0.5}
        />
        {[-0.45, 0.45].map((z) => (
          <Block
            key={z}
            at={[-0.215, 0.24, z]}
            size={[0.015, 0.36, 0.84]}
            color="#7d563c"
            rough={0.5}
            round={0.005}
          />
        ))}
        <Rod
          at={[0, 0.54, 0.55]}
          radius={0.07}
          top={0.05}
          height={0.17}
          color="#c9785a"
        />
        <Block at={[0, 0.49, -0.4]} size={[0.24, 0.05, 0.34]} color="#d9d3c4" />
      </group>
      <Plant x={6.5} z={4.4} />
    </group>
  )
}

/** Paper globe over the table. Outside the shadow pass, or it would blot the table out. */
export function TableLamp() {
  return (
    <group position={[3.9, 1.95, -1.7]}>
      <mesh>
        <sphereGeometry args={[0.24, 32, 24]} />
        <meshStandardMaterial
          color="#fff3dc"
          emissive="#ffd9a0"
          emissiveIntensity={0.7}
        />
      </mesh>
      <pointLight color="#ffc27a" intensity={3} distance={4} />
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
