import {
  HeadContent,
  Outlet,
  ScriptOnce,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { WAIT_FOR_FILES } from '~/game/missing-files'
import { DRAW_LAST_PET } from '~/game/pet-drawn'
import appCss from '../styles/app.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Two people, one pet' },
      {
        name: 'description',
        content:
          'Adopt a cat or a dog together. Go broke finding out what it likes.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    ],
  }),
  component: RootDocument,
})

function RootDocument() {
  return (
    // The script puts the colors of your pet on it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{WAIT_FOR_FILES}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        <ScriptOnce>{DRAW_LAST_PET}</ScriptOnce>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
