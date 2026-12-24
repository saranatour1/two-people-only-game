import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { Euler, MathUtils, Vector3 } from 'three'
import type { Group, PerspectiveCamera } from 'three'
import { isFood, isThing } from '../../../../convex/lib/kitchen'
import type { Kitchen } from '../../../../convex/lib/kitchen'
import { Held } from '../../world/items'
import { Baked } from '../../world/baked'
import { Ball, Block, Rod } from '../../world/parts'
import { mover, walker } from '../../world/walker'
import type { Partner } from '../feature'
import {
  BAG_AT,
  CANDLE_AT,
  CUPBOARD,
  CUPBOARD_SHELVES,
  FRIDGE,
  FRIDGE_SHELVES,
  LOOSE,
  PANTRY,
  PET_FOOD_SCALE,
  PILES,
  PLACES_LAID,
  SERVED_AT,
  STORES,
  TAP,
  TABLE,
} from './places'
import type { StoreId } from './places'
import { PaperBag } from '../store/things'
import { Salad } from '../death/salad'
import { Cooked, Grease, Pan } from './cooked'
import { creak } from './sound'
import { Stove } from './stove'
import Thing, { Candle, Dirt, Fork, Glass, Knife, Plate } from './things'
import { isAtIt, openedBy, view } from './view'

const WHITE = { color: '#eef0ee', rough: 0.3 }
/** Lit from inside, without a lamp of its own. */
const LINER = { color: '#f6f9fa', rough: 0.35, glow: 0.32 }
const SAGE = { color: '#9aa69c', rough: 0.5 }
const STEEL = { color: '#b9bdbd', metal: 0.9, rough: 0.3 }
const WALL = 0.035
/** How far doors open, in radians. */
const DOORS_OPEN_ANGLE = { fridge: -1.75, cupboard: 1.75, pantry: 1.5 }

type Shelves = Readonly<Record<string, number>>

/** Fridge, cupboard, pantry, and what is on the table. */
export default function KitchenScene({
  kitchen,
  shelves,
  panIsOut,
  platesAreOut,
  bowlIsDirty,
  bagWaits,
  partner,
  here,
  looking,
}: {
  kitchen: Kitchen
  /** How many of everything are on the shelves right now. */
  shelves: Shelves
  /** Somebody carries the pan around. */
  panIsOut: boolean
  /** So are the plates. */
  platesAreOut: boolean
  /** Grandma's bowl waits to be washed up. */
  bowlIsDirty: boolean
  /** There is shopping by the door. */
  bagWaits: boolean
  partner: Partner | null
  /** Whether you are in the flat yourself, and not only its picture. */
  here: boolean
  looking: StoreId | null
}) {
  const { pan, meal, dirty, greasy } = kitchen
  const who = useRef({ partner, here })
  who.current = { partner, here }
  const isOpen = (store: StoreId) => {
    const { partner, here } = who.current
    const you = here ? { ...walker, gesture: mover.doing } : undefined
    const spot = partner?.spot
    return (
      openedBy(you) === store ||
      openedBy(spot?.place === 'flat' ? spot : undefined) === store
    )
  }
  const works = (move: 'stir' | 'scrub') =>
    isAtIt(move, who.current.here, who.current.partner)
  return (
    <group>
      <Fridge isOpen={() => isOpen('fridge')}>
        <Piles store="fridge" shelves={shelves} />
      </Fridge>
      {(['cupboard', 'pantry'] as const).map((store) => (
        <Cupboard key={store} store={store} isOpen={() => isOpen(store)}>
          <Piles store={store} shelves={shelves} />
        </Cupboard>
      ))}
      <Laid
        kitchen={kitchen}
        isInSink={() => works('scrub')}
        toes={() => [
          here ? { ...walker, gesture: mover.doing } : null,
          partner?.spot?.place === 'flat' ? partner.spot : null,
        ]}
      />
      {!panIsOut && !meal?.served && (
        <Stove
          pan={pan}
          meal={meal}
          isGreasy={greasy}
          here={here}
          isStirred={() => works('stir')}
          isInSink={() => works('scrub')}
        />
      )}
      {bagWaits && (
        <group position={[BAG_AT.x, 0.1, BAG_AT.z]} rotation={[0, 0.5, 0]}>
          <PaperBag />
        </group>
      )}
      <Water runs={() => works('scrub')}>
        {dirty && !platesAreOut && (
          <group position={[-0.1, 0.045, 0.02]} rotation={[0.35, 0, 0.3]}>
            <Plate />
            <Dirt />
          </group>
        )}
        {greasy && (
          // With its handle up over the edge.
          <group position={[0.07, 0.05, 0.05]} rotation={[0, 0, 0.75]}>
            <group rotation={[0, -Math.PI / 2, 0]}>
              <Pan>
                <Grease />
              </Pan>
            </group>
          </group>
        )}
        {bowlIsDirty && (
          <group position={[-0.07, 0.03, 0.14]} rotation={[0.3, 0, 0]}>
            <Salad stage="none" left />
          </group>
        )}
      </Water>
      {looking && <CloseUp key={looking} store={looking} />}
    </group>
  )
}

