import { findPetLook } from '../convex/lib/petLooks.ts'
import { INVITE_PATH, inviteAbout, inviteTitle } from '../src/game/invite.ts'
import type { Invite } from '../src/game/invite.ts'

type Tag = { setAttribute(name: string, value: string): void }
declare const HTMLRewriter: new () => {
  on(
    selector: string,
    handler: { element(tag: Tag): void },
  ): InstanceType<typeof HTMLRewriter>
  transform(page: Response): Response
}

export type Pages = {
  CONVEX_URL: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}

const PATIENCE_MS = 2_000

export const homePage = (request: Request, env: Pages) =>
  env.ASSETS.fetch(new Request(new URL('/', request.url), request))

export async function showInvite(
  request: Request,
  env: Pages,
): Promise<Response> {
  const code = new URL(request.url).pathname.slice(INVITE_PATH.length)
  const [page, invite] = await Promise.all([
    homePage(request, env),
    askFor(code, env),
  ])
  if (!invite) return page
  const texts: Record<string, string> = {
    'og:title': inviteTitle(invite),
    'og:description': inviteAbout(invite),
  }
  if (invite.status === 'open') {
    const { id, name } = findPetLook(invite.look)
    texts['og:image'] = new URL(`/invites/${id}.jpg`, request.url).href
    texts['og:image:alt'] = `${name} waiting in the flat.`
  }
  const rewriter = new HTMLRewriter()
  for (const [property, content] of Object.entries(texts))
    rewriter.on(`meta[property="${property}"]`, {
      element: (tag) => tag.setAttribute('content', content),
    })
  const shown = new Response(page.body, page)
  shown.headers.set('Cache-Control', 'no-store')
  shown.headers.delete('ETag')
  return rewriter.transform(shown)
}

async function askFor(joinCode: string, env: Pages): Promise<Invite | null> {
  try {
    const answer = await fetch(`${env.CONVEX_URL}/api/query`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        path: 'api/households:invite',
        args: { joinCode },
        format: 'json',
      }),
      signal: AbortSignal.timeout(PATIENCE_MS),
    })
    const { value } = (await answer.json()) as { value?: Invite }
    return value ?? null
  } catch {
    return null
  }
}
