import type { MutationCtx } from '../_generated/server'
import {
  internalMutation as plainInternalMutation,
  mutation as plainMutation,
} from '../_generated/server'
import { readingEachDocumentOnce } from './remember'

type Handler = (ctx: MutationCtx, args: any) => unknown

const remembers =
  (handler: Handler): Handler =>
  (ctx, args) => {
    const { db, forget } = readingEachDocumentOnce(ctx.db)
    const runMutation: typeof ctx.runMutation = async (which, ...rest) => {
      forget()
      const result = await ctx.runMutation(which, ...rest)
      forget()
      return result
    }
    return handler({ ...ctx, db, runMutation }, args)
  }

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