/** The tap runs into some foam while somebody washes up. */
function Water({
  runs,
  children,
}: {
  runs: () => boolean
  /** What stands in it. */
  children: ReactNode
}) {
  const water = useRef<Group>(null)
  useFrame(() => {
    if (water.current) water.current.visible = runs()
  })
  return (
    <group ref={water} position={[...TAP.at]} visible={false}>
      <Rod
        at={[0, TAP.falls / 2, 0]}
        radius={0.007}
        top={0.01}
        height={TAP.falls}
        color="#dff1f6"
        rough={0.1}
      />
      <Block
        at={[0, 0.03, 0.065]}
        size={[0.41, 0.004, 0.3]}
        color="#cfe6ec"
        rough={0.1}
        round={0.002}
      />
      {Array.from({ length: 16 }, (_, index) => (
        <Ball
          key={index}
          at={[
            Math.sin(index * 2.4) * 0.035 * Math.sqrt(index),
            0.034,
            0.065 + Math.cos(index * 2.4) * 0.026 * Math.sqrt(index),
          ]}
          size={0.018 + (index % 3) * 0.007}
          color="#ffffff"
          rough={0.6}
        />
      ))}
      {children}
    </group>
  )
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Turns doors to where they should be, and hides what is behind closed ones. */
function useDoor(
  isOpen: () => boolean,
  turn: (share: number) => void,
  store: StoreId,
) {
  const inside = useRef<Group>(null)
  const share = useRef(0)
  const was = useRef(false)
  useFrame((_, delta) => {
    const open = isOpen()
    if (open !== was.current) {
      was.current = open
      creak(store, open)
    }
    share.current = calm()
      ? Number(open)
      : MathUtils.damp(share.current, Number(open), 7, Math.min(delta, 0.1))
    turn(share.current)
    if (inside.current) inside.current.visible = share.current > 0.02
  })
  return inside
}

function Fridge({
  isOpen,
  children,
}: {
  isOpen: () => boolean
  children: ReactNode
}) {
  const door = useRef<Group>(null)
  const inside = useDoor(
    isOpen,
    (share) => {
      if (door.current)
        door.current.rotation.y = share * DOORS_OPEN_ANGLE.fridge
    },
    'fridge',
  )
  const { wide, high, deep, freezer } = FRIDGE
  const body = deep - 0.05
  const tall = high - freezer
  const middle = freezer + tall / 2
  return (
    <group position={[...STORES.fridge.at]}>
      <Baked>
        {/* The freezer is below, and stays shut. */}
        <Block
          at={[0, freezer / 2, 0]}
          size={[wide, freezer, deep]}
          {...WHITE}
          round={0.02}
        />
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * (wide / 2 - WALL / 2), middle, -0.025]}
            size={[WALL, tall, body]}
            {...WHITE}
            round={0.01}
          />
        ))}
        <Block
          at={[0, high - WALL / 2, -0.025]}
          size={[wide, WALL, body]}
          {...WHITE}
          round={0.01}
        />
        <Block
          at={[0, middle, -deep / 2 + 0.02]}
          size={[wide - 0.02, tall, 0.03]}
          {...WHITE}
          round={0.005}
        />
      </Baked>
      <group ref={inside} visible={false}>
        <Block
          at={[0, middle, -deep / 2 + 0.05]}
          size={[wide - WALL * 2, tall - WALL, 0.02]}
          {...LINER}
          round={0.004}
        />
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * (wide / 2 - WALL - 0.004), middle, -0.03]}
            size={[0.008, tall - WALL, body - 0.03]}
            {...LINER}
            round={0.002}
          />
        ))}
        <Block
          at={[0, freezer + 0.012, -0.03]}
          size={[wide - WALL * 2, 0.02, body - 0.03]}
          {...LINER}
          round={0.002}
        />
        <Block
          at={[0, high - WALL - 0.012, 0.05]}
          size={[0.3, 0.02, 0.12]}
          color="#fff6dd"
          glow={1.4}
        />
        {FRIDGE_SHELVES.slice(1).map((y) => (
          <GlassShelf key={y} y={y} wide={wide - WALL * 2} deep={0.54} />
        ))}
        {/* The front of the drawer for vegetables. */}
        <mesh position={[0, 0.72, 0.235]}>
          <boxGeometry args={[wide - WALL * 2 - 0.02, 0.11, 0.008]} />
          <meshStandardMaterial
            color="#d5e6ea"
            roughness={0.1}
            transparent
            opacity={0.35}
          />
        </mesh>
        <EggTray />
        {children}
      </group>
      <group ref={door} position={[-wide / 2, freezer, deep / 2 - 0.05]}>
        <Baked>
          <Block
            at={[wide / 2, tall / 2 + 0.003, 0.028]}
            size={[wide, tall - 0.006, 0.05]}
            {...WHITE}
            round={0.018}
          />
          <Block
            at={[wide / 2, tall / 2, -0.002]}
            size={[wide - 0.08, tall - 0.08, 0.012]}
            {...LINER}
            round={0.004}
          />
          {/* The door has shelves of its own, for bottles. */}
          {[0.12, 0.55, 0.9].map((y) => (
            <Block
              key={y}
              at={[wide / 2, y, -0.045]}
              size={[wide - 0.12, 0.07, 0.075]}
              color="#e3eef0"
              rough={0.2}
              round={0.008}
            />
          ))}
          {[
            { x: 0.16, glass: '#3f6b3a', cap: '#c9a13b' },
            { x: 0.27, glass: '#a3281f', cap: '#f0ece2' },
            { x: 0.52, glass: '#d9a53a', cap: '#3a5f8a' },
          ].map((bottle) => (
            <Bottle key={bottle.x} {...bottle} />
          ))}
          <Rod
            at={[wide - 0.07, 0.48, 0.075]}
            radius={0.012}
            height={0.5}
            {...STEEL}
          />
        </Baked>
      </group>
    </group>
  )
}

