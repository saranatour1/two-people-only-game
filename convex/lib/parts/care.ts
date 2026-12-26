import { v } from 'convex/values'
import {
  beckonValidator,
  callValidator,
  callsValidator,
  feelingValidator,
  heldSpot,
  placeValidator,
} from '../care.ts'
import type { home } from '../care.ts'
import { byEachUser, inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

type Care = typeof home.type

const user = { userId: v.id('users') }
const level = { level: v.number(), measuredAt: v.number() }

const levelRow = (stored: Care['affection']) =>
  stored && { level: stored.level, measuredAt: stored.at }
const levelFrom = (row: { level: number; measuredAt: number } | undefined) =>
  row && { level: row.level, at: row.measuredAt }

const lastTryFrom = ({
  triedAt,
  isRight,
}: {
  triedAt?: number
  isRight?: boolean
}) =>
  triedAt === undefined || isRight === undefined
    ? undefined
    : { at: triedAt, right: isRight }

export const care = definePart<Care>()({
  kinds: {
    affection: level,
    patience: level,
    touch: { lovedBodyPart: placeValidator, hatedBodyPart: placeValidator },
    times: {
      crossEndsAt: v.optional(v.number()),
      lapStartedAt: v.optional(v.number()),
      lapAgainAt: v.optional(v.number()),
      treatedAt: v.optional(v.number()),
      chasedAt: v.optional(v.number()),
    },
    hold: {
      x: v.number(),
      z: v.number(),
      turn: v.number(),
      furniture: heldSpot.on,
      endsAt: v.number(),
    },
    tube: { ...user, startedAt: v.number(), endsAt: v.number() },
    call: {
      ...user,
      happenedAt: v.number(),
      x: v.number(),
      z: v.number(),
      turn: v.number(),
      isComing: v.boolean(),
      isChosen: beckonValidator.fields.chosen,
    },
    stroke: {
      ...user,
      happenedAt: v.number(),
      feeling: feelingValidator,
      bodyPart: v.optional(placeValidator),
      isWary: v.optional(v.boolean()),
    },
    lastStroke: { ...user, happenedAt: v.number() },
    trick: { progress: v.number(), taughtAt: v.optional(v.number()) },
    trickTeacher: { ...user, progress: v.number() },
    trickLesson: {
      ...user,
      startedAt: v.number(),
      endsAt: v.number(),
      lastLiftPraised: v.optional(v.number()),
      triedAt: v.optional(v.number()),
      isRight: v.optional(v.boolean()),
    },
    trickShow: { ...user, happenedAt: v.number(), isGivingPaw: v.boolean() },
    boss: {
      ...user,
      howOften: v.optional(callsValidator),
      trust: v.optional(v.number()),
      calledAt: v.optional(v.number()),
      dayOffEndsAt: v.optional(v.number()),
      triedEndsAt: v.optional(v.number()),
    },
    bossCall: {
      ...user,
      shift: callValidator.fields.shiftId,
      endsAt: v.number(),
      isCaught: v.optional(v.boolean()),
    },
    bossExcuse: { ...user, name: v.string(), position: v.number() },
  },
  toRows: ({
    affection,
    patience,
    touch,
    held,
    tube,
    trick,
    beckon,
    stroke,
    players,
    ...times
  }) => {
    const mine = ofUsers(players, (player) => player)
    return {
      affection: levelRow(affection),
      patience: levelRow(patience),
      touch: touch && {
        lovedBodyPart: touch.loves,
        hatedBodyPart: touch.hates,
      },
      times: {
        crossEndsAt: times.crossUntil,
        lapStartedAt: times.lapSince,
        lapAgainAt: times.lapAgainAt,
        treatedAt: times.treatedAt,
        chasedAt: times.chasedAt,
      },
      hold: held && {
        x: held.x,
        z: held.z,
        turn: held.turn,
        furniture: held.on,
        endsAt: held.until,
      },
      tube: tube && {
        userId: tube.by,
        startedAt: tube.since,
        endsAt: tube.until,
      },
      call: beckon && {
        userId: beckon.by,
        happenedAt: beckon.at,
        x: beckon.x,
        z: beckon.z,
        turn: beckon.turn,
        isComing: beckon.comes,
        isChosen: beckon.chosen,
      },
      stroke: stroke && {
        userId: stroke.by,
        happenedAt: stroke.at,
        feeling: stroke.feels,
        bodyPart: stroke.place,
        isWary: stroke.wary,
      },
      lastStroke: mine.flatMap(({ userId, strokedAt }) =>
        strokedAt === undefined ? [] : { userId, happenedAt: strokedAt },
      ),
      trick: trick && { progress: trick.knows, taughtAt: trick.taughtAt },
      trickTeacher: ofUsers(trick?.by, (progress) => ({ progress })),
      trickLesson: trick?.lesson && {
        userId: trick.lesson.by,
        startedAt: trick.lesson.since,
        endsAt: trick.lesson.until,
        lastLiftPraised: trick.lesson.heard,
        triedAt: trick.lesson.last?.at,
        isRight: trick.lesson.last?.right,
      },
      trickShow: trick?.show && {
        userId: trick.show.by,
        happenedAt: trick.show.at,
        isGivingPaw: trick.show.gives,
      },
      boss: mine.flatMap(
        ({ userId, calls, trust, calledAt, offUntil, triedUntil }) =>
          [calls, trust, calledAt, offUntil, triedUntil].every(
            (one) => one === undefined,
          )
            ? []
            : {
                userId,
                howOften: calls,
                trust,
                calledAt,
                dayOffEndsAt: offUntil,
                triedEndsAt: triedUntil,
              },
      ),
      bossCall: mine.flatMap(({ userId, call }) =>
        call
          ? {
              userId,
              shift: call.shiftId,
              endsAt: call.until,
              isCaught: call.caught,
            }
          : [],
      ),
      bossExcuse: mine.flatMap(({ userId, excuses = [] }) =>
        excuses.map((name, position) => ({ userId, name, position })),
      ),
    }
  },
  fromRows: ({
    affection: [affection],
    patience: [patience],
    touch: [touch],
    times: [times],
    hold: [held],
    tube: [tube],
    call: [call],
    stroke: [stroke],
    lastStroke: strokedPet,
    trick: [trick],
    trickTeacher,
    trickLesson: [lesson],
    trickShow: [show],
    boss,
    bossCall,
    bossExcuse,
  }) => ({
    affection: levelFrom(affection),
    patience: levelFrom(patience),
    touch: touch && { loves: touch.lovedBodyPart, hates: touch.hatedBodyPart },
    crossUntil: times?.crossEndsAt,
    lapSince: times?.lapStartedAt,
    lapAgainAt: times?.lapAgainAt,
    treatedAt: times?.treatedAt,
    chasedAt: times?.chasedAt,
    held: held && {
      x: held.x,
      z: held.z,
      turn: held.turn,
      on: held.furniture,
      until: held.endsAt,
    },
    tube: tube && {
      by: tube.userId,
      since: tube.startedAt,
      until: tube.endsAt,
    },
    beckon: call && {
      by: call.userId,
      at: call.happenedAt,
      x: call.x,
      z: call.z,
      turn: call.turn,
      comes: call.isComing,
      chosen: call.isChosen,
    },
    stroke: stroke && {
      by: stroke.userId,
      feels: stroke.feeling,
      at: stroke.happenedAt,
      wary: stroke.isWary,
      place: stroke.bodyPart,
    },
    trick: trick && {
      knows: trick.progress,
      taughtAt: trick.taughtAt,
      by: byUser(trickTeacher, ({ progress }) => progress),
      lesson: lesson && {
        by: lesson.userId,
        since: lesson.startedAt,
        until: lesson.endsAt,
        heard: lesson.lastLiftPraised,
        last: lastTryFrom(lesson),
      },
      show: show && {
        by: show.userId,
        at: show.happenedAt,
        gives: show.isGivingPaw,
      },
    },
    players: byEachUser(
      [...boss, ...bossCall, ...bossExcuse, ...strokedPet],
      (id) => {
        const own = <Row extends { userId: typeof id }>(rows: Array<Row>) =>
          rows.filter(({ userId }) => userId === id)
        const [mine] = own(boss)
        const [ringing] = own(bossCall)
        return {
          calls: mine?.howOften,
          trust: mine?.trust,
          excuses: inOrder(own(bossExcuse)).map(({ name }) => name),
          strokedAt: own(strokedPet)[0]?.happenedAt,
          call: ringing && {
            shiftId: ringing.shift,
            until: ringing.endsAt,
            caught: ringing.isCaught,
          },
          calledAt: mine?.calledAt,
          offUntil: mine?.dayOffEndsAt,
          triedUntil: mine?.triedEndsAt,
        }
      },
    ),
  }),
})
