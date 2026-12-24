import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type PerspectiveCamera, Vector3 } from 'three'
import type { Floor } from '../../../../convex/lib/museum'
import { CAMERA_FROM_TARGET } from '../../world/levels'
import { walker } from '../../world/walker'
import {
  PLAYS_WITHIN_M,
  BOARD,
  CHALKBOARD,
  GLASS,
  HALL,
  LEVELS,
  fromBoard,
} from './places'

type Spot = { x: number; z: number }
/** Whatever is closer to the camera than `past` is not in the picture. */
type Shot = { eye: Vector3; look: Vector3; past?: number }
const HALL_AWAY = 2.75

const VIEWS = {
  /**
   * Dingley Hall, with its two smallest visitors in the middle below. Seen
   * past the rope and whoever stands there, or you would hide yourselves.
   */
  hall: (): Shot => ({
    eye: new Vector3(HALL.x + 0.35, 1.3, HALL.z + HALL_AWAY),
    look: new Vector3(HALL.x, 0.92, HALL.z),
    past: HALL_AWAY - 0.6,
  }),
  /** From the school benches, over the heads in the first row. */
  slate: (): Shot => ({
    eye: new Vector3(CHALKBOARD.x, 2.05, CHALKBOARD.z + 5.2),
    look: new Vector3(CHALKBOARD.x + 0.25, 1.8, CHALKBOARD.z),
  }),
  window: (): Shot => {
    const x = (GLASS.from + GLASS.to) / 2
    return {
      eye: new Vector3(x, 1.6, GLASS.z + 3.1),
      look: new Vector3(x, 1.42, GLASS.z),
    }
  },
}
export type View = keyof typeof VIEWS

/** From where the camera looks in every room, only further away or closer. */
const over = (look: Vector3, times = 1): Shot => ({
  look,
  eye: new Vector3(
    CAMERA_FROM_TARGET.x,
    CAMERA_FROM_TARGET.y,
    CAMERA_FROM_TARGET.z,
  )
    .multiplyScalar(times)
    .add(look),
})
/** All of the board, wherever you stand around it. */
const BOARD_SHOT = over(new Vector3(BOARD.x + 0.25, 0.2, BOARD.z), 1.12)
/** What the game itself is looking at. */
function usual(floor: Floor): Shot {
  const { camera, height } = LEVELS[floor]
  return over(
    new Vector3(
      MathUtils.clamp(walker.x, -camera.x, camera.x),
      0.8 + height!(walker.x, walker.z),
      MathUtils.clamp(walker.z, -camera.z, camera.z),
    ),
  )
}
/** Metres you can shift before you have walked away. */
const STILL_LOOKING_WITHIN_M = 0.2

/**
 * Takes the camera to a close look until you walk on, and to the whole board
 * while you play. The rest of the time it leaves it alone.
 */
export function Camera({
  floor,
  view,
  plays,
  onLeave,
  onBoard,
}: {
  floor: Floor
  view: View | null
  plays: boolean
  onLeave: () => void
  onBoard: (isThere: boolean) => void
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const close = useRef<{ stood: Spot; shot: Shot } | null>(null)
  const now = useRef<Shot | null>(null)
  const usualPast = useRef(camera.near)
  const last = useRef(floor)
  const wasThere = useRef(false)
  useEffect(() => {
    close.current = view && {
      stood: { x: walker.x, z: walker.z },
      shot: VIEWS[view](),
    }
  }, [view])

  const cut = (past = usualPast.current) => {
    if (camera.near === past) return
    camera.near = past
    camera.updateProjectionMatrix()
  }
  // Leaving the museum gives the camera back as it was.
  useEffect(() => () => cut(), [])

  // Runs after the game has put the camera where it usually is.
  useFrame((_, delta) => {
    // The game takes the camera up the stairs itself.
    if (last.current !== floor) {
      now.current = null
      cut()
    }
    last.current = floor
    if (close.current) {
      const { x, z } = close.current.stood
      if (Math.hypot(walker.x - x, walker.z - z) > STILL_LOOKING_WITHIN_M) {
        close.current = null
        onLeave()
      }
    }
    const isThere = floor === 'museum-up' && fromBoard(walker) < PLAYS_WITHIN_M
    if (isThere !== wasThere.current) onBoard(isThere)
    wasThere.current = isThere
    const wanted = close.current?.shot ?? (plays && isThere ? BOARD_SHOT : null)
    if (!wanted && !now.current) return
    const goal = wanted ?? usual(floor)
    now.current ??= {
      eye: camera.position.clone(),
      look: usual(floor).look,
    }
    const { eye, look } = now.current
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const share = still ? 1 : 1 - Math.exp(-4 * Math.min(delta, 0.1))
    eye.lerp(goal.eye, share)
    look.lerp(goal.look, share)
    camera.position.copy(eye)
    camera.lookAt(look)
    const past = goal.past ?? usualPast.current
    cut(MathUtils.lerp(camera.near, past, share))
    if (!wanted && eye.distanceTo(goal.eye) < 0.05) {
      now.current = null
      cut()
    }
  })
  return null
}
