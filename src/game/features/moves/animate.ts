import { LoopOnce, MathUtils } from 'three'
import type { AnimationAction, AnimationClip, AnimationMixer } from 'three'
import { moveOf } from './moves'
import type { Doing, MoveId } from './moves'

/** How fast each was recorded, in metres a second. */
const RECORDED_SPEEDS = { Stride: 1.53, Run: 3.16, Sprint: 5.38, Sneak: 1.35 }
type Gait = keyof typeof RECORDED_SPEEDS
/** Blobs bounce along with shorter, quicker steps: see gait.ts. In metres a round. */
const STEP_ROUND_M: Partial<Record<Gait, number>> = { Run: 1.6, Sprint: 2.4 }
const GAITS = ['Stride', 'Run', 'Sprint', 'Sneak'] as const
/** Below this you still walk, however fast your legs go. */
const FASTEST_WALK = 2.6
const FADE = 11
const QUICK_FADE = 26
/** Seconds before the end at which a gesture hands back to standing. */
const LEAD_OUT_S = 0.25

const between = (value: number, low: number, high: number) =>
  MathUtils.clamp((value - low) / (high - low), 0, 1)

/**
 * Plays the right mix of animations for how someone moves. Call `update` on
 * every frame, before `mixer.update`. It says how far through a round the feet
 * are, how long that round is, and how much of it is running.
 */
export function animate(
  mixer: AnimationMixer,
  idle: AnimationClip,
  clips: ReadonlyArray<AnimationClip>,
  /** How big they are next to whoever recorded the moves. */
  size: number,
) {
  const actions = new Map<string, AnimationAction>()
  const weights = new Map<string, number>()
  const add = (name: string, clip: AnimationClip) => {
    const action = mixer.clipAction(clip).play()
    action.setEffectiveWeight(0)
    actions.set(name, action)
    weights.set(name, 0)
    return action
  }
  // Moves join in the first time somebody makes them.
  const actionFor = (name: string) => {
    const known = actions.get(name)
    if (known) return known
    const clip = clips.find((one) => one.name === name)
    return clip ? add(name, clip) : null
  }
  add('Idle', idle)
  weights.set('Idle', 1)
  actionFor('Crouch')
  // Their steps are kept together by hand, so that a walk can turn into a run.
  for (const gait of GAITS) actionFor(gait)!.timeScale = 0

  let steps = 0
  let playing: { id: MoveId; count: number } | null = null
  let isFirst = true

  function start(doing: Doing | null) {
    // Whoever comes in later does not see a wave that is long over.
    const late = isFirst && doing && !moveOf(doing.id).loops
    isFirst = false
    if (!doing || late) {
      playing = null
      return
    }
    playing = { ...doing }
    const { clip, loops } = moveOf(doing.id)
    const action = actionFor(clip)
    if (!action) return
    action.reset()
    if (!loops) {
      action.setLoop(LoopOnce, 1)
      action.clampWhenFinished = true
    }
  }

  let seen: Doing | null | undefined
  return function update(
    {
      speed,
      crouching,
      doing,
    }: { speed: number; crouching: boolean; doing: Doing | null },
    seconds: number,
    /**
     * On a chair the body stays as straight as it stands, and only the legs
     * bend. The recording bends the back of somebody far thinner.
     */
    onChair = false,
  ) {
    if (
      seen === undefined ||
      doing?.id !== seen?.id ||
      doing?.count !== seen?.count
    ) {
      seen = doing && { ...doing }
      start(seen)
    }

    const goal = new Map<string, number>()
    const does = playing && moveOf(playing.id)
    const move = onChair && does?.clip === 'Sit' ? null : does
    const action = move && actions.get(move.clip)
    const over =
      !action ||
      (!move?.loops &&
        action.time >=
          action.getClip().duration - (move?.quick ? 0.08 : LEAD_OUT_S))
    if (move && !over && !move.walks) goal.set(move.clip, 1)
    else {
      const going = between(speed, 0, RECORDED_SPEEDS.Stride * 0.6)
      if (crouching) {
        goal.set('Crouch', 1 - going)
        goal.set('Sneak', going)
      } else {
        const running = between(speed, FASTEST_WALK, RECORDED_SPEEDS.Run)
        const sprinting = between(
          speed,
          RECORDED_SPEEDS.Run,
          RECORDED_SPEEDS.Sprint,
        )
        goal.set('Idle', 1 - going)
        goal.set('Stride', going * (1 - running))
        goal.set('Run', going * running * (1 - sprinting))
        goal.set('Sprint', going * running * sprinting)
      }
    }

    // The same share for all of them, so together they always make one body.
    const fade = 1 - Math.exp(-(move?.quick ? QUICK_FADE : FADE) * seconds)
    for (const [name, weight] of weights) {
      const next = weight + ((goal.get(name) ?? 0) - weight) * fade
      weights.set(name, next < 0.001 ? 0 : next)
      actions.get(name)!.setEffectiveWeight(weights.get(name)!)
    }

    // One step of a mix is as long as the mix of its steps.
    let share = 0
    let metres = 0
    for (const gait of GAITS) {
      const weight = weights.get(gait)!
      share += weight
      metres += weight * strideOf(gait)
    }
    if (share > 0) steps = (steps + (speed * seconds * share) / metres) % 1
    for (const gait of GAITS) {
      const step = actions.get(gait)!
      step.time = steps * step.getClip().duration
    }
    const all = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
    return {
      steps,
      metres: share > 0 ? metres / share : 1,
      share: (weights.get('Run')! + weights.get('Sprint')!) / all,
    }
  }

  function strideOf(gait: Gait) {
    const round = STEP_ROUND_M[gait]
    if (round) return round
    return RECORDED_SPEEDS[gait] * size * actions.get(gait)!.getClip().duration
  }
}
