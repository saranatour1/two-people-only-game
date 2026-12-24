import { Suspense, useMemo } from 'react'
import { inOriginalColors } from '../../../../convex/lib/look'
import type { Look } from '../../../../convex/lib/look'
import { FOODS, TOYS, TREATS } from '../../../../convex/lib/catalog'
import { SUPERMARKET_NAME } from '../../outdoors/places'
import { Baked } from '../../world/baked'
import { ClosedBox, Held, TOY_BODIES } from '../../world/items'
import type { ToyId } from '../../world/clutter'
import { Ball, Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { shopTiles, sign } from '../../world/textures'
import { FOOD } from '../../../../convex/lib/kitchen'
import type { FoodId } from '../../../../convex/lib/kitchen'
import Thing from '../kitchen/things'
import {
  BAKERY,
  BASKETS,
  BINS,
  COOL,
  COOLER,
  CRATE,
  DOOR,
  DRINKS,
  DRY,
  DRY_SHELF,
  FOOD_SHELF,
  GREENS,
  SHELVES,
  TOY_SHELF,
  TREAT_STAND,
} from './places'
import { Stock, seededDice, rows } from './stock'
import type { Ware } from './stock'
import { EmptyBasket } from './things'
import { formatMoney } from '~/lib/format'

/** Modelled on photos of the supermarket on Walsroder Straße. */
const RED = '#ad0c13'
const STEEL = '#c9cccb'
const BLACK = '#26292b'
const WOOD = '#b78b5c'
const WALL = '#ece6da'
const HIGH = 3.3
const EAST = Math.PI / 2

const CASHIER: Look = {
  ...inOriginalColors('bow', 'apron'),
  top: 'red',
  glasses: null,
}
const AT_TILL = {
  x: -0.42,
  z: 3.75,
  turn: EAST,
  speed: 0,
  crouching: false,
  doing: null,
}

export default function Room({ species }: { species: string }) {
  return (
    <group>
      <Baked>
        <Shell />
        <Produce />
        <Bread />
        <PetFood species={species} />
        <Treats />
        <Toys />
        <Dry />
        <Cool />
        <Tills />
        <Drinks />
        <Chests />
        <Offer />
        <Flowers />
        <group position={[BASKETS.x, 0, BASKETS.z]}>
          {[0, 1, 2, 3, 4].map((level) => (
            <group key={level} position={[0, 0.02 + level * 0.07, 0]}>
              <EmptyBasket />
            </group>
          ))}
        </group>
      </Baked>
      <IceCream />
      <Wares />
      <Glass />
      <Suspense>
        <Person look={CASHIER} motion={() => AT_TILL} carrying={null} />
      </Suspense>
      {[
        [-3, 0],
        [3, 0],
      ].map(([x, z]) => (
        <pointLight
          key={x}
          position={[x, 4.2, z]}
          color="#fff4e2"
          intensity={5}
          distance={16}
        />
      ))}
    </group>
  )
}

/** A printed board. Its lettering is four times as wide as it is high. */
function Board({
  text,
  at,
  width,
  turn = 0,
  tilt = 0,
  ink = '#ffffff',
  paper = RED,
}: {
  text: string
  at: [number, number, number]
  width: number
  turn?: number
  tilt?: number
  ink?: string
  paper?: string
}) {
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <mesh rotation={[tilt, 0, 0]}>
        <planeGeometry args={[width, width / 4]} />
        <meshStandardMaterial map={sign(text, ink, paper)} roughness={0.7} />
      </mesh>
    </group>
  )
}

/** White card, black numbers, on the edge of the shelf. */
const Price = ({
  euros,
  at,
  turn,
  width = 0.6,
}: {
  euros: number
  turn?: number
  width?: number
  at: [number, number, number]
}) => (
  <Board
    text={formatMoney(euros)}
    at={at}
    turn={turn}
    width={width}
    tilt={-0.25}
    ink="#17191a"
    paper="#fdfdfb"
  />
)

