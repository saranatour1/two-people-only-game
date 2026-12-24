import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Raycaster, Vector2, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Place } from '../../../../convex/lib/care'
import { skinOf } from '../../world/skin'
import type { Skin } from '../../world/skin'
import { letGo, touches } from '../../world/touch'
import type { Whose } from '../../world/touch'
import { walker } from '../../world/walker'
import { pawUp } from '../trick/paw'
import { PALM_THICKNESS_M, hand, isClose } from './hand'
import { headOf, mouthOf, noseOf, pawOf, strokeAt } from './parts'

/** How long a hand takes over one stroke and the way back, and how many it does. */
const STROKE_TAKES_MS = 1_300
const TIMES = 2
/** The part of that time that it lies on the fur. */
const SHARE_ON_FUR = 0.72
/** How long it stays there after them. */
const HAND_RESTS_MS = 1_300
/** The pet smells a new hand for this long, and then the hand comes closer. */
const PET_SMELLS_HAND_MS = 1_500
/** A hand that rests moves this slowly, to and fro. */
const LAZY_STROKE_MS = 4_200
/** How far beside the pet the mouse can be, in metres. */
const MOUSE_BESIDE_PET_M = 0.12
/** Nobody has arms as long as this. */
const ARM_REACH_M = 1.7
/** How high the hand goes between two strokes. */
const LIFTED_BETWEEN_STROKES_M = 0.09
/** Rounds a second of a hand that rubs, times 2 pi. */
const RUBBING_SPEED = 13
/** How thick what it rubs in is, in metres. */
const SUDS_THICKNESS_M = 0.012
/** How much further up the towel hand goes than it was told to, in metres. */
const TOWEL_HAND_HIGHER_M = 0.13

/** How far from its mouth the hand on a tube is, in metres, and how it slopes. */
const TUBE_AT = { back: 0.162, slope: 0.5 }

/**
 * A hand that waits for a paw: how far ahead of it and how high, how far its toes
 * are from the bone, and how thick it is, in metres.
 */
const PAW_AT = {
  ahead: 0.16,
  toes: 0.015,
  waits: 0.17,
  under: 0.015,
}

/** Where that mouth is, without its nodding, and when that was. */
const offered = { at: new Vector3(), when: -Infinity }
const mouse = new Vector2()
const pointer = new Raycaster()
const before = new Vector3()
const step = new Vector3()
const side = new Vector3()

type Goal = { at: Vector3; out: Vector3; press: number; scratch: number }
/** Under the chin and on the cheeks it is the fingers that move. */
const SCRATCHED: ReadonlyArray<Place> = ['chin', 'cheeks']
const AIR = new Vector3(0, 1, 0)

/**
 * Lays the hands on the pet: your own under the mouse, or along the part whose
 * button you pressed, and that of your partner where they stroke it.
 */
