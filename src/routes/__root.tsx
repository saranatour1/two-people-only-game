import {
  HeadContent,
  Outlet,
  ScriptOnce,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { DATABUDDY, SKIP_REFUSALS } from '~/game/databuddy'
import { PICK_LINE } from '~/game/loading'
import { WAIT_FOR_FILES } from '~/game/missing-files'
import { DRAW_LAST_PET } from '~/game/pet-drawn'
import appCss from '../styles/app.css?url'

const TITLE = 'Two people, one pet'
const DESCRIPTION = 'Move in, adopt a pet and try not to get caught by Grandma'

const PREVIEW = [
  { property: 'og:type', content: 'website' },
  { property: 'og:site_name', content: TITLE },
  { property: 'og:title', content: 'Just a two people game' },
  { property: 'og:description', content: DESCRIPTION },
  { property: 'og:image', content: 'https://two-people-only.online/og.jpg' },
  { property: 'og:image:type', content: 'image/jpeg' },
  { property: 'og:image:width', content: '1200' },
  { property: 'og:image:height', content: '630' },
  {
    property: 'og:image:alt',
    content:
      'Two players on a sofa. The cat lies on the lap of one, and the other looks jealous.',
  },
  { name: 'twitter:card', content: 'summary_large_image' },
]

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'black-translucent',
      },
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      ...PREVIEW,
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{WAIT_FOR_FILES}</ScriptOnce>
        <ScriptOnce>{SKIP_REFUSALS}</ScriptOnce>
        {/* React moves an async script to the top of the head, before the one
            above, unless it has a handler. */}
        <script {...DATABUDDY} onLoad={() => undefined} />
        <HeadContent />
      </head>
      <body suppressHydrationWarning>
        <ScriptOnce>{DRAW_LAST_PET}</ScriptOnce>
        <ScriptOnce>{PICK_LINE}</ScriptOnce>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