function Shell() {
  const door = (DOOR.from + DOOR.to) / 2
  const side = (from: number, to: number, y = HIGH / 2, height = HIGH) => (
    <Block
      key={`${from}${y}`}
      at={[-8.1, y, (from + to) / 2]}
      size={[0.2, height, to - from]}
      color={WALL}
      scan="plaster"
      round={0.004}
    />
  )
  return (
    <>
      <Block
        at={[0, -0.05, 0]}
        size={[16.02, 0.1, 12.02]}
        color="#ffffff"
        map={shopTiles()}
        rough={0.45}
        round={0.002}
      />
      <Block at={[0, -0.215, 0]} size={[16.4, 0.24, 12.2]} color="#6f6d64" />
      <Block
        at={[-0.1, HIGH / 2, -6.1]}
        size={[16.2, HIGH, 0.2]}
        color={WALL}
        scan="plaster"
        round={0.004}
      />
      {side(-6, DOOR.from)}
      {side(DOOR.to, 6)}
      {side(DOOR.from, DOOR.to, 2.85, 0.9)}
      {/* A red line all the way round, above everything. */}
      <Block
        at={[0, HIGH - 0.12, -5.98]}
        size={[16, 0.2, 0.04]}
        color={RED}
        round={0.004}
      />
      <Block
        at={[-7.98, HIGH - 0.12, 0]}
        size={[0.04, 0.2, 12]}
        color={RED}
        round={0.004}
      />
      {/* Sliding doors in a red frame. */}
      {[DOOR.from, door, DOOR.to].map((z) => (
        <Block
          key={z}
          at={[-7.98, 1.2, z]}
          size={[0.1, 2.4, 0.08]}
          color={z === door ? BLACK : RED}
          round={0.006}
        />
      ))}
      <Block
        at={[-7.98, 2.42, door]}
        size={[0.12, 0.12, 2.08]}
        color={RED}
        round={0.006}
      />
      <Board
        text="Ausgang"
        at={[-7.95, 2.72, door]}
        width={1.3}
        turn={EAST}
        paper="#2f7d4a"
      />
      {/* The mat that never gets dry. */}
      <Block
        at={[-7.2, 0.008, door]}
        size={[1.3, 0.016, 1.8]}
        color="#3a3d3e"
        rough={1}
        round={0.004}
      />
      <Board
        text="Obst & Gemüse"
        at={[-7.96, 2.35, -2]}
        width={3.2}
        turn={EAST}
        ink="#2c2a26"
        paper="#f7f3e8"
      />
      <Board
        text="Brot & Brötchen"
        at={[-4.2, 2.6, -5.97]}
        width={2.4}
        ink="#fff6e2"
        paper="#6b4227"
      />
      <Board
        text="Milch & Eis"
        at={[0.5, 2.6, -5.97]}
        width={2.2}
        ink="#ffffff"
        paper="#2b5fa8"
      />
      <Board
        text="Getränke"
        at={[5.8, 2.6, -5.97]}
        width={2.4}
        ink="#ffffff"
        paper="#2b6b57"
      />
      {/* Rings of light hang over the vegetables and the freezers. */}
      <Ring at={[-6.4, 2.95, -2]} color="#6fa52c" />
      <Ring at={[6, 2.95, -3.9]} color="#2c3f9e" />
      {/* Strips of light would hang here, so the camera sees them on the wall. */}
      {[-6.2, -1.9, 3, 7].map((x) => (
        <Block
          key={x}
          at={[x, HIGH + 0.04, -6]}
          size={[1.4, 0.05, 0.14]}
          color="#fffaf0"
          glow={1}
          round={0.01}
        />
      ))}
    </>
  )
}

function Ring({ at, color }: { at: [number, number, number]; color: string }) {
  return (
    <group position={at}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.35]}>
        <torusGeometry args={[0.95, 0.17, 10, 56]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <Ball
          key={index}
          at={[
            Math.cos((index * Math.PI) / 3) * 0.95,
            -0.05,
            Math.sin((index * Math.PI) / 3) * 0.95,
          ]}
          size={[0.05, 0.02, 0.05]}
          color="#fff6df"
          glow={1}
        />
      ))}
    </group>
  )
}

/** The table slopes towards you, so that you see what you get. */
const CRATE_TABLE_SLOPE = -0.42

const FRUIT: ReadonlyArray<{
  size: [number, number, number]
  colors: ReadonlyArray<string>
}> = [
  { size: [0.09, 0.09, 0.3], colors: ['#3f7a34', '#356b2c'] }, // cucumbers
  { size: [0.14, 0.13, 0.14], colors: ['#c43325', '#d24a2f', '#b92a22'] },
  { size: [0.15, 0.14, 0.15], colors: ['#ee8a22', '#f0962f'] },
  { size: [0.1, 0.09, 0.1], colors: ['#ece0cd', '#dcc8a8', '#e4d4bb'] }, // mushrooms
  { size: [0.2, 0.17, 0.2], colors: ['#7fae48', '#95bd5a'] }, // lettuce
  { size: [0.13, 0.12, 0.13], colors: ['#8db53a', '#a5c04a', '#c9502f'] }, // apples
  { size: [0.08, 0.08, 0.26], colors: ['#f2d53c', '#eccb2a'] }, // bananas
  { size: [0.12, 0.11, 0.12], colors: ['#c98b3f', '#b97a32', '#d79a4c'] }, // onions
  { size: [0.13, 0.12, 0.13], colors: ['#cf2f28', '#e0b32c', '#4f8f36'] },
  { size: [0.07, 0.07, 0.24], colors: ['#ee7f25', '#e57420'] }, // carrots
  { size: [0.17, 0.16, 0.17], colors: ['#e9e3cf', '#f0ead8'] }, // cauliflower
  { size: [0.13, 0.11, 0.15], colors: ['#b98d5a', '#a87d4d'] }, // potatoes
]

