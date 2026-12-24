import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MathUtils, Raycaster, Vector2, Vector3 } from 'three'
import type { Group } from 'three'
import { CLOTHES_COLORS, OUTFITS } from '../../../../convex/lib/look'
import type { Look, OutfitId } from '../../../../convex/lib/look'
import {
  HANGER_HOLDS_AT,
  makeClothes,
  makeShoes,
} from '../../world/blob/clothes'
import type { Dye } from '../../world/blob/clothes'
import { RAIL_HEIGHT_M, SHOE_SHELF } from '../../world/closet'
import { Rod } from '../../world/parts'
import { mover, walker } from '../../world/walker'
import { CLOSET } from './places'
import { dyeOf } from './rail'
import type { Dyes } from './rail'
import { closet, isSame } from './state'
import type { Thing } from './state'

const HUNG = OUTFITS.filter(({ id }) => id !== 'none')
/** From one hanger to the next, in metres. */
const HANGERS_APART_M = 0.066
/** How far clothes are turned towards you, in radians, and all the way. */
const CLOTHES_TURNED = 0.75
const FACING = Math.PI / 2
/** How far they come out of the closet under the mouse. */
const COMES_OUT_M = 0.34
/** The hook, above the bar that holds the clothes. */
const HOOK_ABOVE_BAR_M = 0.1

/** The pairs on the shelf, from left to right. */
const SHOE_PAIRS = ['red', 'mustard', 'green', 'blue', 'black'] as const
const PAIRS_APART = 0.262

/** What hangs and stands in the closet. */
export default function Contents({
  worn,
  dyes,
}: {
  /** What whoever stands at it is wearing, so it is not in there. */
  worn: Pick<Look, 'outfit' | 'shoes'>
  dyes: Dyes
}) {
  const all = useRef<Group>(null)
  const ready = useOneByOne(HUNG.length)
  useFrame(() => {
    if (all.current) all.current.visible = closet.ajar > 0.01
  })
  return (
    <group ref={all} position={[CLOSET.x, 0, CLOSET.z]} visible={false}>
      {HUNG.slice(0, ready).map(({ id }, index) => (
        <Hanger
          key={id}
          outfit={id}
          dye={dyeOf(dyes, id)}
          z={((HUNG.length - 1) / 2 - index) * HANGERS_APART_M}
          isEmpty={worn.outfit === id}
        />
      ))}
      {SHOE_PAIRS.map((id, index) => (
        <Pair
          key={id}
          id={id}
          z={((SHOE_PAIRS.length - 1) / 2 - index) * PAIRS_APART}
          isGone={worn.shoes === id}
        />
      ))}
    </group>
  )
}

/** Drawing clothes takes a moment each, so they are not all made in one frame. */
function useOneByOne(count: number) {
  const [ready, setReady] = useState(0)
  useEffect(() => {
    if (ready >= count) return
    const timer = setTimeout(() => setReady(ready + 1), 60)
    return () => clearTimeout(timer)
  }, [ready, count])
  return ready
}

/** Comes forward while the mouse is on it. */
function useComesOut(thing: Thing, turned: number, out: number) {
  const body = useRef<Group>(null)
  const share = useRef(0)
  useFrame((_, delta) => {
    if (!body.current) return
    const goal = isSame(closet.over, thing) ? 1 : 0
    share.current = MathUtils.damp(share.current, goal, 10, delta)
    body.current.position.x = out * share.current
    body.current.rotation.y = MathUtils.lerp(turned, FACING, share.current)
  })
  return body
}

function Hanger({
  outfit,
  dye: { top, bottom },
  z,
  isEmpty,
}: {
  outfit: OutfitId
  dye: Dye
  z: number
  isEmpty: boolean
}) {
  // A click on the empty hanger puts back what you wear.
  const thing: Thing = { kind: 'outfit', id: isEmpty ? 'none' : outfit }
  const made = useMemo(
    () => makeClothes(outfit, { top, bottom }),
    [outfit, top, bottom],
  )
  useEffect(() => () => made.dispose(), [made])
  const body = useComesOut(thing, CLOTHES_TURNED, isEmpty ? 0 : COMES_OUT_M)
  const long = isEmpty ? 0.14 : 0.72
  return (
    <>
      <Touch
        thing={thing}
        at={[0, RAIL_HEIGHT_M - long / 2, z]}
        turn={CLOTHES_TURNED}
        size={[0.48, long, 0.05]}
      />
      <group ref={body} position={[0, RAIL_HEIGHT_M, z]}>
        <mesh position={[0, 0.002, 0]}>
          <torusGeometry args={[0.02, 0.0035, 6, 16, Math.PI * 1.35]} />
          <meshStandardMaterial
            color="#b9bdbd"
            metalness={0.9}
            roughness={0.3}
          />
        </mesh>
        <Rod
          at={[0, -HOOK_ABOVE_BAR_M / 2 - 0.008, 0]}
          radius={0.0035}
          height={HOOK_ABOVE_BAR_M - 0.02}
          color="#b9bdbd"
          metal={0.9}
          rough={0.3}
          sides={8}
        />
        {[-1, 1].map((side) => (
          <Rod
            key={side}
            at={[side * 0.09, -HOOK_ABOVE_BAR_M - 0.025, 0]}
            radius={0.011}
            height={0.19}
            rotation={[0, 0, side * (Math.PI / 2 - 0.3)]}
            color="#a9774a"
            rough={0.5}
            sides={10}
          />
        ))}
        <primitive
          object={made.clothes}
          position={[0, -HOOK_ABOVE_BAR_M - HANGER_HOLDS_AT, 0]}
          visible={!isEmpty}
        />
      </group>
    </>
  )
}

