import { createFileRoute } from '@tanstack/react-router'
import { App } from '~/game/app'
import { Splash } from '~/game/splash'

export const Route = createFileRoute('/')({
  // The 3D room and the sign-in tokens only exist in the browser.
  ssr: false,
  pendingComponent: Splash,
  component: App,
})
