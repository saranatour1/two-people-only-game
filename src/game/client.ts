import { ConvexReactClient } from 'convex/react'
import { getFunctionName } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { tellWhere } from './use-presence'

/** These say where you are themselves. */
const WALKS = [api.presence.walk, api.presence.walked].map(getFunctionName)

/** Mutations arrive in order, so the server knows where you are before you act. */
export function makeClient(url: string) {
  const client = new ConvexReactClient(url)
  const mutate = client.mutation.bind(client)
  client.mutation = (mutation, ...rest) => {
    if (!WALKS.includes(getFunctionName(mutation))) tellWhere()
    return mutate(mutation, ...rest)
  }
  return client
}
