import { Suspense, lazy } from 'react'
import type { ComponentType } from 'react'
import { FetchingSheet } from './paws'

/**
 * A sheet whose code is only downloaded the first time somebody opens it, which
 * keeps it out of what the game starts with. Paw prints show if that takes long.
 */
export function onDemand<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
) {
  const Loaded = lazy(async () => ({ default: await load() }))
  return function OnDemand(props: Props) {
    return (
      <Suspense fallback={<FetchingSheet />}>
        <Loaded {...props} />
      </Suspense>
    )
  }
}
