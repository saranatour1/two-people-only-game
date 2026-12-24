import { findItem, itemName } from '../../../../convex/lib/catalog.ts'
import type { Grudge } from '../../../../convex/lib/anger.ts'
import type { Play } from './play.ts'

const FRONT = 0
const RIGHT = Math.PI / 2
const LEFT = -Math.PI / 2
/** Turned a bit to the audience, like every bad actor. */
const TURNED_TO_AUDIENCE = 0.9
const HALF_LEFT = -0.9

export type Cast = { you: string; them: string; pet: string; species: string }

/** When the door falls shut and the pillow flies, for the props. */
export const DOOR_SLAMS_AT_S = 6.3
export const RAISE_AT = 2.4
export const THROW_AT = 3.4
/** When the bowl is filled, and the box is open. */
export const FOOD_SERVED_AT_S = 4.5
export const UNPACK_AT = 4.4

/** What they did, told by somebody who is not over it. */
export function playAbout(
  { kind, itemId }: Pick<Grudge, 'kind' | 'itemId'>,
  { you, them, pet, species }: Cast,
): Play {
  const item = itemId ? findItem(itemId) : undefined
  const what = item ? itemName(item, species) : 'something'
  const price = `€${item?.price ?? 0}`
  switch (kind) {
    case 'food':
      return {
        seconds: 15,
        set: ['bowl'],
        starts: {
          them: { x: -3.2, z: 0.2, turn: RIGHT, holds: itemId },
          you: { x: -1.1, z: -0.7, turn: FRONT },
          pet: { x: 1.75, z: 0.35, turn: LEFT + 0.5 },
        },
        cues: [
          { at: 0.5, who: 'them', to: [0.45, 0.3], turn: TURNED_TO_AUDIENCE },
          { at: 1.6, who: 'you', turn: TURNED_TO_AUDIENCE },
          { at: 4, who: 'them', move: 'bend' },
          { at: FOOD_SERVED_AT_S, who: 'them', holds: null },
          { at: 5.2, who: 'them', move: 'cheer', turn: 0.5 },
          { at: 8, who: 'pet', to: [3.6, 0.1] },
          { at: 8.6, who: 'them', move: 'shrug', turn: 0.3 },
          { at: 9.5, who: 'you', move: 'argue', turn: TURNED_TO_AUDIENCE },
          { at: 11.5, who: 'them', move: 'dance', turn: FRONT },
        ],
        lines: [
          { at: 0.5, text: `${them}: “${what}! ${pet} will love it.”` },
          { at: 5, text: `${pet} looked at it.` },
          { at: 7.6, text: `${pet}: “No.”` },
          { at: 9.5, text: `${you}: “That was ${price}!”` },
          { at: 11.7, text: `${them} was already thinking about tomorrow.` },
        ],
      }
    case 'toy':
      return {
        seconds: 15,
        set: ['box'],
        starts: {
          them: { x: -3.2, z: 0.4, turn: RIGHT, holds: itemId },
          you: { x: -1.3, z: -0.7, turn: FRONT },
          pet: { x: 3.4, z: 0.2, turn: LEFT },
        },
        cues: [
          { at: 0.5, who: 'them', to: [0.1, 0.5], turn: TURNED_TO_AUDIENCE },
          { at: 3.8, who: 'them', move: 'bend' },
          { at: UNPACK_AT, who: 'them', holds: null },
          { at: 5, who: 'them', move: 'cheer' },
          { at: 5.4, who: 'pet', to: [1.2, 0.2], turn: 0.4 },
          { at: 8.6, who: 'them', move: 'sad', turn: 0.3 },
          { at: 9.6, who: 'you', move: 'laugh', turn: 0.4 },
        ],
        lines: [
          { at: 0.5, text: `${them}: “It has a five year guarantee.”` },
          { at: 4, text: `${them} unpacked the ${what}.` },
          { at: 5.6, text: `${pet} came at once. For the box.` },
          { at: 9.6, text: `${price}. The box was free.` },
        ],
      }
    case 'spent':
      return {
        seconds: 14,
        set: [],
        starts: {
          them: { x: 0.9, z: 0.3, turn: HALF_LEFT },
          you: { x: -3.2, z: 0, turn: RIGHT },
        },
        cues: [
          { at: 0.3, who: 'them', move: 'text' },
          { at: 2.5, who: 'you', to: [-0.7, 0.1], turn: TURNED_TO_AUDIENCE },
          { at: 5.4, who: 'you', move: 'arms', turn: 0.4 },
          { at: 7, who: 'them', move: 'shrug', turn: HALF_LEFT },
          { at: 8.4, who: 'you', move: 'sad', turn: 0.3 },
          { at: 9.6, who: 'them', move: 'groove', turn: FRONT },
        ],
        lines: [
          { at: 0.3, text: `${them}: “One click. How much can it be?”` },
          { at: 4.4, text: `${you}: “How much was it?”` },
          { at: 6.8, text: `${them}: “${price}. But it is the ${what}!”` },
          { at: 9.6, text: `Nobody ever saw that ${price} again.` },
        ],
      }
    case 'woke':
      return {
        seconds: 14,
        set: ['bed'],
        starts: {
          them: { x: -3.2, z: 0.5, turn: RIGHT },
          you: { x: 1.2, z: -0.2, turn: LEFT },
        },
        cues: [
          { at: 0, who: 'you', move: 'lie' },
          { at: 2, who: 'them', to: [-0.9, 0.5], turn: TURNED_TO_AUDIENCE },
          { at: 4, who: 'them', move: 'clap' },
          { at: 6.4, who: 'them', move: 'dance', turn: 0.4 },
          { at: 8.2, who: 'you', to: [0.1, 0.8], turn: HALF_LEFT, move: null },
          { at: 9.4, who: 'you', move: 'argue' },
          { at: 10.2, who: 'them', move: 'shrug', turn: TURNED_TO_AUDIENCE },
        ],
        lines: [
          { at: 0.3, text: `Night. ${you} slept like a baby.` },
          { at: 3.6, text: `${them}: “Are you asleep?”` },
          { at: 6.4, text: `${them}: “You are, right? Are you?”` },
          { at: 9.4, text: `${you}: “Not any more.”` },
        ],
      }
    case 'slam':
      return {
        seconds: 13.5,
        set: ['door'],
        starts: {
          them: { x: -1.4, z: 0.4, turn: 0.5 },
          you: { x: -0.2, z: 0.7, turn: HALF_LEFT },
        },
        cues: [
          { at: 0.3, who: 'them', move: 'argue' },
          { at: 3, who: 'them', to: [2.05, -0.1], move: null },
          { at: 3.4, who: 'you', turn: TURNED_TO_AUDIENCE },
          { at: 5, who: 'them', to: [2.05, -1.9] },
          { at: DOOR_SLAMS_AT_S, who: 'you', move: 'hop' },
          { at: 8, who: 'you', move: 'crossed', turn: 0.2 },
        ],
        lines: [
          { at: 0.3, text: `${them}: “I am NOT shouting!”` },
          { at: 3, text: `${them} left, calmly and maturely.` },
          { at: DOOR_SLAMS_AT_S, text: 'BANG.' },
          { at: 8.6, text: 'Three floors down, a picture fell off the wall.' },
        ],
      }
    case 'pillow':
      return {
        seconds: 12,
        set: ['pillow'],
        starts: {
          them: { x: -1.5, z: 0.1, turn: TURNED_TO_AUDIENCE },
          you: { x: 1.5, z: 0.1, turn: HALF_LEFT },
        },
        cues: [
          { at: 0.4, who: 'you', move: 'wave' },
          { at: RAISE_AT, who: 'them', move: 'windup', turn: RIGHT },
          { at: THROW_AT, who: 'them', move: 'throw' },
          { at: 4, who: 'you', move: 'hop' },
          { at: 4.6, who: 'them', move: 'sad', turn: 0.4 },
          { at: 6.4, who: 'you', move: 'laugh', turn: 0.3 },
        ],
        lines: [
          { at: 0.4, text: `${you} only said hello.` },
          { at: RAISE_AT, text: `${them}: “Take THIS!”` },
          { at: 4.6, text: 'It missed. From three metres.' },
          { at: 7, text: 'The pillow has forgiven nobody.' },
        ],
      }
    case 'lost':
      return {
        seconds: 14.5,
        set: [],
        starts: {
          them: { x: -1.2, z: 0.2, turn: TURNED_TO_AUDIENCE },
          you: { x: 3.2, z: -0.4, turn: LEFT },
          pet: { x: -0.3, z: 0.6, turn: 0.6 },
        },
        cues: [
          { at: 0.4, who: 'them', move: 'text' },
          { at: 2.8, who: 'pet', to: [3.8, 0.7] },
          { at: 6, who: 'you', to: [0.9, 0], turn: HALF_LEFT },
          { at: 8, who: 'them', move: 'point', turn: 0.4 },
          { at: 9.6, who: 'you', move: 'argue' },
          { at: 11.4, who: 'them', move: 'shrug', turn: TURNED_TO_AUDIENCE },
        ],
        lines: [
          {
            at: 0.4,
            text: `${them} was walking ${pet}. And reading something.`,
          },
          { at: 2.8, text: `${pet} had other plans.` },
          { at: 7.6, text: `${them}: “${pet} is right he…”` },
          { at: 9.6, text: `${you}: “You had ONE end of it!”` },
          { at: 11.4, text: `${them}: “I still have it. Look.”` },
        ],
      }
    case 'kicked':
      return {
        seconds: 14,
        set: [],
        starts: {
          them: { x: 1.3, z: 0, turn: HALF_LEFT },
          you: { x: -1.3, z: 0, turn: TURNED_TO_AUDIENCE },
        },
        cues: [
          { at: 0.4, who: 'you', move: 'groove', turn: 0.4 },
          { at: 3, who: 'them', move: 'bend' },
          { at: 4.8, who: 'them', move: 'cheer', turn: HALF_LEFT },
          { at: 5.4, who: 'you', move: 'sad' },
          { at: 8, who: 'them', move: 'shrug' },
          { at: 9.8, who: 'you', move: 'crossed', turn: -0.4 },
        ],
        lines: [
          { at: 0.4, text: `${you}: “Two more steps and I am home.”` },
          { at: 3, text: `${them} counted. Then counted again, with joy.` },
          { at: 4.8, text: `${them}: “One, two, three, OUT!”` },
          { at: 8, text: `${them}: “It is only a game.”` },
          { at: 9.8, text: 'It has never been only a game.' },
        ],
      }
    case 'nothing':
      return {
        seconds: 15,
        set: [],
        starts: {
          them: { x: 0.6, z: 0.3, turn: FRONT },
          you: { x: -1.2, z: 0.1, turn: TURNED_TO_AUDIENCE },
        },
        cues: [
          { at: 3, who: 'you', move: 'point' },
          { at: 6.4, who: 'you', move: 'argue' },
          { at: 9.6, who: 'them', move: 'shrug', turn: HALF_LEFT },
          { at: 11, who: 'you', move: 'crossed', turn: -0.6 },
        ],
        lines: [
          { at: 0.4, text: `This is ${them}, doing nothing.` },
          { at: 3, text: 'Look. Just standing there. Breathing.' },
          { at: 6.4, text: `${you}: “You know EXACTLY what you did.”` },
          { at: 9.6, text: `${them}: “What did I do?”` },
          { at: 11.4, text: `${you}: “Exactly.”` },
        ],
      }
  }
}
