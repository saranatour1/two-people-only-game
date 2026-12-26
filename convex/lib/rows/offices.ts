import { v } from 'convex/values'
import { officeValidator, paperValidator } from '../offices.ts'

export const offices = {
  ticket: {
    office: officeValidator,
    number: v.number(),
    calledAt: v.number(),
  },
  permitApplication: {
    papers: v.optional(v.array(paperValidator)),
    papersAsked: v.optional(v.number()),
    readyAt: v.optional(v.number()),
  },
  residencePermit: { userId: v.id('users') },
}
