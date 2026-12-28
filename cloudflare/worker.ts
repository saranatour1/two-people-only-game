import { RELAY_PATH } from '../src/game/relay-words.ts'
import { INVITE_PATH } from '../src/game/invite.ts'
import { tellAboutAgent } from './agents'
import { homePage, showInvite } from './invite-preview'
import type { Pages } from './invite-preview'
import { join } from './together'
import type { Env } from './together'

export { Together } from './together'

const IS_FILE = /\.\w+$/
const IS_TEXT = /\.(md|txt)$/

type Settings = Env & Pages & { DATABUDDY_WEBSITE_ID: string }

export default {
  async fetch(
    request: Request,
    env: Settings,
    context: { waitUntil(work: Promise<unknown>): void },
  ): Promise<Response> {
    context.waitUntil(tellAboutAgent(request, env.DATABUDDY_WEBSITE_ID))
    const { pathname } = new URL(request.url)
    if (pathname === RELAY_PATH) return join(request, env)
    if (pathname.startsWith(INVITE_PATH)) return showInvite(request, env)
    if (IS_TEXT.test(pathname)) return env.ASSETS.fetch(request)
    if (!IS_FILE.test(pathname)) return homePage(request, env)
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  },
}
