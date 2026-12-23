import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Raycaster, Vector2, Vector3 } from 'three'
import type { Object3D } from 'three'
import { skinOf } from '../../world/skin'
import type { Skin } from '../../world/skin'
import { letGo, touches } from '../../world/touch'
import type { Whose } from '../../world/touch'
import { walker } from '../../world/walker'
import { hand } from './hand'
import { strokeAt } from './parts'

/** How long a hand takes over one stroke, and rests on the fur after it. */
const STROKE_TAKES_MS = 850
const RESTS_MS = 1_300
/** The palm is this thick, in metres. */
const PALM = 0.04
/** How far beside the pet the mouse can be, in metres. */
const BESIDE = 0.12
/** Nobody has arms as long as this. */
const TOO_FAR = 1.7
/** How high the hand goes between two strokes. */
const LIFTS = 0.09

const mouse = new Vector2()
const pointer = new Raycaster()
const before = new Vector3()
const step = new Vector3()

type Goal = { at: Vector3; out: Vector3; press: number }

/**
 * Lays the hands on the pet: your own under the mouse, or along the part whose
 * button you pressed, and that of your partner where they stroke it.
 */
export default function Hands() {
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const known = useRef<{ body: Object3D; skin: Skin } | null>(null)
  useEffect(
    () => () => {
      letGo('own')
      letGo('partner')
    },
    [],
  )

  /** Where a hand wants to be. Null when it has nothing to do here. */
  function goalOf(whose: Whose, body: Object3D, skin: NonNullable<Skin>) {
    const from = whose === 'own' ? walker : hand.partner
    if (!from) return null
    const { x, z } = body.getWorldPosition(step)
    if (Math.hypot(from.x - x, from.z - z) > TOO_FAR) return null
    const goal: Goal = { at: new Vector3(), out: new Vector3(), press: 1 }
    const { stroke, over: tool = 0 } = hand.doing[whose]
    const since = stroke ? performance.now() - stroke.at : Infinity
    if (stroke && since < STROKE_TAKES_MS) {
      const share = MathUtils.smoothstep(since / STROKE_TAKES_MS, 0, 1)
      skin.near(strokeAt(body, stroke.place, from, share), goal)
    } else if (whose === 'own' && hand.mouse) {
      const { left, top, width, height } = canvas.getBoundingClientRect()
      mouse.set(
        ((hand.mouse.x - left) / width) * 2 - 1,
        1 - ((hand.mouse.y - top) / height) * 2,
      )
      pointer.setFromCamera(mouse, camera)
      if (skin.under(pointer.ray, goal) > BESIDE) goal.press = 0
    } else if (stroke && since < STROKE_TAKES_MS + RESTS_MS) {
      skin.near(strokeAt(body, stroke.place, from, 1), goal)
    } else return null
    goal.at.addScaledVector(goal.out, PALM)
    if (goal.press === 0) goal.at.y += LIFTS
    if (tool) {
      // Held over it, not on it.
      goal.at.addScaledVector(goal.out, tool * 0.4)
      goal.at.y += tool
      goal.press = 0
    }
    return goal
  }

  // Ahead of the pet and the people, who look at what comes out of it.
  useFrame((_, delta) => {
    const seconds = Math.min(delta, 0.1)
    const { body } = hand
    if (body && known.current?.body !== body)
      known.current = { body, skin: skinOf(body) }
    const skin = body && known.current?.skin
    skin?.update()
    for (const whose of ['own', 'partner'] as const) {
      const touch = touches[whose]
      const goal = skin && goalOf(whose, body, skin)
      const reached = touch.reach > 0.01
      touch.reach = MathUtils.damp(touch.reach, goal ? 1 : 0, 9, seconds)
      if (!goal) {
        touch.press = MathUtils.damp(touch.press, 0, 14, seconds)
        if (touch.reach < 0.01) letGo(whose)
        continue
      }
      const gap = reached ? touch.at.distanceTo(goal.at) : 0
      const lift = goal.press && gap > 0.12 ? Math.min(LIFTS, gap * 0.35) : 0
      goal.at.addScaledVector(goal.out, lift)
      before.copy(touch.at)
      const share = reached ? 1 - Math.exp(-17 * seconds) : 1
      touch.at.lerp(goal.at, share)
      touch.out.lerp(goal.out, reached ? share : 1).normalize()
      touch.press = MathUtils.damp(
        touch.press,
        lift ? 0.2 : goal.press * touch.reach,
        12,
        seconds,
      )
      step.copy(touch.at).sub(before)
      step.addScaledVector(touch.out, -step.dot(touch.out))
      if (!lift && step.length() > 0.0015)
        touch.way.lerp(step.normalize(), 0.3).normalize()
    }
  }, -1)
  return null
}