function fruit(): Array<Ware> {
  const random = seededDice(4)
  return BINS.flatMap((z, column) =>
    [0, 1].flatMap((row) => {
      const { size, colors } = FRUIT[column * 2 + row]
      const wares: Array<Ware> = []
      for (let layer = 0; layer < 2; layer++)
        for (let x = -0.23 + layer * 0.04; x < 0.24; x += size[0])
          for (let along = -0.37; along < 0.38; along += size[2])
            wares.push({
              shape: 'ball',
              at: [
                (row - 0.5) * CRATE.x + x,
                0.05 + layer * size[1] * 0.7 + random() * 0.02,
                z + along + (random() - 0.5) * 0.03,
              ],
              size,
              color: colors[Math.floor(random() * colors.length)],
              turn: (random() - 0.5) * 0.7,
            })
      return wares
    }),
  )
}

/** Black crates on a wooden table along the wall. */
function Produce() {
  return (
    <group position={[-7.3, 0, 0]}>
      <Block
        at={[0, 0.3, -1.95]}
        size={[1.3, 0.6, 5.4]}
        color={WOOD}
        scan="oak"
      />
      <Block
        at={[0.66, 0.08, -1.95]}
        size={[0.02, 0.16, 5.4]}
        color={BLACK}
        round={0.004}
      />
      <group position={[0, 0.82, 0]} rotation={[0, 0, CRATE_TABLE_SLOPE]}>
        {BINS.map((z) =>
          [0, 1].map((row) => (
            <group key={`${z}${row}`} position={[(row - 0.5) * CRATE.x, 0, z]}>
              <Block
                at={[0, 0.01, 0]}
                size={[0.58, 0.03, 0.86]}
                color={BLACK}
              />
              {[-1, 1].map((side) => (
                <group key={side}>
                  <Block
                    at={[side * 0.285, 0.07, 0]}
                    size={[0.02, 0.15, 0.86]}
                    color={BLACK}
                    round={0.006}
                  />
                  <Block
                    at={[0, 0.07, side * 0.425]}
                    size={[0.58, 0.15, 0.02]}
                    color={BLACK}
                    round={0.006}
                  />
                </group>
              ))}
            </group>
          )),
        )}
      </group>
      {GREENS.map(({ id, bin }) => (
        <Price
          key={id}
          euros={FOOD[id].price}
          at={[0.67, 0.42, BINS[bin]]}
          turn={EAST}
        />
      ))}
      {[0, 2, 4].map((column) => (
        <group key={column}>
          <Rod
            at={[-0.62, 1.45, BINS[column] + 0.4]}
            radius={0.012}
            height={0.7}
            color={STEEL}
            sides={8}
          />
          <Board
            text={['Aktion 0,99', 'Aktion 2,49', 'Aktion 0,66'][column / 2]}
            at={[-0.6, 1.75, BINS[column] + 0.4]}
            width={1.15}
            turn={EAST}
          />
        </group>
      ))}
    </group>
  )
}

/** Dark shelves with a warm light, behind little doors. */
function Bread() {
  return (
    <group position={[BAKERY.x, 0, BAKERY.z]}>
      <Price euros={FOOD.bread.price} at={[0, 0.95, 0.385]} />
      <Block at={[0, 0.2, 0]} size={[3.8, 0.4, 0.8]} color={BLACK} />
      <Block at={[0, 1.15, -0.36]} size={[3.8, 2, 0.06]} color="#3a2c22" />
      {[0.42, 0.95, 1.48].map((y) => (
        <group key={y}>
          <Block
            at={[0, y, 0]}
            size={[3.8, 0.05, 0.72]}
            color="#4a3526"
            scan="oak"
          />
          <Block
            at={[0, y, 0.37]}
            size={[3.8, 0.08, 0.02]}
            color="#efeee9"
            round={0.004}
          />
        </group>
      ))}
      {[-1.9, -0.63, 0.63, 1.9].map((x) => (
        <Block
          key={x}
          at={[x, 1.1, 0]}
          size={[0.05, 2.1, 0.78]}
          color={BLACK}
        />
      ))}
      <Block at={[0, 2.12, 0.02]} size={[3.85, 0.1, 0.8]} color={BLACK} />
      <Block
        at={[0, 2.05, 0.3]}
        size={[3.6, 0.03, 0.06]}
        color="#ffd9a0"
        glow={1}
        round={0.006}
      />
    </group>
  )
}

