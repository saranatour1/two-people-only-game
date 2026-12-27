import {
  usePaginatedQuery_experimental as useConvexPages,
  useQuery_experimental as useConvexQuery,
} from 'convex/react'
import type {
  OptionalRestArgsOrSkip,
  PaginatedQueryArgs,
  PaginatedQueryItem,
  PaginatedQueryReference,
} from 'convex/react'
import { getFunctionName } from 'convex/server'
import type { FunctionReference, FunctionReturnType } from 'convex/server'
import { useRef } from 'react'
import { afterAnswer } from './last-answer'
import type { Answer } from './last-answer'

const keyOf = (query: FunctionReference<'query'>, args: unknown) =>
  args === 'skip'
    ? null
    : `${getFunctionName(query)} ${JSON.stringify(args ?? {})}`

function useAnswer<Query extends FunctionReference<'query'>>(
  query: Query,
  args: OptionalRestArgsOrSkip<Query>[0],
) {
  const state = useConvexQuery({ query, args: args ?? {} })
  const kept = useRef<Answer<FunctionReturnType<Query>> | null>(null)
  kept.current = afterAnswer(kept.current, keyOf(query, args), state)
  const data: FunctionReturnType<Query> | undefined =
    state.status === 'pending' ? undefined : kept.current?.data
  return { data, error: state.status === 'error' ? state.error : null }
}

/** Keeps the last answer when the server fails, where Convex's own would throw. */
export const useQuery = <Query extends FunctionReference<'query'>>(
  query: Query,
  ...[args]: OptionalRestArgsOrSkip<Query>
) => useAnswer(query, args).data

/** For what the page is empty without: throws if there never was an answer. */
export function useNeededQuery<Query extends FunctionReference<'query'>>(
  query: Query,
  ...[args]: OptionalRestArgsOrSkip<Query>
) {
  const { data, error } = useAnswer(query, args)
  if (error && data === undefined) throw error
  return data
}

export function usePaginatedQuery<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query>,
  { initialNumItems }: { initialNumItems: number },
) {
  const state = useConvexPages({ query, args, initialNumItems })
  const kept = useRef<Answer<Array<PaginatedQueryItem<Query>>> | null>(null)
  kept.current = afterAnswer(kept.current, keyOf(query, args), state)
  const results = state.status === 'pending' ? state.data : kept.current?.data
  return {
    results: results ?? [],
    status: !results
      ? 'LoadingFirstPage'
      : state.status === 'pending'
        ? 'LoadingMore'
        : state.canLoadMore
          ? 'CanLoadMore'
          : 'Exhausted',
    loadMore: state.loadMore,
  } as const
}