/** Something to drink or to pour over it, in the door. */
const Bottle = ({
  x,
  glass,
  cap,
}: {
  x: number
  glass: string
  cap: string
}) => (
  <group position={[x, 0.13, -0.045]}>
    <Rod
      at={[0, 0.08, 0]}
      radius={0.031}
      height={0.16}
      color={glass}
      rough={0.15}
    />
    <Rod
      at={[0, 0.185, 0]}
      radius={0.031}
      top={0.012}
      height={0.05}
      color={glass}
      rough={0.15}
    />
    <Rod
      at={[0, 0.225, 0]}
      radius={0.012}
      height={0.04}
      color={glass}
      rough={0.15}
    />
    <Rod
      at={[0, 0.25, 0]}
      radius={0.014}
      height={0.018}
      color={cap}
      rough={0.4}
    />
    <Rod
      at={[0, 0.085, 0]}
      radius={0.0317}
      height={0.07}
      color="#f1ead9"
      rough={0.7}
    />
  </group>
)

const GlassShelf = ({
  y,
  wide,
  deep,
}: {
  y: number
  wide: number
  deep: number
}) => (
  <group position={[0, y - 0.006, -0.03]}>
    <mesh receiveShadow>
      <boxGeometry args={[wide, 0.008, deep]} />
      <meshStandardMaterial
        color="#cfe3e8"
        roughness={0.08}
        transparent
        opacity={0.45}
      />
    </mesh>
    <Block
      at={[0, 0, deep / 2]}
      size={[wide, 0.014, 0.012]}
      color="#e9eef0"
      rough={0.3}
      round={0.003}
    />
  </group>
)

const EggTray = () => {
  const [x, y, z] = PILES.egg.at
  return (
    <Block
      at={[x + 0.065, y, z - 0.032]}
      size={[0.22, 0.024, 0.15]}
      color="#a8a39a"
      rough={0.95}
      round={0.006}
    />
  )
}

