import { ConvexReactClient } from 'convex/react'
import { getFunctionName } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { tellWhere } from './use-presence'

/** This says where you are itself. */
const WALK_FUNCTION = getFunctionName(api.presence.walk)

/** Mutations arrive in order, so the server knows where you are before you act. */
export function makeClient(url: string) {
  const client = new ConvexReactClient(url)
  const mutate = client.mutation.bind(client)
  client.mutation = (mutation, ...rest) => {
    if (getFunctionName(mutation) !== WALK_FUNCTION) tellWhere()
    return mutate(mutation, ...rest)
  }
  return client
}
