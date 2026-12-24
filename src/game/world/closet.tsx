import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import { CLOSET, DOORS_OPEN_ANGLE, WIDTH } from '../features/closet/places'
import { closet, useIsOpen } from '../features/closet/state'
import { Baked } from './baked'
import { Block, Rod } from './parts'
import { Model } from './real'

const PAINTED = '#f3efe6'
const OAK = '#e8cfae'
const BRASS = '#a38a5c'
const DEPTH = 0.58
const HEIGHT = 2.06
/** How thick its boards are. */
const BOARD_THICKNESS_M = 0.022
/** Heights inside it, in metres above the floor. */
export const RAIL_HEIGHT_M = 1.62
export const SHOE_SHELF = 0.44
const TOP_SHELF = 1.76
const BLANKETS = [
  ['#b98f72', 0.42, 0],
  ['#8d9a9c', 0.42, 1],
  ['#d9c4a4', -0.05, 0],
] as const

/** The closet without its doors, to be baked with the rest of the furniture. */
export function ClosetBody() {
  const inside = WIDTH - BOARD_THICKNESS_M * 2
  const board = { color: OAK, scan: 'oak', round: 0.003 } as const
  return (
    <group position={[CLOSET.x, 0, CLOSET.z]}>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[0, HEIGHT / 2, side * (WIDTH / 2 - BOARD_THICKNESS_M / 2)]}
            size={[DEPTH, HEIGHT, BOARD_THICKNESS_M]}
            color={PAINTED}
            rough={0.45}
            round={0.004}
          />
          <Block
            at={[0, HEIGHT / 2, side * (WIDTH / 2 - BOARD_THICKNESS_M - 0.004)]}
            size={[DEPTH - 0.03, HEIGHT - 0.08, 0.008]}
            {...board}
          />
        </group>
      ))}
      <Block
        at={[0, HEIGHT - 0.03, 0]}
        size={[DEPTH, 0.06, WIDTH]}
        color={PAINTED}
        rough={0.45}
        round={0.006}
      />
      <Block
        at={[-0.01, 0.04, 0]}
        size={[DEPTH - 0.02, 0.08, WIDTH]}
        color={PAINTED}
        rough={0.45}
        round={0.004}
      />
      <Block
        at={[-DEPTH / 2 + 0.01, HEIGHT / 2, 0]}
        size={[0.018, HEIGHT - 0.08, inside]}
        {...board}
      />
      {[0.09, SHOE_SHELF - BOARD_THICKNESS_M / 2, TOP_SHELF].map((y) => (
        <Block
          key={y}
          at={[-0.01, y, 0]}
          size={[DEPTH - 0.04, BOARD_THICKNESS_M, inside]}
          {...board}
        />
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[0.23, 0.26, (side * inside) / 4]}>
          <Block
            at={[0, 0, 0]}
            size={[0.02, 0.3, inside / 2 - 0.01]}
            {...board}
          />
          <Rod
            at={[0.022, 0.02, 0]}
            radius={0.014}
            height={0.025}
            rotation={[0, 0, Math.PI / 2]}
            color={BRASS}
            metal={0.9}
            rough={0.35}
          />
        </group>
      ))}
      <Rod
        at={[0, RAIL_HEIGHT_M, 0]}
        radius={0.013}
        height={inside}
        rotation={[Math.PI / 2, 0, 0]}
        color="#b9bdbd"
        metal={0.9}
        rough={0.3}
      />
      {/* Folded blankets. */}
      {BLANKETS.map(([color, z, layer]) => (
        <Block
          key={color}
          at={[0.02, TOP_SHELF + 0.052 + layer * 0.075, z]}
          size={[0.42 - layer * 0.03, 0.072, 0.4]}
          color={color}
          scan="linen"
          round={0.032}
        />
      ))}
      <Model
        name="basket"
        at={[0, HEIGHT, 0.3]}
        turn={Math.PI / 2}
        scale={1.3}
      />
    </group>
  )
}

/** Its two doors. They open while somebody stands at it. */
export function ClosetDoors() {
  const isOpen = useIsOpen()
  const doors = useRef<Array<Group | null>>([])
  useFrame((_, delta) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const goal = isOpen ? 1 : 0
    closet.ajar = still
      ? goal
      : MathUtils.damp(closet.ajar, goal, 5, Math.min(delta, 0.1))
    if (Math.abs(closet.ajar - goal) < 0.002) closet.ajar = goal
    doors.current.forEach((door, index) => {
      if (door)
        door.rotation.y = (index ? 1 : -1) * DOORS_OPEN_ANGLE * closet.ajar
    })
  })
  const wide = WIDTH / 2 - 0.004
  return [1, -1].map((side, index) => (
    <group
      key={side}
      ref={(door) => {
        doors.current[index] = door
      }}
      position={[
        CLOSET.x + DEPTH / 2,
        1.04,
        CLOSET.z + (side * WIDTH) / 2 - side * 0.002,
      ]}
    >
      <Baked>
        <group position={[0.012, 0, (-side * wide) / 2]}>
          <Block
            at={[0, 0, 0]}
            size={[0.022, 1.92, wide - 0.004]}
            color={PAINTED}
            rough={0.45}
            round={0.004}
          />
          {/* A raised panel in each half, inside and out. */}
          {[-0.49, 0.46].map((y) =>
            [-0.012, 0.012].map((x) => (
              <Block
                key={`${x}${y}`}
                at={[x, y, 0]}
                size={[0.014, 0.78, 0.5]}
                color={PAINTED}
                rough={0.45}
                round={0.006}
              />
            )),
          )}
          <Rod
            at={[0.045, -0.02, -side * (wide / 2 - 0.05)]}
            radius={0.009}
            height={0.16}
            color={BRASS}
            metal={0.9}
            rough={0.35}
          />
        </group>
      </Baked>
    </group>
  ))
}
