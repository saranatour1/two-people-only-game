import {
  SIGN_IN_AGAIN_CODE,
  PING,
  PONG,
  PROTOCOL,
  STEP_STARTS,
} from '../src/game/relay-words.ts'

// The line between the two people of a flat. Whatever one of them says about
// their steps goes straight to the other. Nothing is stored here.

/** What this uses of Cloudflare, which is not a package of the game. */
type Line = WebSocket & {
  serializeAttachment(who: Who): void
  deserializeAttachment(): Who
}
type State = {
  acceptWebSocket(line: Line): void
  getWebSockets(): Array<Line>
  setWebSocketAutoResponse(pair: unknown): void
}
declare const WebSocketPair: new () => { 0: WebSocket; 1: Line }
declare const WebSocketRequestResponsePair: new (
  question: string,
  answer: string,
) => unknown
export type Env = {
  /** Where the game's backend is. */
  CONVEX_URL: string
  TOGETHER: {
    idFromName(name: string): unknown
    get(id: unknown): { fetch(request: Request): Promise<Response> }
  }
}

type Who = { userId: string; until: number }

const USER = 'x-user'
/** After this long they have to show again that they live there. */
const PROOF_LASTS_MS = 30 * 60_000
/** Both of them, with a few tabs each. */
const MOST_OPEN_LINES = 8
const LONGEST = 600
/** Steps in a second from everybody. Two people who run about say 20. */
const MOST_STEPS_PER_S = 60

const refuse = (status: number) => new Response(null, { status })

/**
 * Lets somebody join the line of the flat they live in, and never of another.
 * Only the backend knows where that is, so they show what they sign in with.
 */
export async function join(request: Request, env: Env): Promise<Response> {
  if (request.headers.get('upgrade') !== 'websocket') return refuse(426)
  // Browsers cannot send anything else along with this kind of request.
  const [protocol, token] = (
    request.headers.get('sec-websocket-protocol') ?? ''
  ).split(/, */)
  if (protocol !== PROTOCOL || !token) return refuse(401)
  const answer = await fetch(`${env.CONVEX_URL}/api/query`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ path: 'game:current', args: {}, format: 'json' }),
  })
  const { value } = (await answer.json().catch(() => ({}))) as {
    value?: { me: { _id: string }; house: { _id: string } | null } | null
  }
  if (!answer.ok || !value?.house) return refuse(401)
  const headers = new Headers(request.headers)
  headers.set(USER, value.me._id)
  // What they sign in with goes no further.
  headers.delete('sec-websocket-protocol')
  return env.TOGETHER.get(env.TOGETHER.idFromName(value.house._id)).fetch(
    new Request(request, { headers }),
  )
}

/** One for each flat. Cloudflare lets it sleep while nobody walks. */
export class Together {
  private second = 0
  private steps = 0

  constructor(private state: State) {
    // Answers without waking up.
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
  }

  fetch(request: Request): Response {
    const userId = request.headers.get(USER)
    if (!userId) return refuse(401)
    if (this.state.getWebSockets().length >= MOST_OPEN_LINES) return refuse(429)
    const { 0: theirs, 1: ours } = new WebSocketPair()
    this.state.acceptWebSocket(ours)
    ours.serializeAttachment({ userId, until: Date.now() + PROOF_LASTS_MS })
    this.tellWhoIsHere()
    return new Response(null, {
      status: 101,
      headers: { 'sec-websocket-protocol': PROTOCOL },
      webSocket: theirs,
    } as ResponseInit)
  }

  webSocketMessage(line: Line, said: string | ArrayBuffer) {
    if (
      typeof said !== 'string' ||
      said.length > LONGEST ||
      !said.startsWith(STEP_STARTS)
    )
      return this.hangUp(line, 1008)
    const now = Date.now()
    const second = Math.floor(now / 1_000)
    if (second !== this.second) [this.second, this.steps] = [second, 0]
    if (++this.steps > MOST_STEPS_PER_S) return
    const lines = this.state.getWebSockets()
    // One of them may have moved out since.
    const old = lines.filter((one) => one.deserializeAttachment().until < now)
    for (const one of old) this.hangUp(one, SIGN_IN_AGAIN_CODE)
    if (old.includes(line)) return
    const { userId } = line.deserializeAttachment()
    for (const other of lines)
      if (
        !old.includes(other) &&
        other.deserializeAttachment().userId !== userId
      )
        send(other, said)
  }

  webSocketClose(line: Line) {
    this.hangUp(line, 1000)
  }

  webSocketError(line: Line) {
    this.hangUp(line, 1011)
  }

  private hangUp(line: Line, code: number) {
    try {
      line.close(code)
    } catch {
      // It was gone already.
    }
    this.tellWhoIsHere(line)
  }

  /** Whoever is alone on the line has to tell the backend instead. */
  private tellWhoIsHere(without?: Line) {
    const lines = this.state
      .getWebSockets()
      .filter((line) => line !== without && line.readyState === 1)
    const userOf = (line: Line) => line.deserializeAttachment().userId
    for (const line of lines) {
      const here = lines.some((other) => userOf(other) !== userOf(line))
      send(line, JSON.stringify({ here }))
    }
  }
}

function send(line: Line, what: string) {
  try {
    line.send(what)
  } catch {
    // It has just gone. `webSocketClose` comes next.
  }
}