export default function Hands() {
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const known = useRef<{ body: Object3D; skin: Skin } | null>(null)
  /** When your hand first had something to do here. Null while it has not. */
  const since = useRef<number | null>(null)
  useEffect(
    () => () => {
      hand.head = null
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
    if (Math.hypot(from.x - x, from.z - z) > ARM_REACH_M) return null
    const goal: Goal = {
      at: new Vector3(),
      out: new Vector3(),
      press: 1,
      scratch: 0,
    }
    const { stroke, over: tool = 0, rubs = 0, cloth = 0 } = hand.doing[whose]
    if (hand.doing[whose].tube) {
      const mouth = mouthOf(body)
      if (!mouth) return null
      // Its head goes up and down with every lick. Your hand does not.
      const gone = (performance.now() - offered.when) / 1_000
      const share = gone > 0.5 ? 1 : 1 - Math.exp(-4 * gone)
      offered.at.lerp(mouth.at, share)
      offered.when = performance.now()
      const { back, slope } = TUBE_AT
      step.set(offered.at.x - from.x, 0, offered.at.z - from.z).normalize()
      goal.at.copy(offered.at).addScaledVector(step, -back)
      goal.at.y -= slope * back
      goal.out.copy(step).multiplyScalar(-slope).setY(1).normalize()
      goal.press = 0
      return goal
    }
    if (hand.doing[whose].paw) {
      // In front of it at first, and under its paw as soon as that comes up.
      pawOf(body, goal.at)
      const lifted = pawUp() ? 1 : 0
      step.set(from.x - goal.at.x, 0, from.z - goal.at.z).normalize()
      goal.at.addScaledVector(
        step,
        MathUtils.lerp(PAW_AT.ahead, PAW_AT.toes, lifted),
      )
      goal.at.y =
        MathUtils.lerp(PAW_AT.waits, goal.at.y, lifted) -
        PALM_THICKNESS_M -
        PAW_AT.under
      goal.out.set(0, -1, 0)
      goal.press = 0
      return goal
    }
    const time = performance.now()
    const passed = stroke ? (time - stroke.at) / STROKE_TAKES_MS : Infinity
    if (stroke && passed < TIMES) {
      const scratches = SCRATCHED.includes(stroke.place) && !tool
      const way = passed % 1
      // Slowly on, along the fur, and in a small bow back to where it began.
      const back =
        way > SHARE_ON_FUR && passed < TIMES - 1 + SHARE_ON_FUR && !scratches
      const share = back
        ? 1 - MathUtils.smootherstep(way, SHARE_ON_FUR, 1)
        : MathUtils.smootherstep(way, 0, SHARE_ON_FUR)
      skin.near(strokeAt(body, stroke.place, from, share), goal)
      goal.scratch = scratches ? 1 : 0
      if (back) {
        goal.press = 0
        goal.at.y +=
          LIFTED_BETWEEN_STROKES_M * Math.sin(share * Math.PI) -
          LIFTED_BETWEEN_STROKES_M
      }
    } else if (whose === 'own' && hand.mouse) {
      const { left, top, width, height } = canvas.getBoundingClientRect()
      mouse.set(
        ((hand.mouse.x - left) / width) * 2 - 1,
        1 - ((hand.mouse.y - top) / height) * 2,
      )
      pointer.setFromCamera(mouse, camera)
      if (skin.under(pointer.ray, goal) > MOUSE_BESIDE_PET_M) goal.press = 0
    } else if (stroke && passed < TIMES + HAND_RESTS_MS / STROKE_TAKES_MS) {
      skin.near(strokeAt(body, stroke.place, from, 1), goal)
    } else if (whose === 'own' && isClose()) {
      since.current ??= time
      if (time - since.current < PET_SMELLS_HAND_MS) {
        // Held out low, with the back of it up.
        goal.at.copy(noseOf(body))
        goal.out.copy(AIR)
        goal.press = 0
        return goal
      }
      const lazy = 0.3 - 0.25 * Math.cos((time / LAZY_STROKE_MS) * Math.PI * 2)
      skin.near(strokeAt(body, 'back', from, lazy), goal)
      goal.press = 0.6
    } else {
      if (whose === 'own') since.current = null
      return null
    }
    if (whose === 'own' && stroke) since.current ??= -Infinity
    if (rubs && goal.press) {
      const round = (time / 1_000) * RUBBING_SPEED
      side.crossVectors(goal.out, AIR).normalize()
      goal.at.addScaledVector(side, Math.cos(round) * rubs)
      goal.at.addScaledVector(
        side.cross(goal.out),
        Math.sin(round) * rubs * 0.6,
      )
      // A back is round, so the hand would sink into it further out.
      step.copy(goal.at)
      // Whoever dries a pet rubs its back, which an arm can also reach.
      if (cloth) step.y += TOWEL_HAND_HIGHER_M
      skin.near(step, goal)
      goal.at.addScaledVector(goal.out, cloth + SUDS_THICKNESS_M)
      // The fingers work the lather in. On a towel the whole hand rubs.
      goal.scratch = Math.max(goal.scratch, cloth ? 0 : 0.5)
    }
    goal.at.addScaledVector(goal.out, PALM_THICKNESS_M)
    if (goal.press === 0) goal.at.y += LIFTED_BETWEEN_STROKES_M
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
    if (body) hand.head = headOf(body)
    else hand.head = null
    for (const whose of ['own', 'partner'] as const) {
      const touch = touches[whose]
      const goal = skin && goalOf(whose, body, skin)
      const reached = touch.reach > 0.01
      touch.reach = MathUtils.damp(touch.reach, goal ? 1 : 0, 6, seconds)
      if (!goal) {
        touch.press = MathUtils.damp(touch.press, 0, 14, seconds)
        touch.scratch = MathUtils.damp(touch.scratch, 0, 14, seconds)
        if (touch.reach < 0.01) letGo(whose)
        continue
      }
      const gap = reached ? touch.at.distanceTo(goal.at) : 0
      const lift =
        goal.press && gap > 0.12
          ? Math.min(LIFTED_BETWEEN_STROKES_M, gap * 0.35)
          : 0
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
      touch.scratch = MathUtils.damp(touch.scratch, goal.scratch, 12, seconds)
      step.copy(touch.at).sub(before)
      step.addScaledVector(touch.out, -step.dot(touch.out))
      if (!lift && step.length() > 0.0015)
        touch.way.lerp(step.normalize(), 0.3).normalize()
    }
  }, -1)
  return null
}
