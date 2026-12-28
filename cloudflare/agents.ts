import { trackAgents } from '@databuddy/sdk/agents'
import { INVITE_PATH } from '../src/game/invite.ts'

// Whoever has an invite code can move in, and the page an agent came from can
// hold one too.
export function withoutCodes(request: Request) {
  const url = new URL(request.url)
  if (url.pathname.startsWith(INVITE_PATH)) url.pathname = `${INVITE_PATH}*`
  const headers = new Headers(request.headers)
  headers.delete('referer')
  return new Request(url, { method: request.method, headers })
}

export const tellAboutAgent = async (request: Request, websiteId: string) =>
  trackAgents(withoutCodes(request), { websiteId })