function Pair({
  id,
  z,
  isGone,
}: {
  id: (typeof SHOE_PAIRS)[number]
  z: number
  isGone: boolean
}) {
  const thing: Thing = { kind: 'shoes', id }
  const made = useMemo(
    () => makeShoes(CLOTHES_COLORS.find((one) => one.id === id)!.color),
    [id],
  )
  useEffect(() => () => made.dispose(), [made])
  const body = useComesOut(thing, FACING, 0.12)
  return (
    <>
      {!isGone && (
        <Touch
          thing={thing}
          at={[0, SHOE_SHELF + 0.07, z]}
          size={[0.24, 0.16, PAIRS_APART]}
        />
      )}
      <group ref={body} position={[0, SHOE_SHELF, z]} visible={!isGone}>
        <primitive object={made.shoes} />
      </group>
    </>
  )
}

/**
 * Where the mouse finds a thing. It is not drawn, and stays where it is while
 * the thing comes out, so that nothing jumps to and fro under the mouse.
 */
const Touch = ({
  thing,
  at,
  turn = 0,
  size,
}: {
  thing: Thing
  at: [number, number, number]
  turn?: number
  size: [number, number, number]
}) => (
  <mesh
    name={TOUCH}
    visible={false}
    position={at}
    rotation={[0, turn, 0]}
    userData={{ thing }}
  >
    <boxGeometry args={size} />
  </mesh>
)
const TOUCH = 'closet-touch'

/** The camera, in front of the closet and whoever stands beside it. */
const CLOSET_CAMERA = { x: -1.85, y: 1.6 }
const LOOK = { x: -6, y: 0.62 }
/** How far the picture moves from the closet towards you. */
const PICTURE_ASIDE_M = 0.3
const STEPS = 2.4

/** Takes you to your place beside the closet, and the camera in front of it. */
export function CloseUp({
  stand,
  onReady,
}: {
  stand: { x: number; z: number }
  /** You are there, so the doors can open. */
  onReady: () => void
}) {
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const scene = useThree((state) => state.scene)
  const eye = useRef(camera.position.clone())
  const look = useRef(new Vector3(walker.x, 0.8, walker.z))
  const isThere = useRef(false)
  const middle = CLOSET.z + Math.sign(stand.z - CLOSET.z) * PICTURE_ASIDE_M

  useEffect(() => {
    const ray = new Raycaster()
    closet.thingAt = (x, y) => {
      const { left, top, width, height } = canvas.getBoundingClientRect()
      ray.setFromCamera(
        new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2),
        camera,
      )
      const [hit] = ray.intersectObjects(
        scene.getObjectsByProperty('name', TOUCH),
      )
      return (hit?.object.userData.thing as Thing | undefined) ?? null
    }
    return () => {
      closet.thingAt = null
      closet.over = null
    }
  }, [camera, canvas, scene])

  // Runs after the game has put the camera where it usually is.
  useFrame((_, delta) => {
    const seconds = Math.min(delta, 0.1)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!isThere.current) {
      const x = stand.x - walker.x
      const z = stand.z - walker.z
      const left = Math.hypot(x, z)
      const far = still ? left : Math.min(left, STEPS * seconds)
      if (left > far + 0.001) {
        walker.x += (x / left) * far
        walker.z += (z / left) * far
        walker.turn = Math.atan2(x, z)
        mover.speed = STEPS
      } else {
        isThere.current = true
        Object.assign(walker, {
          ...stand,
          turn: Math.atan2(CLOSET_CAMERA.x - stand.x, middle - stand.z),
        })
        mover.speed = 0
        onReady()
      }
    }
    const share = still ? 1 : 1 - Math.exp(-5 * seconds)
    eye.current.lerp(
      new Vector3(CLOSET_CAMERA.x, CLOSET_CAMERA.y, middle),
      share,
    )
    look.current.lerp(new Vector3(LOOK.x, LOOK.y, middle), share)
    camera.position.copy(eye.current)
    camera.lookAt(look.current)
    camera.updateMatrixWorld()
  })
  return null
}
