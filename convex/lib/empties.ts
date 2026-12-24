import type { BottleId } from './sleep.ts'

/**
 * What the townspeople drink in the street, and give you once it is empty.
 * Shared by the server and the client. All of it follows from the clock, so
 * both players see the same bottle, and only a taken one has to be stored.
 */

const MINUTE = 60_000
/** From one drink to the next. */
export const NEXT_DRINK_EVERY_MS = 10 * MINUTE
/** How long they drink, and until when they hold on to the empty one. */
export const DRINKS_MS = 90_000
export const HOLDS_MS = 6 * MINUTE

/** Who drinks what, and what they say when you get it. Grandma returns her own. */
export const EMPTIES: Record<string, { bottle: BottleId; says: string }> = {
  baker: { bottle: 'water', says: 'Flour makes thirsty. Here, take it along.' },
  caretaker: {
    bottle: 'beer',
    says: 'Alcohol-free. I am on duty. It goes in the machine, not in my bins.',
  },
  barista: { bottle: 'water', says: 'Eight coffees, one water. Balance.' },
  founder: {
    bottle: 'can',
    says: 'You collect these by hand? There is a market there.',
  },
  collector: {
    bottle: 'can',
    says: 'Not a limited edition. I checked. You can have it.',
  },
  tinkerer: { bottle: 'beer', says: 'Empty. That one I cannot repair.' },
  dogwalker: {
    bottle: 'water',
    says: 'Bismarck had half of it. It is still worth the same.',
  },
  cyclist: { bottle: 'can', says: 'Take it. It is slowing me down.' },
  pharmacist: { bottle: 'water', says: 'Two litres a day. You should, too.' },
  student: { bottle: 'can', says: 'That was breakfast. The Pfand is yours.' },
  gardener: { bottle: 'beer', says: 'Gerlinde does not drink. More for me.' },
}

/** What they say when you walk past and they are done. */
export const EMPTY_BOTTLE_OFFER = 'Are you collecting? I am done with this one.'

/**
 * The drink somebody has in their hand at a moment, or null. `round` tells it
 * apart from their next one. `taken` is the last round this flat got.
 */
export function drinkOf(personId: string, now: number, taken?: number) {
  if (!Object.hasOwn(EMPTIES, personId)) return null
  // Not everybody at once.
  const ids = Object.keys(EMPTIES)
  const later = (ids.indexOf(personId) * 4 * NEXT_DRINK_EVERY_MS) / ids.length
  const round = Math.floor((now + later) / NEXT_DRINK_EVERY_MS)
  const into = now + later - round * NEXT_DRINK_EVERY_MS
  if (into >= HOLDS_MS || (taken !== undefined && taken >= round)) return null
  return {
    bottle: EMPTIES[personId].bottle,
    round,
    isEmpty: into >= DRINKS_MS,
  }
}
