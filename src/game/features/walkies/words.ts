import { STRANGERS } from '../../../../convex/lib/walkies'
import type { Happening } from '../../../../convex/lib/walkies'

const begins = (now: Happening, pet: string) => {
  const who = now.who ? STRANGERS[now.who].name : 'Somebody'
  return {
    smell: `${pet} smells something.`,
    sit: `${pet} has sat down. ${pet} lives here now.`,
    pile: `${pet} needs a moment.`,
    meet: `${who} wants to know who that is.`,
  }[now.kind]
}

const ENDS: Record<
  NonNullable<Happening['ends']>,
  (pet: string, who: string) => string
> = {
  along: (pet) => `It was a wall. ${pet} is delighted.`,
  dug: (pet) => `${pet} dug up money.`,
  held: (pet) => `${pet} will remember that smell.`,
  waited: (pet) => `${pet} gets up, as if nothing had happened.`,
  coaxed: (pet) => `${pet} agrees to come along.`,
  dragged: (pet) => `${pet} moves. People have seen it.`,
  carried: (pet) => `${pet} travels first class.`,
  bagged: () => 'Still warm.',
  left: () => 'You leave it there. Somebody saw that.',
  friends: (pet, who) => `${pet} and ${who} are friends now.`,
  played: (pet, who) => `${pet} and ${who} play.`,
  growled: (pet, who) => `${pet} and ${who} do not get along.`,
  bolted: (pet) => `${pet} is gone.`,
}

/** One line for what happens, or for how it ended. */
export const tell = (now: Happening, pet: string) =>
  now.ends
    ? ENDS[now.ends](pet, now.who ? STRANGERS[now.who].name : 'the other one')
    : begins(now, pet)
