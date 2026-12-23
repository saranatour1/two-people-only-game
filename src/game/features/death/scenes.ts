import type { Cause } from '../../../../convex/lib/death.ts'
import { COIN_MONEY } from '../../../../convex/lib/death.ts'
import type { Play } from '../anger/play.ts'

/**
 * How each death looks on stage. `them` is whoever caused it and `you` is the
 * partner, who never leaves them alone with it.
 */
export type Reenactment = Play & {
  place: 'kitchen' | 'railway' | 'room' | 'bath'
  /** When each of them falls over. The train takes whoever stands on the rails. */
  falls: { them: number; you: number }
  train?: number
  /** When the pet has had enough, and leaves the bathtub. */
  leaps?: number
}

/** Stands in for a partner in lines that are left out without one. */
const NOBODY = '\0'
const [RIGHT, LEFT] = [Math.PI / 2, -Math.PI / 2]
const [HALF_RIGHT, HALF_LEFT] = [0.8, -0.8]
/** Towards the bowl on the counter, from either side of it. */
const [BOWL_RIGHT, BOWL_LEFT] = [2.2, -2.1]

export function sceneOf(
  cause: Cause,
  { them, you }: { them: string; you: string | null },
): Reenactment {
  const scene = scenes[cause](them, you ?? NOBODY)
  if (you) return scene
  const { you: _nobody, ...starts } = scene.starts
  return {
    ...scene,
    starts,
    cues: scene.cues.filter(({ who }) => who !== 'you'),
    lines: scene.lines.filter(({ text }) => !text.includes(NOBODY)),
  }
}

const scenes: Record<Cause, (them: string, you: string) => Reenactment> = {
  salad: (them, you) => ({
    place: 'kitchen',
    seconds: 15,
    set: [],
    starts: {
      them: { x: -2.6, z: 0.5, turn: RIGHT },
      you: { x: 4.3, z: 0.5, turn: LEFT },
    },
    cues: [
      // A hand into the bowl, and then to the mouth.
      { at: 0.2, who: 'them', to: [-0.4, -0.5], turn: BOWL_RIGHT },
      { at: 2, who: 'them', move: 'point' },
      { at: 2.9, who: 'them', move: 'text', turn: HALF_RIGHT },
      { at: 4.2, who: 'them', move: 'cheer', turn: 0.3 },
      { at: 5, who: 'you', to: [1.25, -0.5], turn: HALF_LEFT },
      { at: 6.4, who: 'them', move: 'sad' },
      { at: 8.6, who: 'you', move: 'no' },
      { at: 9.8, who: 'you', move: 'point', turn: BOWL_LEFT },
      { at: 10.7, who: 'you', move: 'text', turn: HALF_LEFT },
    ],
    lines: [
      { at: 0.2, text: 'Grandma’s potato salad. It had been a while.' },
      { at: 4, text: `${them}: “Still good!”` },
      { at: 6.4, text: 'It was not still good.' },
      { at: 8.6, text: `${you}: “It cannot be that bad.”` },
      { at: 11.2, text: `${you} tried some too, to be sure.` },
    ],
    falls: { them: 7.4, you: 11.6 },
  }),
  train: (them, you) => ({
    place: 'railway',
    seconds: 14,
    set: [],
    starts: {
      them: { x: -2.4, z: 1.6, turn: RIGHT },
      you: { x: 1.25, z: 1.6, turn: LEFT },
    },
    cues: [
      { at: 0.3, who: 'them', to: [-0.6, 1.6], turn: Math.PI },
      { at: 1.8, who: 'you', move: 'no' },
      { at: 3.2, who: 'them', to: [-0.5, -0.4], turn: 0.2 },
      { at: 4.6, who: 'them', move: 'bend' },
      { at: 5.6, who: 'them', move: 'cheer', turn: 0.2 },
      { at: 5.8, who: 'you', move: 'argue' },
      { at: 8.6, who: 'you', move: 'sad', turn: HALF_LEFT },
    ],
    lines: [
      { at: 0.3, text: `The light was red. The coin was €${COIN_MONEY}.` },
      { at: 1.9, text: `${you}: “Leave it.”` },
      { at: 5.6, text: `${them}: “Got it!”` },
      { at: 8.4, text: 'So did the 14:32 to Buchholz.' },
      { at: 10.4, text: `${you} could not live with the timetable.` },
    ],
    falls: { them: 7, you: 10.4 },
    train: 7,
  }),
  sleepless: (them, you) => ({
    place: 'room',
    seconds: 14,
    set: [],
    starts: {
      them: { x: -0.9, z: 0.4, turn: 0.2 },
      you: { x: 4.3, z: 0.4, turn: LEFT },
    },
    cues: [
      { at: 0.6, who: 'them', move: 'stretch' },
      { at: 3.4, who: 'them', move: 'argue', turn: HALF_LEFT },
      { at: 4.6, who: 'you', to: [0.9, 0.4], turn: HALF_LEFT },
      { at: 6.6, who: 'them', move: 'sad', turn: 0.2 },
      { at: 9, who: 'you', move: 'stretch' },
    ],
    lines: [
      { at: 0.4, text: `${them}: “I am not even tired.”` },
      { at: 3.4, text: `${them} explained this to the lamp.` },
      { at: 7.4, text: 'The lamp won.' },
      { at: 9, text: `Yawning is catching. ${you} caught it.` },
    ],
    falls: { them: 7.4, you: 11 },
  }),
  scratch: (them, you) => ({
    place: 'bath',
    seconds: 14,
    set: [],
    starts: {
      them: { x: -1.55, z: 0.7, turn: HALF_RIGHT },
      you: { x: 3.4, z: 0.6, turn: LEFT },
    },
    cues: [
      { at: 0.4, who: 'them', to: [-0.7, 0.35], turn: 1.9 },
      { at: 1.9, who: 'them', move: 'bend', turn: 1.9 },
      { at: 4, who: 'them', move: 'argue', turn: HALF_RIGHT },
      { at: 6, who: 'you', to: [1.2, 0.6], turn: HALF_LEFT },
      { at: 7.6, who: 'you', move: 'no' },
      { at: 9, who: 'you', move: 'bend', turn: 0.8 },
    ],
    lines: [
      { at: 0.4, text: 'It was only a bath.' },
      { at: 2, text: `${them}: “See? It likes it.”` },
      { at: 4, text: 'It did not like it.' },
      { at: 7.4, text: `${you}: “Come here, you poor wet thing.”` },
      { at: 10, text: 'The poor wet thing was not finished.' },
    ],
    falls: { them: 5.2, you: 10.6 },
    leaps: 3.9,
  }),
  worn: (them, you) => ({
    place: 'room',
    seconds: 13,
    set: [],
    starts: {
      them: { x: -2.6, z: 0.4, turn: RIGHT },
      you: { x: 1.1, z: 0.4, turn: LEFT },
    },
    cues: [
      { at: 0.3, who: 'them', to: [-0.8, 0.4], turn: HALF_RIGHT },
      { at: 2.4, who: 'them', move: 'shrug' },
      { at: 4.6, who: 'them', move: 'sad' },
      { at: 7.4, who: 'you', move: 'shrug' },
    ],
    lines: [
      { at: 0.4, text: `${them} had not been feeling well.` },
      { at: 2.4, text: `${them}: “It is only a scratch.”` },
      { at: 6, text: 'It was several.' },
      { at: 7.6, text: `${you}: “Then I am not staying either.”` },
    ],
    falls: { them: 5.6, you: 9.4 },
  }),
}
