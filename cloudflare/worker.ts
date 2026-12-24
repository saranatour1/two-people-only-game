import { join } from './together'
import type { Env } from './together'

export { Together } from './together'

/** The page and its files are answered before this. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === '/together') return join(request, env)
    // A file that does not exist, such as one from the version before while a new
    // one goes live. Without this, Cloudflare answers with the page, and the
    // browser keeps that for a year as if it were the file.
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  },
}
