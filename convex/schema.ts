import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { backupValidator } from './lib/backups'
import { namesIn } from './lib/parts/tables'
import type { PartName } from './lib/parts/index'
import type { TableName } from './lib/parts/tables'
import { placeValidator } from './lib/spot'
import { lookValidator } from './lib/look'

const ofResident = {
  householdId: v.id('households'),
  userId: v.id('users'),
}

export const speciesValidator = v.union(
  v.literal('cat'),
  v.literal('dog'),
  v.literal('bird'),
  v.literal('fish'),
)

const ofHome = {
  householdId: v.id('households'),
  userId: v.optional(v.id('users')),
}

const ofAnybody = {
  householdId: v.optional(v.id('households')),
  userId: v.optional(v.id('users')),
}

const namesOf = (table: TableName) =>
  v.union(
    ...namesIn(table).map((name) => v.literal(name as `${PartName}.${string}`)),
  )

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    skippedEmail: v.optional(v.boolean()),
  }),

  residents: defineTable({
    userId: v.id('users'),
    householdId: v.id('households'),
    messagesVisibleFrom: v.optional(v.number()),
  })
    .index('by_userId', ['userId'])
    .index('by_householdId', ['householdId']),

  looks: defineTable({ userId: v.id('users'), ...lookValidator.fields }).index(
    'by_userId',
    ['userId'],
  ),

  shifts: defineTable({
    userId: v.id('users'),
    jobName: v.string(),
    pay: v.number(),
    payBeforeTax: v.optional(v.number()),
    endsAt: v.number(),
    answeredNumber: v.optional(v.number()),
  }).index('by_userId', ['userId']),

  activities: defineTable(
    v.union(
      v.object({ ...ofResident, kind: v.literal('here') }),
      v.object({
        ...ofResident,
        kind: v.literal('online'),
        endsAt: v.number(),
        job: v.optional(v.id('_scheduled_functions')),
      }),
      v.object({
        ...ofResident,
        kind: v.literal('bedtime'),
        endsAt: v.number(),
        job: v.optional(v.id('_scheduled_functions')),
      }),
      v.object({
        ...ofResident,
        kind: v.literal('onlineCheck'),
        endsAt: v.number(),
      }),
      v.object({
        ...ofHome,
        kind: v.literal('alarm'),
        name: v.union(v.literal('event'), v.literal('food'), v.literal('fun')),
        endsAt: v.number(),
        job: v.id('_scheduled_functions'),
      }),
      v.object({
        ...ofHome,
        kind: namesOf('activities'),
        name: v.optional(v.string()),
        status: v.optional(v.string()),
        startedAt: v.optional(v.number()),
        endsAt: v.optional(v.number()),
        position: v.optional(v.number()),
      }),
      v.object({
        userId: v.id('users'),
        kind: v.literal('gesture'),
        name: v.string(),
        startedAt: v.number(),
      }),
      v.object({
        userId: v.id('users'),
        kind: v.literal('flatmateSearch'),
        endsAt: v.number(),
      }),
      v.object({
        userId: v.id('users'),
        kind: v.literal('formerFlatmate'),
        name: v.id('users'),
      }),
    ),
  )
    .index('by_householdId_and_kind_and_userId', [
      'householdId',
      'kind',
      'userId',
    ])
    .index('by_userId_and_kind', ['userId', 'kind']),

  levels: defineTable({
    ...ofAnybody,
    name: v.union(
      v.literal('speed'),
      v.literal('speed.sideways'),
      v.literal('speed.turning'),
      namesOf('levels'),
    ),
    amount: v.optional(v.number()),
    measuredAt: v.optional(v.number()),
    position: v.optional(v.number()),
  })
    .index('by_householdId_and_name_and_userId', [
      'householdId',
      'name',
      'userId',
    ])
    .index('by_userId_and_name', ['userId', 'name']),

  items: defineTable({
    ...ofAnybody,
    place: v.union(v.literal('hands'), namesOf('items')),
    itemId: v.optional(v.string()),
    count: v.optional(v.number()),
    position: v.optional(v.number()),
  })
    .index('by_householdId_and_place_and_userId', [
      'householdId',
      'place',
      'userId',
    ])
    .index('by_userId_and_place', ['userId', 'place']),

  notes: defineTable({
    ...ofHome,
    topic: namesOf('notes'),
    text: v.string(),
    writtenAt: v.optional(v.number()),
    position: v.optional(v.number()),
  }).index('by_householdId_and_topic_and_userId', [
    'householdId',
    'topic',
    'userId',
  ]),

  coordinates: defineTable({
    ...ofAnybody,
    thing: v.union(v.literal('player'), namesOf('coordinates')),
    place: v.optional(placeValidator),
    x: v.optional(v.number()),
    z: v.optional(v.number()),
    turn: v.optional(v.number()),
  })
    .index('by_userId_and_place', ['userId', 'place'])
    .index('by_householdId_and_thing', ['householdId', 'thing']),

  backups: defineTable({
    userId: v.id('users'),
    ...backupValidator.fields,
  }).index('by_userId', ['userId']),

  rooms: defineTable({
    householdId: v.id('households'),
    building: v.optional(v.number()),
    flat: v.optional(v.number()),
    lit: v.boolean(),
    boxOnMat: v.boolean(),
  })
    .index('by_householdId', ['householdId'])
    .index('by_building_and_flat', ['building', 'flat'])
    .index('by_lit', ['lit']),

  messages: defineTable({
    roomId: v.union(v.id('rooms'), v.null()),
    userId: v.id('users'),
    name: v.optional(v.string()),
    message: v.string(),
  })
    .index('by_roomId', ['roomId'])
    .index('by_userId_and_roomId', ['userId', 'roomId']),

  households: defineTable({
    joinCode: v.string(),
    joinCodeExpiresAt: v.optional(v.number()),
    species: speciesValidator,
    petName: v.string(),
    look: v.optional(v.string()),
    wallet: v.number(),
    wasted: v.number(),
    boxes: v.number(),
    rangAt: v.optional(v.number()),
    nextEventAt: v.optional(v.number()),
  }).index('by_joinCode', ['joinCode']),

  events: defineTable({
    householdId: v.id('households'),
    text: v.string(),
    money: v.optional(v.number()),
    kind: v.optional(v.string()),
    userId: v.optional(v.id('users')),
  })
    .index('by_householdId', ['householdId'])
    .index('by_userId', ['userId']),

  posts: defineTable({
    postId: v.optional(v.id('posts')),
    userId: v.optional(v.id('users')),
    townspersonId: v.optional(v.string()),
    name: v.optional(v.string()),
    text: v.string(),
    replyToId: v.optional(v.id('posts')),
    score: v.number(),
    hidden: v.boolean(),
  })
    // eslint-disable-next-line @convex-dev/no-duplicate-indexes -- sorts by _creationTime, which the longer index cannot
    .index('by_postId_and_hidden', ['postId', 'hidden'])
    .index('by_postId_and_hidden_and_score', ['postId', 'hidden', 'score'])
    .index('by_userId', ['userId'])
    .index('by_name', ['name']),

  votes: defineTable({
    postId: v.id('posts'),
    userId: v.optional(v.id('users')),
    townspersonId: v.optional(v.string()),
    isUp: v.boolean(),
  })
    .index('by_postId_and_userId_and_townspersonId', [
      'postId',
      'userId',
      'townspersonId',
    ])
    .index('by_userId', ['userId']),

  reports: defineTable({
    postId: v.id('posts'),
    userId: v.id('users'),
    householdId: v.id('households'),
  })
    .index('by_postId', ['postId'])
    .index('by_userId', ['userId']),
})
