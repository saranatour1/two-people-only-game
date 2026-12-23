import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { AnimationMixer, Box3, MathUtils, Matrix4, Mesh } from 'three'
import type { Group, Object3D } from 'three'
import type { Look } from '../../../convex/lib/look'
import { featureItem } from '../features'
import { animate } from '../features/moves/animate'
import { moveOf } from '../features/moves/moves'
import type { Doing } from '../features/moves/moves'
import { bodyAt, wobble } from '../features/moves/gait'
import { legs } from '../features/moves/legs'
import { calm, poser } from '../features/moves/poses'
import type { Mood } from './blob/draw'
import { PERSON_ROOM, hasGone, isAt } from './bodies'
import { makeFigure } from './blob/figure'
import { holdAt } from './blob/hold'
import { EYES, TALLEST, outlineOf } from './blob/shape'
import { WALKS, makeShade } from './footing'
import { Held, heldWidth } from './items'
import { preload, useModel } from './real'
import type { Touch } from './touch'

type Motion = {
  x: number
  z: number
  turn: number
  /** The seat under them: how high it is, and whether they lie on it. */
  seat?: { y: number; pose: 'sit' | 'lie' } | null
  /** How high the floor is where they stand, on stairs. */
  floor?: number
  /** Metres a second. */
  speed: number
  crouching: boolean
  doing: Doing | null
  /** What their right hand is on, if it reaches out for something. */
  touch?: Touch
}

/** Blobs are this much smaller than the people their bones were made for. */
export const SMALL = 0.76
/** How high the hips are, and how thick a body is behind its middle, in metres. */
const HIPS = 0.95 * SMALL
const BACK = 0.2
/** What one step of height or width does. */
const TALLER = 0.035
const WIDER = 0.045

/** Where the eyes are, in metres above the floor. */
export const faceHeight = ({ height }: Pick<Look, 'height'>) =>
  EYES * SMALL * (1 + height * TALLER)
/** How much a blob is stretched, up and sideways. */
export const scaleOf = ({ height, width }: Pick<Look, 'height' | 'width'>) => ({
  tall: SMALL * (1 + height * TALLER),
  wide: SMALL * (1 + width * WIDER),
})

/** The top of their head, standing up. */
export const headHeight = ({ height }: Pick<Look, 'height'>) =>
  TALLEST * SMALL * (1 + height * TALLER)

const RIG = 'rig'
const MOVES = 'moves'

/** Fetches what every blob needs, before it is asked for. */
export const preloadPerson = () => preload([RIG, MOVES], [])

function useBody(person: Look['person'], outfit: Look['outfit']) {
  const { scene, animations } = useModel(RIG)
  const { animations: moves } = useModel(MOVES)
  return useMemo(() => {
    const blob = makeFigure(scene, { person, outfit })
    const { figure } = blob
    const mixer = new AnimationMixer(figure)
    const idle = animations.find((clip) => clip.name === 'Idle')!
    const play = animate(mixer, idle, moves, SMALL)
    const hips = figure.getObjectByName('Bip01')!
    const standing = hips.position.y
    const outline = outlineOf({ person, outfit })
    /** How far they reach forward at a height, in metres. */
    const deepAt = (y: number) =>
      outline(y / figure.scale.y, 0).deep * figure.scale.x
    /** How far the hips are above where they are when standing, in metres. */
    const rise = () => ((hips.position.y - standing) / 100) * figure.scale.y
    /** What they are short of the height that seats are made for, in metres. */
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
  }, [scene, animations, moves, person, outfit])
}

