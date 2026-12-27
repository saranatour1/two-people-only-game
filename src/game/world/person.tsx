import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimationMixer, Box3, MathUtils, Matrix4, Mesh, Vector3 } from 'three'
import type { Group, Object3D } from 'three'
import type { Look } from '../../../convex/lib/look'
import { featureItem } from '../features'
import { crampAt, nodAt } from '../features/death/aches'
import { fallAt, isUp, riseAt } from '../features/death/fall'
import type { Fall } from '../features/death/fall'
import type { Ill } from '../features/death/ill'
import { leanAt } from '../features/drinks/sway'
import { animate } from '../features/moves/animate'
import { moveOf } from '../features/moves/moves'
import type { Doing } from '../features/moves/moves'
import { bodyAt, wobble } from '../features/moves/gait'
import { legs } from '../features/moves/legs'
import type { Soles } from '../features/moves/legs'
import { calm, poser } from '../features/moves/poses'
import type { Contact } from '../features/moves/poses'
import { sitter } from '../features/moves/sitting'
import type { Chair } from '../features/moves/sitting'
import type { Mood } from './blob/faces'
import { PERSON_ROOM_M, hasGone, isAt } from './bodies'
import { makeFigure } from './blob/figure'
import { holdAt } from './blob/hold'
import {
  EYE_HEIGHT,
  HIPS as LEGS,
  LOWEST_WHEN_SITTING,
  TALLEST_WITH_HAT,
  outlineOf,
} from './blob/shape'
import { WALKS, makeShade } from './footing'
import { Held, heldWidth } from './items'
import { HARDLY_MOVING_S, isDue } from './pace'
import { PERSON_MODELS } from '../packs/files'
import { preload, useModel } from './real'
import type { Touch } from './touch'

type Motion = {
  x: number
  z: number
  turn: number
  seat?: ({ y: number; pose: 'sit' | 'lie' } & Partial<Chair>) | null
  floor?: number
  speed: number
  crouching: boolean
  doing: Doing | null
  touch?: Touch
  rest?: Vector3 | null
  sees?: Vector3 | null
  lean?: { pitch: number; roll: number }
  grips?: Record<'L' | 'R', Contact>
  drunk?: number
  ill?: Ill
  awake?: boolean
  feet?: Soles
  stoop?: number
  mood?: Mood | null
}

export const PERSON_SCALE = 0.76
const HIP_HEIGHT_M = LEGS * PERSON_SCALE
const LIES = 0.95 * PERSON_SCALE
const BACK_THICKNESS_M = 0.2
const SIZE_STEP = 0.035
const WIDER = 0.045

const FAR_FROM_CAMERA_M = 22

export const faceHeight = ({ height }: Pick<Look, 'height'>) =>
  EYE_HEIGHT * PERSON_SCALE * (1 + height * SIZE_STEP)
export const scaleOf = ({ height, width }: Pick<Look, 'height' | 'width'>) => ({
  tall: PERSON_SCALE * (1 + height * SIZE_STEP),
  wide: PERSON_SCALE * (1 + width * WIDER),
})

export const headHeight = ({ height }: Pick<Look, 'height'>) =>
  TALLEST_WITH_HAT * PERSON_SCALE * (1 + height * SIZE_STEP)

const [RIG, MOVES] = PERSON_MODELS

export const preloadPerson = () => preload(PERSON_MODELS, [])