function bread(): Array<Ware> {
  const random = seededDice(9)
  const crusts = ['#a8672f', '#b97a3c', '#8d5226', '#c78f4d']
  return [0.45, 0.98, 1.51].flatMap((y, level) =>
    [-1.27, 0, 1.27].flatMap((middle) => {
      const small = level === 0
      const step = small ? 0.17 : 0.29
      const color = crusts[Math.floor(random() * crusts.length)]
      const wares: Array<Ware> = []
      for (let x = -0.46; x <= 0.5; x += step)
        for (const z of small ? [0.22, 0.05, -0.12] : [0.14, -0.14])
          wares.push({
            shape: 'ball',
            at: [middle - 4.2 + x, y, z - 5.6],
            size: small ? [0.15, 0.1, 0.12] : [0.25, 0.17, 0.32],
            color,
            turn: (random() - 0.5) * 0.4,
          })
      return wares
    }),
  )
}

/** Shelves for both sides of an aisle, with a price rail on every board. */
function Gondola({
  x,
  z,
  width,
  title,
}: {
  x: number
  z: number
  width: number
  title: string
}) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.08, 0]} size={[width, 0.16, 1.06]} color="#8d9192" />
      <Block at={[0, 0.72, 0]} size={[width, 1.3, 0.06]} color={STEEL} />
      <Block
        at={[0, 0.42, -0.26]}
        size={[width, 0.04, 0.5]}
        color={STEEL}
        round={0.006}
      />
      {/* The lower board reaches further out, so you see both from above. */}
      <Block
        at={[0, 0.36, 0.28]}
        size={[width, 0.04, 0.54]}
        color={STEEL}
        round={0.006}
      />
      <Block
        at={[0, 0.94, 0.15]}
        size={[width, 0.04, 0.32]}
        color={STEEL}
        round={0.006}
      />
      <Block
        at={[0, 0.36, 0.56]}
        size={[width, 0.07, 0.015]}
        color="#f7f7f4"
        round={0.004}
      />
      <Block
        at={[0, 0.94, 0.32]}
        size={[width, 0.07, 0.015]}
        color="#f7f7f4"
        round={0.004}
      />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 + 0.02), 0.7, 0]}
          size={[0.04, 1.4, 1.08]}
          color="#e4e4df"
        />
      ))}
      <Board
        text={title}
        at={[width / 2 + 0.045, 1.12, 0]}
        width={1}
        turn={EAST}
      />
      <Board text={title} at={[0, 1.5, 0]} width={1.5} />
      <Block
        at={[0, 1.5, -0.02]}
        size={[1.54, 0.42, 0.03]}
        color={RED}
        round={0.006}
      />
    </group>
  )
}

function PetFood({ species }: { species: string }) {
  const { x, z, width, step } = FOOD_SHELF
  return (
    <>
      <Gondola
        x={x}
        z={z}
        width={width}
        title={species === 'dog' ? 'Hundefutter' : 'Katzenfutter'}
      />
      {FOODS.map(({ id, price }) => {
        const at = SHELVES.find((shelf) => shelf.id === id)!
        // Bowls next to each other, without cutting into the next one.
        const size = id === 'raw' ? 0.62 : 0.76
        return (
          <group key={id} position={[at.x, 0, at.z]}>
            {[-0.22, 0, 0.22].map((side) => (
              <group key={side}>
                <group position={[side, 0.96, 0.17]} scale={size}>
                  <Held itemId={id} />
                </group>
                {[0.41, 0.16].map((deep) => (
                  <group key={deep} position={[side, 0.38, deep]} scale={size}>
                    <Held itemId={id} />
                  </group>
                ))}
              </group>
            ))}
            <Price euros={price} at={[0, 0.94, 0.335]} />
            <Price euros={price} at={[0, 0.36, 0.575]} />
            {/* A thin divider, so that nobody mixes them up. */}
            <Block
              at={[step / 2, 1, 0.16]}
              size={[0.012, 0.14, 0.3]}
              color="#f7f7f4"
              round={0.003}
            />
          </group>
        )
      })}
    </>
  )
}

/** Cardboard, in the way of whoever goes to pay, and at the height of children. */
function Treats() {
  const paper = { color: '#2f78b7', rough: 0.75, round: 0.006 }
  return (
    <group position={[TREAT_STAND.x, 0, TREAT_STAND.z]} rotation={[0, EAST, 0]}>
      <Block at={[0, 0.19, 0]} size={[0.56, 0.38, 0.5]} {...paper} />
      <Block at={[0, 0.8, -0.235]} size={[0.56, 1.3, 0.03]} {...paper} />
      {TREATS.map(({ id, price }, level) => (
        <group key={id} position={[0, 0.38 + level * 0.36, 0]}>
          {level > 0 && (
            <Block at={[0, -0.02, 0]} size={[0.55, 0.03, 0.48]} {...paper} />
          )}
          <Block
            at={[0, 0.05, 0.24]}
            size={[0.56, 0.1, 0.02]}
            {...paper}
            color="#fff3df"
          />
          {[-0.275, 0.275].map((side) => (
            <Block
              key={side}
              at={[side, 0.12, 0]}
              size={[0.015, 0.28, 0.49]}
              {...paper}
            />
          ))}
          {[-0.2, -0.12, -0.04, 0.04, 0.12, 0.2].map((side) =>
            [0.17, 0.02].map((deep) => (
              <group key={`${side}${deep}`} position={[side, 0, deep]}>
                <Held itemId={id} />
              </group>
            )),
          )}
          <Price euros={price} at={[0, 0.05, 0.255]} />
        </group>
      ))}
      <Board
        text="Schlabbini"
        at={[0, 1.33, -0.215]}
        width={0.54}
        ink="#1f5a91"
        paper="#fff3df"
      />
    </group>
  )
}

