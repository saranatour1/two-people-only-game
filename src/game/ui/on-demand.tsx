import { Suspense, lazy } from 'react'
import type { ComponentType } from 'react'
import { FetchingSheet } from './paws'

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
