import type { BottleId } from './sleep.ts'

const MINUTE = 60_000
export const NEXT_DRINK_EVERY_MS = 10 * MINUTE
export const DRINKS_MS = 90_000
export const HOLDS_MS = 6 * MINUTE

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

export const EMPTY_BOTTLE_OFFER = 'Are you collecting? I am done with this one.'

export function drinkOf(personId: string, now: number, taken?: number) {
  if (!Object.hasOwn(EMPTIES, personId)) return null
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