function useBody({
  person,
  outfit,
  hairstyle,
}: Pick<Look, 'person' | 'outfit' | 'hairstyle'>) {
  const { scene, animations } = useModel(RIG)
  const { animations: moves } = useModel(MOVES)
  return useMemo(() => {
    const blob = makeFigure(scene, { person, outfit, hairstyle })
    const { figure } = blob
    const mixer = new AnimationMixer(figure)
    const idle = animations.find((clip) => clip.name === 'Idle')!
    const play = animate(mixer, idle, moves, PERSON_SCALE)
    const hips = figure.getObjectByName('Bip01')!
    const standing = hips.position.y
    const outline = outlineOf({ outfit })
    const deepAt = (y: number) =>
      outline(y / figure.scale.y, 0).deep * figure.scale.x
    const rise = () => ((hips.position.y - standing) / 100) * figure.scale.y
    const short = () => (hips.position.y / 100) * (1 - figure.scale.y)
    return {
      ...blob,
      limbs: poser(figure),
      stumps: legs(figure),
      mixer,
      play,
      rise,
      short,
      deepAt,
    }
  }, [scene, animations, moves, person, outfit, hairstyle])
}

const PALENESS_STEP = 0.5

function useLook(look: Look, pallor: { current: number }) {
  const made = useBody(look)
  const { skin, eyes, hair, top, bottom, shoes, glasses, height, width } = look
  useLayoutEffect(() => {
    made.paint(look, pallor.current)
  }, [made, skin, eyes, hair, top, bottom, shoes, glasses])
  useLayoutEffect(() => {
    const { tall, wide } = scaleOf({ height, width })
    made.figure.scale.set(wide, tall, wide)
  }, [made, height, width])
  useEffect(
    () => () => {
      made.dispose()
      made.limbs.dispose()
    },
    [made],
  )
  return made
}

const all = new Box3()
const one = new Box3()
const home = new Matrix4()
const inHand = new Matrix4()
function sizeOf(thing: Object3D) {
  thing.updateWorldMatrix(true, true)
  home.copy(thing.matrixWorld).invert()
  all.makeEmpty()
  thing.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return
    const { geometry } = part
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    inHand.multiplyMatrices(home, part.matrixWorld)
    all.union(one.copy(geometry.boundingBox!).applyMatrix4(inHand))
  })
  if (all.isEmpty()) return null
  const { min, max } = all
  return { low: min.y, high: max.y, back: -min.z, front: max.z }
}

const FACES: Partial<Record<Doing['id'], Mood>> = {
  wave: 'glad',
  cheer: 'glad',
  clap: 'glad',
  laugh: 'glad',
  dance: 'glad',
  groove: 'glad',
  arms: 'glad',
  'fish-show': 'glad',
  'coaster-up': 'glad',
  treat: 'tender',
  squeeze: 'tender',
  'hug-over': 'shut',
  'hug-under': 'shut',
  stretch: 'shut',
  sulk: 'sad',
  sad: 'sad',
  argue: 'annoyed',
  crossed: 'annoyed',
  toe: 'sad',
  comfort: 'worried',
}
const HOPPING = { high: 0.09, every: 0.38 }
const BLINKING = { every: 3.4, takes: 0.13 }

const RUNNING_LEAN = 0.13
const LEANS_MORE = 0.02
const SWAYS = 0.075
const BOUNCES = 0.02
const STRETCHES = 0.03
const TIPPING_PER_PUSH = 1.05
const FURTHEST = 0.32
const REACHING_LEAN = 0.85
const LOWEST = 0.5
const REACHED_WITHOUT_LEANING_M = 0.3

const KNEELING_DOWN = 0.3
const KNEES_UP = 0.1
const KNEELING_BOW = { each: 0.9, close: 0.36, most: 0.3, always: 0.05 }
const MAX_SHOULDER_TWIST = 0.42
const KNEELING_SWING = 0.22
const ON_KNEE = { side: 0.15, up: 0.165, ahead: 0.25 }

const WORKING_HAND = {
  bowl: { side: -0.06, up: 0.15, ahead: 0.5, sways: 0.015, every: 1.6 },
  floor: { side: -0.12, up: 0.05, ahead: 0.52, sways: 0.13, every: 1.1 },
  hand: { side: -0.08, up: 0.24, ahead: 0.46, sways: 0.012, every: 2.4 },
}
const LEAN_BACK_WHEN_CARRYING = 0.06

