import { ConvexError, v } from 'convex/values'
import { requireHome } from '../lib/access'
import { RANTS } from '../lib/cookies'
import { mutation } from '../lib/functions'
import {
  NOT_SEEN,
  PET_WITNESSES,
  afterAsking,
  areaAfter,
  witnessLine,
} from '../lib/missing'
import { FOLK, isFurious, moodOf } from '../lib/people'
import { lostOf } from '../lib/walkies'
import { inWordsOfFlat, knownTo } from './people'
import { patchWalkies } from './walkies'
import { pick } from '../lib/random'

const ask = mutation({
  args: { personId: v.string() },
  handler: async (ctx, { personId }) => {
    const { user, household } = await requireHome(
      ctx,
      'walkies',
      'people',
      'petAt',
    )
    const lost = lostOf(household.petAt, household.walkies)
    if (!lost?.trail)
      throw new ConvexError(`${household.petName} is not missing.`)
    if (!Object.hasOwn(NOT_SEEN, personId))
      throw new ConvexError('Nobody here knows who that is.')
    const known = knownTo(household, user._id, personId)
    if (isFurious(known, Date.now()))
      return inWordsOfFlat(household, pick(RANTS), 'furious')
    if (moodOf(known) === 'fedUp')
      return inWordsOfFlat(household, FOLK[personId].cold, 'cross')

    const willing = Object.keys(PET_WITNESSES).filter(
      (id) => moodOf(knownTo(household, user._id, id)) !== 'fedUp',
    )
    const { trail: before, hideout, bolts } = lost
    const trail = afterAsking(before, personId, willing)
    const isNews = trail.told.length > before.told.length
    if (isNews || trail.next !== before.next)
      await patchWalkies(ctx, household._id, () => ({
        lost: {
          ...lost,
          trail,
          ...(isNews &&
            bolts === 0 && {
              near: areaAfter(trail.told.length, hideout, Math.random),
            }),
        },
      }))
    return inWordsOfFlat(
      household,
      witnessLine(personId, trail, hideout),
      isNews ? 'glad' : 'fine',
    )
  },
})

export const missingApi = { ask }
