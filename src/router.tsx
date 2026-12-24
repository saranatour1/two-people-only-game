import { createRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Loading } from './game/loading'
import { isMissingFile, startOver } from './game/missing-files'
import { routeTree } from './routeTree.gen'

function Broken({ error }: { error: unknown }) {
  const [waits, setWaits] = useState(() => isMissingFile(error))
  useEffect(() => setWaits(startOver(error)), [error])
  if (waits) return <Loading />
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-xl font-semibold">Something broke</h1>
      <p className="mt-2 text-muted-foreground">
        {error instanceof Error
          ? error.message
          : 'Reload the page to try again.'}
      </p>
    </main>
  )
}

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    defaultErrorComponent: Broken,
    defaultNotFoundComponent: () => (
      <main className="mx-auto max-w-md p-8">
        There is no room behind this door.
      </main>
    ),
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
