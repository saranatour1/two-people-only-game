import { ConvexReactClient } from 'convex/react'
import { getFunctionName } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { tellWhere } from './use-presence'

const WALK_FUNCTION = getFunctionName(api.presence.walk)

export function makeClient(url: string) {
  const client = new ConvexReactClient(url)
  const mutate = client.mutation.bind(client)
  client.mutation = (mutation, ...rest) => {
    if (getFunctionName(mutation) !== WALK_FUNCTION) tellWhere()
    return mutate(mutation, ...rest)
  }
  return client
}