/** How the toys stand on their shelf: how many, how large and how they lie. */
const DISPLAYS: Record<
  ToyId,
  {
    size: number
    sides?: ReadonlyArray<number>
    at?: [number, number, number]
    lean?: [number, number, number]
  }
> = {
  ball: { size: 1.15, sides: [-0.27, -0.09, 0.09, 0.27] },
  wand: {
    size: 0.8,
    sides: [-0.22, 0, 0.22],
    at: [0, 0.32, 0],
    lean: [0, 0, EAST],
  },
  tunnel: { size: 0.72 },
  mouse: { size: 1, sides: [-0.26, 0, 0.26] },
  flopper: { size: 1, sides: [-0.19, 0.19], lean: [0, -0.5, 0] },
  piano: { size: 0.95, at: [0, 0.13, 0], lean: [0.75, 0, 0] },
  tree: { size: 0.42 },
  castle: { size: 0.46, at: [0, 0, -0.05] },
}

/** Everything the pet will ignore, above the boxes that it will not. */
function Toys() {
  const { x, z, width } = TOY_SHELF
  return (
    <>
      <Gondola x={x} z={z} width={width} title="Spielzeug" />
      {TOYS.map(({ id, price }) => {
        const at = SHELVES.find((shelf) => shelf.id === id)!
        const Toy = TOY_BODIES[id as ToyId]
        const {
          size,
          sides = [0],
          at: [left, up, front] = [0, 0, 0],
          lean,
        } = DISPLAYS[id as ToyId]
        return (
          <group key={id} position={[at.x, 0, at.z]}>
            <group position={[0, 0.96, 0.17]}>
              {sides.map((side) => (
                <group
                  key={side}
                  position={[side + left, up, front]}
                  rotation={lean}
                  scale={size}
                >
                  <Toy />
                </group>
              ))}
            </group>
            {[-0.2, 0.2].map((side) => (
              <group key={side} position={[side, 0.38, 0.32]}>
                <ClosedBox size={0.36} />
              </group>
            ))}
            <Price euros={price} at={[0, 0.94, 0.335]} />
            <Price euros={price} at={[0, 0.36, 0.575]} />
          </group>
        )
      })}
    </>
  )
}

/** Noodles, flour and whatever else keeps, with the jars at the end. */
const Dry = () => (
  <>
    <Gondola {...DRY_SHELF} title="Vorrat" />
    {DRY.map(({ id, x }) => (
      <group key={id} position={[x, 0, DRY_SHELF.z]}>
        {[-0.12, 0.12].map((side) => (
          <group key={side}>
            <group position={[side, 0.96, 0.2]}>
              <Thing id={id} />
            </group>
            {[0.42, 0.2].map((deep) => (
              <group key={deep} position={[side, 0.38, deep]}>
                <Thing id={id} />
              </group>
            ))}
          </group>
        ))}
        <Price euros={FOOD[id].price} at={[0, 0.94, 0.335]} width={0.44} />
        <Price euros={FOOD[id].price} at={[0, 0.36, 0.575]} width={0.44} />
      </group>
    ))}
  </>
)

/** How many fit next to each other on a board, and how far apart. */
const COOL_ROWS: Record<
  (typeof COOL)[number]['id'],
  { count: number; step: number }
> = {
  milk: { count: 4, step: 0.12 },
  egg: { count: 4, step: 0.11 },
  butter: { count: 3, step: 0.15 },
  cheese: { count: 2, step: 0.2 },
  ham: { count: 2, step: 0.18 },
  sausage: { count: 2, step: 0.19 },
  quark: { count: 2, step: 0.11 },
}
const COOL_BOARDS = [0.38, 0.75, 1.12, 1.49]

/** Milk, eggs, sausages and the like, behind the same kind of glass. */
const Cool = () =>
  COOL.map(({ id, x }) => {
    const { count, step } = COOL_ROWS[id]
    return (
      <group key={id} position={[x, 0, COOLER.z + 0.12]}>
        {COOL_BOARDS.map((y) =>
          Array.from({ length: count }, (_, index) => (
            <group
              key={`${y}${index}`}
              position={[(index - (count - 1) / 2) * step, y, 0]}
            >
              <Thing id={id satisfies FoodId} />
            </group>
          )),
        )}
        {id === 'egg' &&
          COOL_BOARDS.map((y) => (
            <Block
              key={y}
              at={[0, y + 0.02, 0.005]}
              size={[0.46, 0.05, 0.12]}
              color="#a9a496"
              rough={0.95}
              round={0.012}
            />
          ))}
        <Price euros={FOOD[id].price} at={[0, 0.27, 0.36]} width={0.36} />
      </group>
    )
  })

