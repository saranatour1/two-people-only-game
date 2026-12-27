import { RELAY_PATH } from '../src/game/relay-words.ts'
import { INVITE_PATH } from '../src/game/invite.ts'
import { homePage, showInvite } from './invite-preview'
import type { Pages } from './invite-preview'
import { join } from './together'
import type { Env } from './together'

export { Together } from './together'

const IS_FILE = /\.\w+$/

export default {
  async fetch(request: Request, env: Env & Pages): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === RELAY_PATH) return join(request, env)
    if (pathname.startsWith(INVITE_PATH)) return showInvite(request, env)
    if (!IS_FILE.test(pathname)) return homePage(request, env)
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  },
}
