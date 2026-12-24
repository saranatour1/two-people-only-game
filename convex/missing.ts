import { ConvexError, v } from 'convex/values'
import { requireHome } from './lib/access'
import { RANTS } from './lib/cookies'
import { mutation } from './lib/functions'
import {
  NOT_SEEN,
  PET_WITNESSES,
  afterAsking,
  areaAfter,
  witnessLine,
} from './lib/missing'
import { FOLK, isFurious, moodOf } from './lib/people'
import { lostOf } from './lib/walkies'
import { inWordsOfFlat, knownTo, pick, reply } from './people'
import { patchWalkies } from './walkies'

/** Asks somebody in town whether they have seen the pet. */
export const ask = mutation({
  args: { personId: v.string() },
  returns: reply,
  handler: async (ctx, { personId }) => {
    const { user, household } = await requireHome(ctx)
    const lost = lostOf(household.petAt, household.walkies)
    if (!lost?.trail)
      throw new ConvexError(`${household.petName} is not missing.`)
    if (!Object.hasOwn(NOT_SEEN, personId))
      throw new ConvexError('Nobody here knows who that is.')
    const known = knownTo(household, user._id, personId)
    if (isFurious(known, Date.now()))
      return inWordsOfFlat(household, pick(RANTS), 'furious')
    // Whoever is fed up with you has seen nothing. Your partner can ask.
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
          // Once it has run from you, you know better than anybody.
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
