import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { officeValidator, paperValidator } from '../offices.ts'
import type { OfficeId, Ticket, home } from '../offices.ts'
import { definePart } from './part.ts'

const ticketRow = (office: OfficeId, ticket: Ticket | undefined) =>
  ticket ? [{ office, number: ticket.number, calledAt: ticket.calledAt }] : []

export const offices = definePart<Infer<typeof home>>()({
  kinds: {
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
  },
  toRows: ({ tickets, papers, asked, readyAt, permits = [] }) => ({
    ticket: [
      ...ticketRow('permit', tickets?.permit),
      ...ticketRow('work', tickets?.work),
    ],
    permitApplication: {
      papers: papers?.length ? papers : undefined,
      papersAsked: asked,
      readyAt,
    },
    residencePermit: permits.map((userId) => ({ userId })),
  }),
  fromRows: ({
    ticket: officeTicket,
    permitApplication: [application],
    residencePermit,
  }) => {
    const ticketOf = (office: OfficeId) => {
      const row = officeTicket.find((one) => one.office === office)
      return row && { number: row.number, calledAt: row.calledAt }
    }
    return {
      tickets: { permit: ticketOf('permit'), work: ticketOf('work') },
      papers: application?.papers,
      asked: application?.papersAsked,
      readyAt: application?.readyAt,
      permits: residencePermit.map(({ userId }) => userId),
    }
  },
})
