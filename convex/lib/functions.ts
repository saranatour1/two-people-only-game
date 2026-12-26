import { getFunctionAddress } from 'convex/server'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import {
  internalMutation as plainInternalMutation,
  mutation as plainMutation,
  query as plainQuery,
} from '../_generated/server'
import { expectWork, finishWork } from './afterAction'
import { noteChangesOf } from './changes'
import { reachMilestones } from './house'
import { withParts } from './parts/store'
import { gettingEachDocumentOnce, readingEachDocumentOnce } from './remember'

type Handler = (ctx: MutationCtx, args: any) => unknown

const isInComponent = (which: unknown) =>
  getFunctionAddress(which).reference !== undefined

const readsOnlyTheStart = ([, options]: Array<unknown>) =>
  (options as { useStaleSnapshot?: boolean } | undefined)?.useStaleSnapshot ===
  true

const remembers =
  (handler: Handler): Handler =>
  async (ctx, args) => {
    const homes = withParts(ctx.db)
    const { db, flush, forget } = readingEachDocumentOnce(homes.db)
    const runQuery: typeof ctx.runQuery = async (which, ...rest) => {
      if (!isInComponent(which) && !readsOnlyTheStart(rest)) await flush()
      return ctx.runQuery(which, ...rest)
    }
    const runMutation: typeof ctx.runMutation = async (which, ...rest) => {
      if (isInComponent(which)) return ctx.runMutation(which, ...rest)
      await flush()
      forget()
      homes.forget()
      const result = await ctx.runMutation(which, ...rest)
      forget()
      homes.forget()
      return result
    }
    const own = { ...ctx, db, runQuery, runMutation }
    expectWork(own)
    noteChangesOf(own)
    const result = await handler(own, args)
    await finishWork(own)
    await reachMilestones(own)
    await flush()
    return result
  }

export const query = ((definition: {
  handler: (ctx: QueryCtx, args: any) => unknown
}) =>
  plainQuery({
    ...definition,
    handler: (ctx: QueryCtx, args: unknown) =>
      definition.handler(
        { ...ctx, db: gettingEachDocumentOnce(withParts(ctx.db).db) },
        args,
      ),
  } as never)) as typeof plainQuery

export const mutation = ((definition: { handler: Handler }) =>
  plainMutation({
    ...definition,
    handler: remembers(definition.handler),
  } as never)) as typeof plainMutation

export const internalMutation = ((definition: { handler: Handler }) =>
  plainInternalMutation({
    ...definition,
    handler: remembers(definition.handler),
  } as never)) as typeof plainInternalMutation