/** Both hang on the wall, and one is wider. */
function Cupboard({
  store,
  isOpen,
  children,
}: {
  store: 'cupboard' | 'pantry'
  isOpen: () => boolean
  children: ReactNode
}) {
  const left = useRef<Group>(null)
  const right = useRef<Group>(null)
  const inside = useDoor(
    isOpen,
    (share) => {
      if (left.current)
        left.current.rotation.y = share * -DOORS_OPEN_ANGLE[store]
      if (right.current)
        right.current.rotation.y = share * DOORS_OPEN_ANGLE[store]
    },
    store,
  )
  const { wide, high, deep } = store === 'pantry' ? PANTRY : CUPBOARD
  const body = deep - 0.02
  const leaf = wide / 2
  return (
    <group position={[...STORES[store].at]}>
      <Baked>
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * (wide / 2 - 0.009), high / 2, body / 2]}
            size={[0.018, high, body]}
            {...SAGE}
            round={0.003}
          />
        ))}
        {[0.009, high - 0.009].map((y) => (
          <Block
            key={y}
            at={[0, y, body / 2]}
            size={[wide - 0.02, 0.018, body]}
            {...SAGE}
            round={0.003}
          />
        ))}
        <Block
          at={[0, high / 2, 0.008]}
          size={[wide - 0.02, high - 0.02, 0.012]}
          color="#f3efe6"
          rough={0.6}
          round={0.002}
        />
      </Baked>
      <group ref={inside} visible={false}>
        {CUPBOARD_SHELVES.slice(1).map((y) => (
          <Block
            key={y}
            at={[0, y - 0.009, body / 2]}
            size={[wide - 0.036, 0.018, body - 0.02]}
            color="#f3efe6"
            rough={0.6}
            round={0.003}
          />
        ))}
        {children}
      </group>
      {[-1, 1].map((side) => (
        <group
          key={side}
          ref={side < 0 ? left : right}
          position={[(side * wide) / 2, 0, body]}
        >
          <Block
            at={[(-side * leaf) / 2, high / 2, 0.01]}
            size={[leaf - 0.004, high - 0.004, 0.02]}
            {...SAGE}
            round={0.004}
          />
          <Rod
            at={[-side * (leaf - 0.035), 0.16, 0.035]}
            radius={0.006}
            height={0.14}
            {...STEEL}
          />
        </group>
      ))}
    </group>
  )
}

/** On its back, and then a quarter round. */
const LYING_TURN = new Euler(-Math.PI / 2, 0, Math.PI / 2)

const Piles = ({ store, shelves }: { store: StoreId; shelves: Shelves }) =>
  Object.entries(PILES).map(([id, pile]) => {
    if (pile.store !== store) return null
    const [x, y, z] = pile.at
    const copies = [[0, 0, 0] as const, ...(pile.more ?? [])]
    return copies
      .slice(0, shelves[id] ?? 0)
      .map(([right, up, front], index) => (
        <group
          key={`${id}${index}`}
          position={[x + right, y + up, z + front]}
          // Nobody stacks things quite straight.
          rotation={[0, (pile.turn ?? 0) + ((index * 5) % 3) * 0.09 - 0.05, 0]}
        >
          {isThing(id) ? (
            <Thing id={id} />
          ) : (
            <group
              scale={PET_FOOD_SCALE[id]}
              rotation={pile.lies && LYING_TURN}
            >
              <Held itemId={id} />
            </group>
          )}
        </group>
      ))
  })

type Someone = {
  x: number
  z: number
  gesture?: { id: string } | null
} | null
/** How long the plates rattle, in seconds, and how far they jump. */
const PLATE_RATTLE = { time: 0.7, high: 0.012 }

