import { RELAY_PATH } from '../src/game/relay-words.ts'
import { join } from './together'
import type { Env } from './together'

export { Together } from './together'

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === RELAY_PATH) return join(request, env)
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  },
}
