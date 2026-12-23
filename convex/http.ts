import { httpRouter } from 'convex/server'
import { env, httpAction } from './_generated/server'

const http = httpRouter()

// The game used to be served from here, so old links and invites lead to the
// new address. Not a permanent redirect, because browsers never forget those.
http.route({
  pathPrefix: '/',
  method: 'GET',
  handler: httpAction(async (_ctx, request) => {
    if (!env.GAME_URL) return new Response(null, { status: 404 })
    const game = new URL(env.GAME_URL)
    game.search = new URL(request.url).search
    return new Response(null, {
      status: 302,
      headers: { Location: game.href },
    })
  }),
})

export default http