/** The table as you two have set it. A toe against its leg shakes it. */
function Laid({
  kitchen: { table = [], meal, dirty },
  isInSink,
  toes,
}: {
  kitchen: Kitchen
  /** Whether what is dirty is being washed up right now. */
  isInSink: () => boolean
  toes: () => ReadonlyArray<Someone>
}) {
  const has = (id: string) => table.includes(id)
  const things = useRef<Group>(null)
  const since = useRef(Infinity)
  const plates = useRef(new Set<Group>())
  useFrame((_, delta) => {
    const stays = !dirty || !isInSink()
    for (const plate of plates.current) plate.visible = stays
    const [x, y, z] = TABLE
    const isHit = toes().some(
      (one) =>
        one?.gesture?.id === 'toe' && Math.hypot(one.x - x, one.z - z) < 1.8,
    )
    since.current = !isHit
      ? Infinity
      : since.current === Infinity
        ? 0
        : since.current + delta
    if (!things.current) return
    const left = Math.max(0, 1 - since.current / PLATE_RATTLE.time)
    const jump =
      Math.abs(Math.sin(since.current * 38)) * left * PLATE_RATTLE.high
    things.current.position.y = y + (left && !calm() ? jump : 0)
  })
  return (
    <group ref={things} position={[...TABLE]}>
      {PLACES_LAID.map(({ x, z, turn }, side) => (
        <group key={z} position={[x, 0, z]} rotation={[0, turn, 0]}>
          {has('plates') && (
            <group
              ref={(plate) => {
                const all = plates.current
                if (!plate) return
                all.add(plate)
                return () => void all.delete(plate)
              }}
            >
              <Plate />
              {meal?.served && !meal.eaten?.includes(side) ? (
                <group position={[0, 0.021, 0]} scale={0.95}>
                  <Cooked {...meal} />
                </group>
              ) : (
                dirty && <Dirt />
              )}
            </group>
          )}
          {has('cutlery') && (
            <>
              <group position={[-0.155, 0, 0]}>
                <Fork />
              </group>
              <group position={[0.15, 0, 0]}>
                <Knife />
              </group>
            </>
          )}
          {has('glasses') && (
            <group position={[0.175, 0, -0.16]}>
              <Glass />
            </group>
          )}
        </group>
      ))}
      {meal?.served && (
        <group position={[...SERVED_AT]} rotation={[0, -Math.PI / 2, 0]}>
          <Pan>{!has('plates') && <Cooked {...meal} />}</Pan>
        </group>
      )}
      {has('candle') && (
        <group position={[...CANDLE_AT]}>
          <Candle lit />
        </group>
      )}
      {table.filter(isFood).map((id, index) => (
        <group key={id} position={[...LOOSE[index % LOOSE.length]]}>
          <Thing id={id} />
        </group>
      ))}
    </group>
  )
}

/** Brings the camera to the shelves, and the buttons to what is on them. */
function CloseUp({ store }: { store: StoreId }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const canvas = useThree((state) => state.gl.domElement)
  const { at, eye, look } = STORES[store]
  const now = useRef({
    eye: camera.position.clone(),
    look: camera
      .getWorldDirection(new Vector3())
      .multiplyScalar(4)
      .add(camera.position),
  })
  const goal = useMemo(
    () => ({ eye: new Vector3(...eye), look: new Vector3(...look) }),
    [eye, look],
  )
  const point = useRef(new Vector3())
  // Runs after the game has put the camera where it usually is.
  useFrame((_, delta) => {
    const share = calm() ? 1 : 1 - Math.exp(-6 * Math.min(delta, 0.1))
    now.current.eye.lerp(goal.eye, share)
    now.current.look.lerp(goal.look, share)
    camera.position.copy(now.current.eye)
    camera.lookAt(now.current.look)
    camera.updateMatrixWorld()
    const { left, top, width, height } = canvas.getBoundingClientRect()
    const focal = height / 2 / Math.tan((camera.fov * Math.PI) / 360)
    for (const [id, button] of view.buttons) {
      const pile = PILES[id]
      const { x, y, z } = pileMiddle(id)
      const distance = point.current.set(x, y, z).distanceTo(camera.position)
      point.current.project(camera)
      const [wide, high] = pile.size
      Object.assign(button.style, {
        left: `${left + ((point.current.x + 1) / 2) * width}px`,
        top: `${top + ((1 - point.current.y) / 2) * height}px`,
        width: `${(wide * focal) / distance}px`,
        height: `${(high * focal) / distance}px`,
      })
    }
  })
  function pileMiddle(id: string) {
    const pile = PILES[id]
    // Piles that go to the right have their middle there too.
    const right = Math.max(0, ...(pile.more ?? []).map(([x]) => x)) / 2
    return {
      x: at[0] + pile.at[0] + right,
      y: at[1] + pile.at[1] + pile.size[1] / 2,
      z: at[2] + pile.at[2],
    }
  }
  return null
}