const JARS = ['#e3b41f', '#c9871d', '#8a3a1c', '#f0cf4a', '#b8232a', '#5f7f35']
/** Mustard, honey and jam, as far as the shelf goes. */
const jars = () => {
  const { x, z, width } = DRY_SHELF
  const from = DRY[DRY.length - 1].x + 0.26
  const to = x + width / 2 - 0.06
  const jar = { from, to, shape: 'jar', colors: JARS } as const
  return [
    ...rows({
      ...jar,
      seed: 3,
      levels: [0.96],
      z: z + 0.25,
      size: [0.12, 0.2, 0.12],
    }),
    ...rows({
      ...jar,
      seed: 5,
      levels: [0.38],
      z: z + 0.47,
      size: [0.14, 0.26, 0.14],
      deep: 3,
    }),
  ]
}

const FROZEN = [
  '#3b2a86',
  '#f0b429',
  '#2f7fd1',
  '#e8562a',
  '#69b7e8',
  '#f3f0e6',
]
const DOORS = [-1.65, -0.55, 0.55, 1.65]
/** Ice cream behind the last door, in the brightest thing in the shop. */
function IceCream() {
  const wares = useMemo(
    () =>
      DOORS.slice(3).flatMap((middle, index) =>
        rows({
          seed: 20 + index,
          from: COOLER.x + middle - 0.47,
          to: COOLER.x + middle + 0.47,
          levels: COOL_BOARDS,
          z: -5.42,
          deep: 1,
          shape: 'box',
          size: [0.21, 0.24, 0.14],
          colors: FROZEN,
        }),
      ),
    [],
  )
  return (
    <>
      <group position={[COOLER.x, 0, COOLER.z]}>
        <Block at={[0, 0.15, 0]} size={[4.44, 0.3, 0.9]} color={BLACK} />
        <Block at={[0, 2, 0]} size={[4.44, 0.24, 0.9]} color={BLACK} />
        <mesh position={[0, 1.1, -0.3]}>
          <planeGeometry args={[4.4, 1.7]} />
          <meshBasicMaterial color="#d4ecf7" />
        </mesh>
        {[0.36, 0.73, 1.1, 1.47].map((y) => (
          <mesh key={y} position={[0, y, 0.02]}>
            <boxGeometry args={[4.36, 0.025, 0.46]} />
            <meshBasicMaterial color="#a9c6d6" />
          </mesh>
        ))}
        {[-2.2, -1.1, 0, 1.1, 2.2].map((x) => (
          <Block
            key={x}
            at={[x, 1.1, 0.4]}
            size={[0.09, 1.7, 0.1]}
            color={BLACK}
            round={0.008}
          />
        ))}
        {DOORS.map((x) => (
          <Rod
            key={x}
            at={[x + 0.42, 1.1, 0.47]}
            radius={0.014}
            height={0.6}
            color={STEEL}
            metal={0.8}
            rough={0.3}
            sides={10}
          />
        ))}
      </group>
      <Stock wares={wares} lit />
    </>
  )
}

const [WATER, WINE] = ['#2459a6', '#7a5533']
/** Crates of beer, water and wine, stacked as high as anyone dares. */
const CRATES = [
  { x: 4.5, high: 4, color: '#235c43' },
  { x: 5.05, high: 5, color: '#24282b' },
  { x: 5.6, high: 5, color: '#24282b' },
  { x: 6.15, high: 3, color: WATER },
  { x: 6.7, high: 5, color: WATER },
  { x: 7.25, high: 4, color: WINE },
]
function Drinks() {
  return (
    <group position={[0, 0, -5.55]}>
      <Block
        at={[5.87, 0.05, 0.05]}
        size={[3.4, 0.1, 1.1]}
        color={WOOD}
        scan="oak"
      />
      {CRATES.map(({ x, high, color }) =>
        Array.from({ length: high }, (_, level) => (
          <group key={`${x}${level}`} position={[x, 0.1 + level * 0.31, 0]}>
            <Block
              at={[0, 0.154, 0]}
              size={[0.5, 0.305, 0.42]}
              color={color}
              rough={0.5}
            />
            <Block
              at={[0, 0.16, 0.212]}
              size={[0.26, 0.12, 0.004]}
              color="#efe9d8"
              round={0.002}
            />
          </group>
        )),
      )}
      {DRINKS.map(({ id, x }) => (
        <Price key={id} euros={FOOD[id].price} at={[x, 0.88, 0.225]} />
      ))}
    </group>
  )
}
const bottles = (): Array<Ware> =>
  CRATES.flatMap(({ x, high, color }) =>
    [-0.16, 0, 0.16].flatMap((side) =>
      [-0.1, 0.1].map((back): Ware => ({
        shape: 'jar',
        at: [x + side, 0.1 + (high - 1) * 0.31 + 0.295, -5.55 + back],
        size: [0.07, 0.13, 0.07],
        color:
          color === WATER ? '#9cc4dd' : color === WINE ? '#1f3d2a' : '#4b3218',
      })),
    ),
  )

