import type { petAt as rows } from '../rows/petAt.ts'
import type { PetPlace } from '../things.ts'
import { definePart } from './part.ts'

export const petAt = definePart<PetPlace | undefined, typeof rows>({
  toRows: (place) => ({
    place: place && {
      name: place.at,
      userId: 'userId' in place ? place.userId : undefined,
    },
  }),
  fromRows: ({ place: [place] }) => {
    if (!place) return undefined
    const { name, userId } = place
    if (name === 'lap' || name === 'out') return userId && { at: name, userId }
    return { at: name }
  },
})