function useLook(look: Look) {
  const made = useBody(look.person, look.outfit)
  const { skin, eyes, hair, top, bottom, shoes, glasses, height, width } = look
  useLayoutEffect(() => {
    made.paint(look)
    // `look` is a new object on every update, with the same things in it.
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
/** How big something is, seen from where it is held. Null while it loads. */
function sizeOf(thing: Object3D) {
  thing.updateWorldMatrix(true, true)
  home.copy(thing.matrixWorld).invert()
  all.makeEmpty()
  thing.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return
    const { geometry } = part
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    one.copy(geometry.boundingBox).applyMatrix4(part.matrixWorld)
    all.union(one.applyMatrix4(home))
  })
  if (all.isEmpty()) return null
  const { min, max } = all
  return { low: min.y, high: max.y, back: -min.z, front: max.z }
}

/** What people look like while they do something. The rest leaves them calm. */
const FACES: Partial<Record<Doing['id'], Mood>> = {
  wave: 'glad',
  cheer: 'glad',
  clap: 'glad',
  laugh: 'glad',
  dance: 'glad',
  groove: 'glad',
  arms: 'glad',
  'hug-over': 'shut',
  'hug-under': 'shut',
  stretch: 'shut',
  sulk: 'sad',
  sad: 'sad',
  argue: 'sad',
  crossed: 'sad',
  toe: 'sad',
}
/** Hopping on one foot: how high, in metres, and seconds a hop. */
const HOPS = { high: 0.09, every: 0.38 }
/** Seconds between blinks, and how long one takes. */
const BLINK = { every: 3.4, takes: 0.13 }

/** What running does to a body. Angles are in radians. */
const LEANS = 0.13
const LEANS_MORE = 0.02
const SWAYS = 0.075
const BOUNCES = 0.02
const STRETCHES = 0.03
/** How far a push of one metre a second tips it, and the most it tips. */
const TIPS = 1.05
const FURTHEST = 0.32
/** How far it leans over to what a hand reaches for, for every metre, and at most. */
const REACHES = 0.85
const LOWEST = 0.5
/** It does not have to for what is this close. */
const CLOSE = 0.3
/** How far it leans into a bend. */
const BANKS = 0.012
const STEEPEST = 0.2

/** Somebody, as big as they are in the game. `motion` is read on every frame. */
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
  /** Calls back whenever one of their feet lands. */
  onStep?: (from: Motion) => void
  /** Something of their own, if others have to walk round them. See bodies.ts. */
  who?: object
}) {
  const root = useRef<Group>(null)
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
    loosen,
    settle,
  } = useLook(look)
  // So that people beside each other do not blink together.
  const blink = useRef(Math.random() * BLINK.every)
  const back = useRef<Group>(null)
  const flat = useRef(0)
  const up = useRef(0)
  const raised = useRef(0)
  /** The foot they put down last: 0 for the left one, 1 for the right one. */
  const planted = useRef(0)
  /** How fast they were, and what is left of it in a soft body. */
  const before = useRef(0)
  const soft = useRef({ lean: 0, pace: 0 })
  const bank = useRef(0)
  const load = useRef<Group>(null)
  const holding = useRef(0)
  const hopping = useRef(0)
  const held = useRef<ReturnType<typeof holdAt>>(null)
  const shade = useMemo(() => makeShade(1.05), [])
  useEffect(() => shade.dispose, [shade])
  useEffect(() => () => void (who && hasGone(who)), [who])

  useFrame((_, delta) => {
    if (!root.current) return
    const now = motion()
    const { x, z, turn, seat, floor = 0, ...moving } = now
    // Nobody walks into a seat, so there is no way round whoever is in it.
    if (who && !seat) isAt(who, now, PERSON_ROOM)
    const seconds = Math.min(delta, 0.1)
    raised.current = MathUtils.damp(raised.current, seat?.y ?? 0, 9, seconds)
    root.current.position.set(x, floor + raised.current, z)
    // Their legs are too short for the furniture, so they dangle.
    up.current = MathUtils.damp(
      up.current,
      seat?.pose === 'sit' ? 1 : 0,
      9,
      seconds,
    )
    // Lying down turns them on their back, with the hips where they stood.
    const lying = seat?.pose === 'lie'
    flat.current = MathUtils.damp(flat.current, lying ? 1 : 0, 7, seconds)
    if (flat.current < 0.001) flat.current = 0
    // The short way round, so nobody spins when they turn past north.
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    const turned = (gap - Math.PI) * Math.min(1, seconds * 12)
    root.current.rotation.y += turned

    const gait = play(moving, seconds)
    const foot = Math.floor(gait.steps * 2)
    if (foot !== planted.current && moving.speed > 0.5) onStep?.(now)
    planted.current = foot
    loosen()
    limbs.before()
    stumps.before()
    mixer.update(seconds)
    const { speed } = moving
    if (!calm()) wobble(soft.current, (speed - before.current) * TIPS, seconds)
    before.current = speed
    bank.current = MathUtils.damp(
      bank.current,
      seconds
        ? MathUtils.clamp(
            (turned / seconds) * speed * BANKS,
            -STEEPEST,
            STEEPEST,
          )
        : 0,
      10,
      seconds,
    )
    if (back.current) {
      const { bounce, side } = bodyAt(gait.steps, gait.metres)
      const runs = gait.share * (1 - flat.current)
      // Whatever they carry is right in front of their face.
      const free = 1 - 0.8 * holding.current
      const leans = runs * free * (LEANS + LEANS_MORE * Math.max(0, speed - 4))
      const tips =
        free * MathUtils.clamp(soft.current.lean, -FURTHEST, FURTHEST)
      const { touch } = now
      const over = touch
        ? touch.reach *
          MathUtils.clamp(
            (Math.hypot(touch.at.x - x, touch.at.z - z) - CLOSE) * REACHES,
            0,
            LOWEST,
          )
        : 0
      const tall = 1 + runs * STRETCHES * bounce
      const wide = 1 / Math.sqrt(tall)
      back.current.scale.set(wide, tall, wide)
      back.current.rotation.set(
        (-Math.PI / 2) * flat.current + leans + tips + over,
        0,
        -bank.current - runs * SWAYS * side,
      )
      // Leaning forward, the hips stay above the feet.
      back.current.position.set(
        0,
        BACK * flat.current + runs * BOUNCES * bounce,
        HIPS * flat.current - HIPS * Math.sin(leans + over),
      )
    }
    figure.position.y = up.current * short()
    const { doing } = moving
    hopping.current = doing?.id === 'toe' ? hopping.current + seconds : 0
    figure.position.y +=
      HOPS.high * Math.abs(Math.sin((hopping.current / HOPS.every) * Math.PI))
    const pose = doing && !lying ? moveOf(doing.id).pose : null
    stumps.after(root.current, gait)
    limbs.after(
      root.current,
      pose ?? null,
      doing?.id === 'phone',
      up.current,
      seconds,
    )
    blink.current = (blink.current + seconds) % BLINK.every
    const mood = (doing && FACES[doing.id]) ?? 'plain'
    const shut = lying || (mood === 'plain' && blink.current < BLINK.takes)
    wear(shut ? 'shut' : mood)
    // What they carry goes down and up with them.
    const lifted = rise() + figure.position.y
    const beside = carrying && featureItem(carrying)?.beside
    if (load.current && carrying) {
      const size = beside ? null : sizeOf(load.current)
      if (beside) {
        held.current = { load: { y: 0, z: 0 }, hand: beside }
        load.current.position.set(0, -raised.current, 0)
      } else if (size) {
        const tall = figure.scale.y / SMALL
        const width = heldWidth(carrying)
        held.current = holdAt(size, width, deepAt, tall, up.current)
        const { y: high, z: ahead } = held.current.load
        load.current.position.set(0, high + lifted, ahead)
      }
    }

    holding.current = MathUtils.damp(
      holding.current,
      carrying ? 1 : 0,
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
    if (now.touch) limbs.touch(root.current, now.touch)
    settle(Math.max(holding.current, now.touch?.reach ?? 0))
    shade.lie(raised.current, Math.max(rise(), up.current, flat.current))
  })

  return (
    <group ref={root} userData={WALKS}>
      <primitive object={shade.mesh} />
      <group ref={back}>
        <primitive object={figure} />
        {carrying && (
          <group ref={load} position={[0, 0.6, 0.4]}>
            <Held itemId={carrying} />
          </group>
        )}
      </group>
    </group>
  )
}