const CHEST = { x: 6, z: -0.9, long: 2.26 }
/** Two chest freezers end to end, with glass to slide and lean on. */
function Chests() {
  return [-1, 1].map((end) => (
    <group
      key={end}
      position={[CHEST.x, 0, CHEST.z + (end * (CHEST.long + 0.04)) / 2]}
    >
      <Block
        at={[0, 0.38, 0]}
        size={[1.1, 0.64, CHEST.long]}
        color="#54595b"
        rough={0.5}
        round={0.04}
      />
      <Block
        at={[0, 0.05, 0]}
        size={[1, 0.1, CHEST.long - 0.1]}
        color={BLACK}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[side * 0.52, 0.77, 0]}
            size={[0.07, 0.17, CHEST.long]}
            color="#8b9193"
          />
          <Block
            at={[0, 0.77, side * (CHEST.long / 2 - 0.035)]}
            size={[1.1, 0.17, 0.07]}
            color="#8b9193"
          />
        </group>
      ))}
      <Block
        at={[-0.561, 0.5, 0.7]}
        size={[0.006, 0.12, 0.2]}
        color="#f7f7f4"
        round={0.002}
      />
    </group>
  ))
}
const pizzas = () =>
  [-1, 1].flatMap((end) =>
    rows({
      seed: 40 + end,
      from: CHEST.x - 0.48,
      to: CHEST.x + 0.48,
      levels: [0.71],
      z: CHEST.z + (end * (CHEST.long + 0.04)) / 2 + 0.88,
      deep: 7,
      shape: 'box',
      size: [0.29, 0.07, 0.25],
      colors: ['#d8432f', '#2f7d4a', '#f0b429', '#3a6fb0', '#e9e2d0'],
    }),
  )

/** Lids and doors last, because you look through them. */
function Glass() {
  const glass = (
    <meshStandardMaterial
      color="#dff1f7"
      transparent
      opacity={0.2}
      roughness={0.08}
      depthWrite={false}
    />
  )
  return (
    <>
      {[-1, 1].map((end) => (
        <mesh
          key={end}
          position={[CHEST.x, 0.86, CHEST.z + (end * (CHEST.long + 0.04)) / 2]}
        >
          <boxGeometry args={[1, 0.012, CHEST.long - 0.1]} />
          {glass}
        </mesh>
      ))}
      <mesh position={[0.5, 1.1, -5.14]}>
        <planeGeometry args={[4.36, 1.7]} />
        {glass}
      </mesh>
      <mesh position={[-7.98, 1.2, 4]} rotation={[0, EAST, 0]}>
        <planeGeometry args={[1.95, 2.35]} />
        <meshStandardMaterial
          color="#a9c9d8"
          emissive="#8fb4c8"
          emissiveIntensity={0.35}
          roughness={0.1}
        />
      </mesh>
    </>
  )
}

/** Two tills. One is open. */
function Tills() {
  return [0.4, 4.4].map((x, index) => (
    <group key={x} position={[x, 0, 3.7]}>
      <Block
        at={[0, 0.42, 0]}
        size={[0.72, 0.84, 2.4]}
        color="#dcdcd6"
        round={0.03}
      />
      <Block
        at={[0.37, 0.5, 0]}
        size={[0.02, 0.26, 2.3]}
        color={RED}
        round={0.004}
      />
      <Block
        at={[0.02, 0.85, -0.5]}
        size={[0.52, 0.03, 1.35]}
        color="#2b2d2e"
        rough={0.95}
      />
      <Block
        at={[0, 0.85, 0.36]}
        size={[0.5, 0.03, 0.34]}
        color="#8fa3ab"
        metal={0.6}
        rough={0.2}
      />
      <Block
        at={[0, 0.85, 0.85]}
        size={[0.62, 0.03, 0.6]}
        color={STEEL}
        metal={0.7}
        rough={0.35}
      />
      {/* The next customer's bar, and the thing that wants your card. */}
      <Block
        at={[0.02, 0.89, -0.75]}
        size={[0.46, 0.05, 0.05]}
        color={RED}
        turn={0.05}
      />
      <Rod
        at={[0.24, 0.98, 0.62]}
        radius={0.015}
        height={0.24}
        color={BLACK}
        sides={8}
      />
      <Block
        at={[0.25, 1.1, 0.62]}
        size={[0.03, 0.17, 0.1]}
        color={BLACK}
        round={0.01}
      />
      {/* The cashier's screen, turned away from you. */}
      <Block
        at={[-0.18, 1.12, 0.72]}
        size={[0.04, 0.26, 0.34]}
        color={BLACK}
        round={0.01}
      />
      <Rod
        at={[-0.18, 0.92, 0.72]}
        radius={0.02}
        height={0.16}
        color={BLACK}
        sides={8}
      />
      {/* Its number on a pole. */}
      <Rod
        at={[-0.28, 1.45, 1.1]}
        radius={0.02}
        height={1.3}
        color={STEEL}
        sides={10}
      />
      <Block
        at={[-0.28, 2.15, 1.1]}
        size={[0.3, 0.3, 0.12]}
        color={index ? '#8b8f90' : '#2f9a4f'}
        glow={index ? undefined : 0.5}
      />
      <Board
        text={`Kasse ${index + 1}`}
        at={[-0.28, 2.15, 1.17]}
        width={0.7}
        paper={index ? '#8b8f90' : '#2f7d4a'}
      />
      {index === 1 && (
        <Board
          text="Geschlossen"
          at={[0.02, 0.934, -0.95]}
          width={0.62}
          tilt={-0.5}
          ink="#c4161c"
          paper="#fdfdfb"
        />
      )}
    </group>
  ))
}

