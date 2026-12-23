import { createFileRoute } from '@tanstack/react-router'
import { App } from '~/game/app'
import { Splash } from '~/game/splash'

export const Route = createFileRoute('/')({
  // The 3D flat and the sign-in tokens only exist in the browser.
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { join?: string } =>
    typeof search.join === 'string' ? { join: search.join } : {},
  pendingComponent: Splash,
  component: App,
})
