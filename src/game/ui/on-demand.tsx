import { Suspense, lazy, useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { FetchingSheet } from './paws'

const FETCH_AHEAD_AFTER_MS = 5_000
const sheets: Array<() => Promise<unknown>> = []

export function onDemand<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
) {
  let fetched: ComponentType<Props> | undefined
  const fetchSheet = async () => (fetched ??= await load())
  sheets.push(fetchSheet)
  const Loaded = lazy(async () => ({ default: await fetchSheet() }))
  return function OnDemand(props: Props) {
    const [Fetched] = useState(() => fetched)
    if (Fetched) return <Fetched {...props} />
    return (
      <Suspense fallback={<FetchingSheet />}>
        <Loaded {...props} />
      </Suspense>
    )
  }
}

export function useSheetsAhead(isHome: boolean) {
  useEffect(() => {
    if (!isHome) return
    const timer = setTimeout(
      () => void Promise.allSettled(sheets.map((fetchSheet) => fetchSheet())),
      FETCH_AHEAD_AFTER_MS,
    )
    return () => clearTimeout(timer)
  }, [isHome])
}