const CHEAP = { color: '#cda877', scan: 'oak' } as const
/** A bin in everybody's way, with more of what nobody bought last week. */
function Offer() {
  return (
    <group position={[-3.6, 0, 3.3]}>
      <Block at={[0, 0.25, 0]} size={[1.05, 0.5, 1.05]} {...CHEAP} />
      {/* The rim keeps the melons in. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[side * 0.507, 0.6, 0]}
            size={[0.036, 0.22, 1.05]}
            {...CHEAP}
          />
          <Block
            at={[0, 0.6, side * 0.507]}
            size={[1.05, 0.22, 0.036]}
            {...CHEAP}
          />
        </group>
      ))}
      <Board
        text={`${SUPERMARKET_NAME} Angebot`}
        at={[0, 0.42, 0.532]}
        width={0.92}
      />
      <Board
        text={`${SUPERMARKET_NAME} Angebot`}
        at={[0.532, 0.42, 0]}
        width={0.92}
        turn={EAST}
      />
    </group>
  )
}
function melons(): Array<Ware> {
  const random = seededDice(12)
  return [0, 1].flatMap((layer) =>
    Array.from({ length: layer ? 4 : 9 }, (_, index): Ware => {
      const across = layer ? 2 : 3
      return {
        shape: 'ball',
        at: [
          -3.6 + ((index % across) - (across - 1) / 2) * 0.32,
          0.64 + layer * 0.21,
          3.3 + (Math.floor(index / across) - (across - 1) / 2) * 0.32,
        ],
        size: [0.32, 0.29, 0.34],
        color: random() < 0.5 ? '#3f6b32' : '#4d7c3a',
        turn: random() * 3,
      }
    }),
  )
}

const POTS = [
  [-7.6, 1.5],
  [-7.2, 1.45],
  [-7.62, 1.95],
  [-7.18, 1.95],
] as const
/** Buckets of flowers by the door, for whoever has something to make up for. */
function Flowers() {
  return POTS.map(([x, z], index) => (
    <Rod
      key={index}
      at={[x, 0.18, z]}
      radius={0.13}
      top={0.17}
      height={0.36}
      color="#7d8486"
      metal={0.4}
      rough={0.5}
      sides={16}
    />
  ))
}
const PETALS = ['#e2557f', '#f2c230', '#b24bb0', '#e8643a']
function blossoms(): Array<Ware> {
  const random = seededDice(31)
  return POTS.flatMap(([x, z], pot) =>
    Array.from({ length: 22 }, (_, index): Ware => {
      const angle = index * 2.4
      const out = 0.045 * Math.sqrt(index)
      const leaf = index % 3 === 2
      return {
        shape: 'ball',
        at: [
          x + Math.cos(angle) * out,
          0.36 + random() * 0.1 + (0.21 - out) * 0.7,
          z + Math.sin(angle) * out,
        ],
        size: leaf ? [0.12, 0.09, 0.12] : [0.1, 0.08, 0.1],
        color: leaf ? '#4f7f3a' : PETALS[pot],
      }
    }),
  )
}

function Wares() {
  const [slope, rest] = useMemo(
    () => [
      fruit(),
      [
        ...bread(),
        ...jars(),
        ...bottles(),
        ...pizzas(),
        ...melons(),
        ...blossoms(),
      ],
    ],
    [],
  )
  return (
    <>
      <group position={[-7.3, 0.82, 0]} rotation={[0, 0, CRATE_TABLE_SLOPE]}>
        <Stock wares={slope} />
      </group>
      <Stock wares={rest} />
    </>
  )
}
