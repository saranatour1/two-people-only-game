import { STRANGERS } from '../../../../convex/lib/walkies'
import type { Happening } from '../../../../convex/lib/walkies'

const begins = (now: Happening, pet: string, isCat: boolean) => {
  const who = now.who ? STRANGERS[now.who].name : 'Somebody'
  return {
    smell: isCat
      ? `${pet} has seen a pigeon.`
      : `${pet} smells something. Hold on, or go along.`,
    sit: `${pet} has sat down. ${pet} lives here now.`,
    pile: `${pet} needs a moment.`,
    meet: `${who} wants to know who that is.`,
  }[now.kind]
}

const ENDS: Record<
  NonNullable<Happening['ends']>,
  (pet: string, who: string, isCat: boolean) => string
> = {
  along: (pet, _, isCat) =>
    isCat
      ? 'It was a paper bag. Nobody says a word.'
      : `It was a wall. ${pet} is delighted.`,
  dug: (pet) => `${pet} dug up money.`,
  sausage: (pet) => `Half a sausage. ${pet} did not ask whose.`,
  shoe: (pet) => `One shoe, size 43. ${pet} is keeping it.`,
  rolled: (pet) => `${pet} has rolled in it. You will smell it, too.`,
  watched: (pet) => `${pet} stared. The pigeon won.`,
  held: (pet, _, isCat) =>
    isCat
      ? `${pet} was not going to do anything.`
      : `${pet} will remember that smell.`,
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
export function tell(now: Happening, pet: string, species?: string) {
  const who = now.who ? STRANGERS[now.who].name : 'the other one'
  const isCat = species === 'cat'
  return now.ends ? ENDS[now.ends](pet, who, isCat) : begins(now, pet, isCat)
}