const HEAD_TURNS = { yaw: 0.85, down: 0.5, up: 0.4 }
const EYES_TAKE = 0.35
const IGNORES_BEYOND_ANGLE = 2
const [HEAD_PACE, EYE_PACE] = [5, 16]
const HEAD_TILT = 0.09

const LOOKS_DRUNK_FROM = 0.2
const DRINKING = { below: 0.11, tilt: 0.95, ahead: 0.05 }

const LOOKS_ILL_FROM = 0.25
const ILL_POSTURE = {
  stoops: 0.2,
  cramps: 0.26,
  nods: 0.2,
  sways: 0.45,
  pants: 3,
}
const LYING_ON_SIDE = { turn: 1.46, thick: 0.22, along: 0.5, knees: 0.6 }
const STANDS: Fall = { knees: 0, tip: 0, hangs: 0 }

const BREATHING = { tall: 0.009, every: 3.6 }
const WEIGHT_SHIFTS = { far: 0.016, every: 5.3 }

const CUSHION_HEIGHT_M = 0.4
const SEATED_LEAN_BACK = 0.07

const isChair = (seat: Motion['seat']): seat is Chair & typeof seat =>
  seat?.pose === 'sit' && seat.leave !== undefined

const seen = new Vector3()
const rest = { at: new Vector3(), out: new Vector3(0, 1, 0), reach: 0 }
const pointing = new Vector3()
const LEAN_INTO_BEND = 0.012
const STEEPEST = 0.2

export function Person({
  look,
  motion,
  carrying,
  onStep,
  who,
}: {
  look: Look
  motion: () => Motion
  carrying: string | null
  onStep?: (from: Motion) => void
  who?: object
}) {
  const root = useRef<Group>(null)
  const pallor = useRef(0)
  const fell = useRef<{ since: number; up: number | null }>(null)
  const under = useRef<Group>(null)
  const {
    figure,
    limbs,
    stumps,
    mixer,
    play,
    rise,
    short,
    deepAt,
    wear,
    glance,
    loosen,
    settle,
    paint,
  } = useLook(look, pallor)
  const blink = useRef(Math.random() * BLINKING.every)
  const back = useRef<Group>(null)
  const [sits] = useState(sitter)
  const last = useRef<{ x: number; z: number; turn: number }>(null)
  const seatedAs = useRef<Doing>(null)
  const flat = useRef(0)
  const up = useRef(0)
  const raised = useRef(0)
  const planted = useRef(0)
  const before = useRef(0)
  const soft = useRef({ lean: 0, pace: 0 })
  const bank = useRef(0)
  const load = useRef<Group>(null)
  const holding = useRef(0)
  const hopping = useRef(0)
  const sipping = useRef(0)
  const held = useRef<ReturnType<typeof holdAt>>(null)
  const knelt = useRef(0)
  const work = useRef({
    at: new Vector3(),
    out: new Vector3(0, 1, 0),
    reach: 0,
    scratch: 0,
  })
  const resting = useRef(0)
  const gaze = useRef({ yaw: 0, pitch: 0, share: 0, left: 0, up: 0 })
  const alive = useRef(blink.current * 7)
  const shade = useMemo(() => makeShade(1.05), [])
  useEffect(() => shade.dispose, [shade])
  useEffect(() => () => void (who && hasGone(who)), [who])

  const waits = useRef(blink.current % HARDLY_MOVING_S)
  const rides = useRef(false)

  useFrame(({ camera }, delta) => {
    if (!root.current) return
    waits.current += delta
    const isFar =
      root.current.position.distanceTo(camera.position) > FAR_FROM_CAMERA_M
    if (isFar && !rides.current && !isDue(waits.current, HARDLY_MOVING_S))
      return
    const now = motion()
    rides.current = Boolean(now.lean)
    const { seat, floor = 0, ...moving } = now
    const seconds = Math.min(waits.current, 0.1)
    waits.current = 0
    const chair = isChair(seat) ? seat : null
    const falls = Boolean(now.doing && moveOf(now.doing.id).falls)
    if (falls && fell.current?.up !== null)
      fell.current = { since: last.current ? 0 : Infinity, up: null }
    if (fell.current) {
      if (falls) fell.current.since += seconds
      else fell.current.up = (fell.current.up ?? 0) + seconds
      if (isUp(fell.current.up ?? 0)) fell.current = null
    }
    const fall = !fell.current
      ? STANDS
      : fell.current.up === null
        ? fallAt(fell.current.since)
        : riseAt(fell.current.up)
    const ill = now.ill && now.ill.share > LOOKS_ILL_FROM ? now.ill : null
    const pales =
      Math.round((now.ill?.share ?? 0) / PALENESS_STEP) * PALENESS_STEP
    if (pales !== pallor.current) {
      pallor.current = pales
      paint(look, pales)
    }
    const way = sits.go(chair, now, last.current, seconds, calm())
    const { x, z, turn } = way ?? now
    if (way) moving.speed = way.speed
    const comes = chair !== null && !way?.seated
    if (comes) moving.doing = null
    if (chair && !comes) seatedAs.current = moving.doing
    else if (way?.seated) moving.doing = seatedAs.current
    const { shown } = sits
    if (who && (!seat || comes)) isAt(who, { x, z }, PERSON_ROOM_M)
    raised.current = MathUtils.damp(
      raised.current,
      comes ? 0 : (seat?.y ?? 0),
      9,
      seconds,
    )
    root.current.position.set(x, floor + raised.current + shown.hop, z)
    up.current = way
      ? shown.up
      : MathUtils.damp(up.current, seat?.pose === 'sit' ? 1 : 0, 9, seconds)
    const lying = seat?.pose === 'lie'
    if (lying && !last.current) flat.current = 1
    flat.current = MathUtils.damp(flat.current, lying ? 1 : 0, 7, seconds)
    if (flat.current < 0.001) flat.current = 0
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    const turned = (gap - Math.PI) * Math.min(1, seconds * 12)
    const { lean } = now
    if (lean) root.current.rotation.set(lean.pitch, turn, lean.roll, 'YXZ')
    else root.current.rotation.set(0, root.current.rotation.y + turned, 0)
    last.current = { x, z, turn: root.current.rotation.y }

    const gait = play(moving, seconds, way !== null)
    const foot = Math.floor(gait.steps * 2)
    if (foot !== planted.current && moving.speed > 0.5) onStep?.(now)
    planted.current = foot
    loosen()
    limbs.before()
    stumps.before()
    alive.current += seconds
    const kneels = Boolean(
      moving.doing && !lying && moveOf(moving.doing.id).kneels,
    )
    knelt.current = MathUtils.damp(knelt.current, kneels ? 1 : 0, 6, seconds)
    if (knelt.current < 0.001) knelt.current = 0
    if (fell.current) knelt.current = fall.knees
    const reaches = kneels && moveOf(moving.doing!.id).reaches
    const { current: works } = work
    works.reach = MathUtils.damp(works.reach, reaches ? 1 : 0, 6, seconds)
    if (works.reach < 0.01) works.reach = 0
    if (reaches) {
      const { side, up, ahead, sways, every } = WORKING_HAND[reaches]
      const swing = calm()
        ? 0
        : Math.sin((alive.current / every) * Math.PI * 2) * sways
      root.current.updateWorldMatrix(true, false)
      root.current.localToWorld(
        works.at.set(side + swing, up + Math.abs(swing) * 0.3, ahead),
      )
      works.scratch = reaches === 'floor' ? 1 : 0
    }
    const touch = works.reach > (now.touch?.reach ?? 0) ? works : now.touch
    mixer.update(seconds)
    const { speed } = moving
    if (!calm())
      wobble(soft.current, (speed - before.current) * TIPPING_PER_PUSH, seconds)
    before.current = speed
    bank.current = MathUtils.damp(
      bank.current,
      seconds
        ? MathUtils.clamp(
            (turned / seconds) * speed * LEAN_INTO_BEND,
            -STEEPEST,
            STEEPEST,
          )
        : 0,
      10,
      seconds,
    )
    const time = calm() ? 0 : alive.current
    const nods =
      ill?.kind === 'tired' && !moving.doing ? ill.share * nodAt(time) : 0
    if (back.current) {
      const { bounce, side } = bodyAt(gait.steps, gait.metres)
      const runs = gait.share * (1 - flat.current)
      const free = 1 - 0.8 * holding.current
      const leans =
        runs * free * (RUNNING_LEAN + LEANS_MORE * Math.max(0, speed - 4))
      const tips =
        free * MathUtils.clamp(soft.current.lean, -FURTHEST, FURTHEST)
      const down = knelt.current
      let over = 0
      let twist = 0
      let aside = 0
      if (touch && touch.reach > 0.01) {
        const away = Math.hypot(touch.at.x - x, touch.at.z - z)
        const stands = MathUtils.clamp(
          (away - REACHED_WITHOUT_LEANING_M) * REACHING_LEAN,
          0,
          LOWEST,
        )
        const bows = MathUtils.clamp(
          (away - KNEELING_BOW.close) * KNEELING_BOW.each,
          0,
          KNEELING_BOW.most,
        )
        over = touch.reach * MathUtils.lerp(stands, bows, down)
        const to = Math.atan2(touch.at.x - x, touch.at.z - z)
        const off = Math.atan2(Math.sin(to - turn), Math.cos(to - turn))
        twist =
          touch.reach * MathUtils.clamp(0.3 + off * 0.5, 0, MAX_SHOULDER_TWIST)
        aside = touch.reach * MathUtils.clamp(-off * 0.16, -0.1, 0.1)
      }
      over -= LEAN_BACK_WHEN_CARRYING * holding.current * (1 - up.current)
      over += shown.lean - SEATED_LEAN_BACK * shown.lift + (now.stoop ?? 0)
      over += down * KNEELING_BOW.always
      if (!fell.current) over += KNEELING_SWING * 4 * down * (1 - down)
      over += fall.hangs
      if (ill && !lying && !fell.current) {
        const cramps = ill.kind === 'belly' ? crampAt(time) : 0
        over +=
          ill.share * (ILL_POSTURE.stoops + ILL_POSTURE.cramps * cramps) +
          ILL_POSTURE.nods * nods
      }
      const still = (1 - Math.min(1, speed)) * (1 - flat.current)
      const breath =
        Math.sin((time / BREATHING.every) * Math.PI * 2) *
        (1 + ILL_POSTURE.pants * (now.ill?.share ?? 0))
      const shifts =
        WEIGHT_SHIFTS.far *
        still *
        (1 - up.current) *
        (1 - 0.6 * down) *
        Math.sin((time / WEIGHT_SHIFTS.every) * Math.PI * 2)
      const tall =
        (1 + runs * STRETCHES * bounce) *
        (1 + BREATHING.tall * breath) *
        (1 - shown.squash)
      const wide = 1 / Math.sqrt(tall)
      const sways = leanAt(
        alive.current,
        calm()
          ? 0
          : Math.max(now.drunk ?? 0, ILL_POSTURE.sways * (ill?.share ?? 0)) *
              (1 - flat.current) *
              (1 - fall.tip) *
              (1 - 0.6 * up.current),
      )
      back.current.scale.set(wide, tall, wide)
      back.current.rotation.set(
        (-Math.PI / 2) * flat.current + leans + tips + over + sways.pitch,
        twist,
        -bank.current -
          runs * SWAYS * side +
          shifts +
          aside +
          sways.roll +
          LYING_ON_SIDE.turn * fall.tip,
      )
      back.current.position.set(
        LYING_ON_SIDE.along * fall.tip,
        BACK_THICKNESS_M * flat.current +
          LYING_ON_SIDE.thick * fall.tip +
          runs * BOUNCES * bounce,
        LIES * flat.current -
          MathUtils.lerp(HIP_HEIGHT_M, KNEES_UP, down) * Math.sin(leans + over),
      )
      back.current.position.y -=
        KNEELING_DOWN * down * (1 - fall.tip) + shown.crouch
      under.current?.position.set(0, KNEELING_DOWN * down, 0)
    }
    figure.position.y =
      up.current *
      (way ? CUSHION_HEIGHT_M - LOWEST_WHEN_SITTING * figure.scale.y : short())
    const { doing } = moving
    hopping.current = doing?.id === 'toe' ? hopping.current + seconds : 0
    figure.position.y +=
      HOPPING.high *
      Math.abs(Math.sin((hopping.current / HOPPING.every) * Math.PI))
    const own = doing && !lying ? moveOf(doing.id).pose : null
    const aches =
      fall.tip > 0.3
        ? 'fallen'
        : fell.current || (ill?.kind === 'belly' && !doing)
          ? 'ache'
          : ill && !doing
            ? 'droop'
            : null
    const pose = own ?? (carrying || lying ? null : aches)
    stumps.after(root.current, gait)
    const tips = fall.tip > 0
    stumps.kneel(
      tips ? under.current! : root.current,
      knelt.current * (1 - (1 - LYING_ON_SIDE.knees) * fall.tip),
    )
    if (now.feet) stumps.stand(root.current, now.feet)
    if (way) stumps.keep()
    limbs.after(
      tips ? back.current! : root.current,
      pose,
      doing?.id === 'phone',
      up.current,
      seconds,
      way !== null,
    )
    if (way)
      stumps.sit(root.current, sits.edge(), {
        ...shown,
        floor,
        time: calm() ? 0 : alive.current,
      })
    blink.current = (blink.current + seconds) % BLINKING.every
    const mood =
      now.mood ??
      (doing && FACES[doing.id]) ??
      (ill || fell.current
        ? 'ill'
        : (now.drunk ?? 0) > LOOKS_DRUNK_FROM
          ? 'drunk'
          : 'plain')
    const opens = mood !== 'glad' && mood !== 'shut'
    const shut =
      (lying && !now.awake) ||
      fall.tip > 0.5 ||
      nods > 0.3 ||
      (opens && blink.current < BLINKING.takes)
    wear(shut ? 'shut' : mood)
    watch(now.sees && !lying ? now.sees : null, mood, seconds)
    const lifted = rise() + figure.position.y
    const beside = carrying && featureItem(carrying)?.beside
    const isOut = Boolean(doing && moveOf(doing.id).holds)
    if (load.current) load.current.visible = !isOut
    if (load.current && carrying && !isOut) {
      const size = beside ? null : sizeOf(load.current)
      if (beside) {
        held.current = { load: { y: 0, z: 0 }, hand: beside }
        load.current.position.set(0, -raised.current, 0)
      } else if (size) {
        const tall = figure.scale.y / PERSON_SCALE
        const width = heldWidth(carrying)
        held.current = holdAt(size, width, deepAt, tall, up.current)
        const { load: rests, hand } = held.current
        const drinks = doing?.id === 'drink' || doing?.id === 'sit-drink'
        sipping.current = MathUtils.damp(
          sipping.current,
          drinks ? 1 : 0,
          5,
          seconds,
        )
        const mouth = (EYE_HEIGHT - DRINKING.below) * figure.scale.y
        const tilt = DRINKING.tilt * sipping.current
        const lift =
          sipping.current *
          (mouth - size.high * Math.cos(DRINKING.tilt) - rests.y)
        const out =
          sipping.current *
          (deepAt(mouth) +
            size.high * Math.sin(DRINKING.tilt) +
            DRINKING.ahead -
            rests.z)
        rests.y += lift
        rests.z += out
        hand.y += lift
        hand.z += out
        load.current.rotation.x = -tilt
        load.current.position.set(0, rests.y + lifted, rests.z)
      }
    }

    holding.current = MathUtils.damp(
      holding.current,
      carrying && !isOut ? 1 : 0,
      12,
      seconds,
    )
    const hands = held.current?.hand
    if (hands && back.current)
      limbs.hold(
        back.current,
        { ...hands, y: hands.y + (beside ? 0 : lifted) },
        holding.current,
        Boolean(beside),
      )
    const reach = touch?.reach ?? 0
    if (knelt.current > 0.01 && !fell.current) {
      const { side, up, ahead } = ON_KNEE
      for (const which of ['L', 'R'] as const) {
        const sideways = which === 'L' ? side : -side
        root.current.localToWorld(rest.at.set(sideways, up, ahead))
        pointing
          .set(-sideways * 1.2, -0.25, 1)
          .applyQuaternion(root.current.quaternion)
        rest.reach = knelt.current * (which === 'R' ? 1 - reach : 1)
        limbs.touch(root.current, { ...rest, fingers: pointing }, which)
      }
    }
    resting.current = MathUtils.damp(
      resting.current,
      now.rest ? 1 : 0,
      6,
      seconds,
    )
    if (now.rest) {
      rest.reach = resting.current
      rest.at.copy(now.rest)
      limbs.touch(root.current, rest, 'L')
    }
    if (touch) limbs.touch(root.current, touch)
    if (now.grips) {
      limbs.touch(root.current, now.grips.L, 'L', true)
      limbs.touch(root.current, now.grips.R, 'R', true)
    }
    settle(
      Math.max(holding.current, reach, knelt.current, now.grips ? 1 : 0),
      knelt.current,
      way && shown.up,
    )
    shade.lie(
      raised.current,
      Math.max(rise() * (1 - knelt.current), up.current, flat.current),
    )
  })

  function watch(at: Vector3 | null, mood: Mood, seconds: number) {
    const { current: is } = gaze
    let [yaw, pitch] = [0, 0]
    let sees = false
    if (at) {
      limbs.eyes(seen).sub(at).negate()
      yaw = Math.atan2(seen.x, seen.z) - root.current!.rotation.y
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      pitch = Math.atan2(-seen.y, Math.hypot(seen.x, seen.z))
      sees = Math.abs(yaw) < IGNORES_BEYOND_ANGLE
    }
    if (!sees) yaw = pitch = 0
    const share = 1 - EYES_TAKE
    const head = {
      yaw: MathUtils.clamp(yaw * share, -HEAD_TURNS.yaw, HEAD_TURNS.yaw),
      pitch: MathUtils.clamp(pitch * share, -HEAD_TURNS.up, HEAD_TURNS.down),
    }
    is.yaw = MathUtils.damp(is.yaw, head.yaw, HEAD_PACE, seconds)
    is.pitch = MathUtils.damp(is.pitch, head.pitch, HEAD_PACE, seconds)
    is.share = MathUtils.damp(is.share, sees ? 1 : 0, HEAD_PACE, seconds)
    const eye = (left: number) =>
      sees ? MathUtils.clamp(left * 1.6, -1, 1) : 0
    is.left = MathUtils.damp(is.left, eye(yaw - is.yaw), EYE_PACE, seconds)
    is.up = MathUtils.damp(is.up, eye(is.pitch - pitch), EYE_PACE, seconds)
    glance(is.left, is.up)
    const likes = mood === 'tender' || mood === 'glad'
    const tilt = likes ? HEAD_TILT * Math.sin(alive.current * 0.9) : 0
    limbs.look(root.current!, { yaw: is.yaw, pitch: is.pitch, tilt }, is.share)
  }

  return (
    <group ref={root} userData={WALKS}>
      <primitive object={shade.mesh} />
      <group ref={back}>
        <primitive object={figure} />
        <group ref={under} />
        {carrying && (
          <group ref={load} position={[0, 0.6, 0.4]}>
            <Held itemId={carrying} />
          </group>
        )}
      </group>
    </group>
  )
}
