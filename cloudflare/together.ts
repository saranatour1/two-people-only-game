import {
  NEEDS_STARTS,
  PING,
  PONG,
  PROOF_LASTS_MS,
  PROTOCOL,
  SIGN_IN_AGAIN_CODE,
  STEP_STARTS,
} from '../src/game/relay-words.ts'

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
  CONVEX_URL: string
  TOGETHER: {
    idFromName(name: string): unknown
    get(id: unknown): { fetch(request: Request): Promise<Response> }
  }
}

type Who = { userId: string; until: number }

const USER = 'x-user'
const MOST_OPEN_LINES = 8
const LONGEST = 600
const MOST_STEPS_PER_S = 60

const refuse = (status: number) => new Response(null, { status })

export async function join(request: Request, env: Env): Promise<Response> {
  if (request.headers.get('upgrade') !== 'websocket') return refuse(426)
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
    body: JSON.stringify({
      path: 'api/game:current',
      args: {},
      format: 'json',
    }),
  })
  const { value } = (await answer.json().catch(() => ({}))) as {
    value?: { me: { _id: string }; house: { _id: string } | null } | null
  }
  if (!answer.ok || !value?.house) return refuse(401)
  const headers = new Headers(request.headers)
  headers.set(USER, value.me._id)
  headers.delete('sec-websocket-protocol')
  return env.TOGETHER.get(
    env.TOGETHER.idFromName(`${PROTOCOL}:${value.house._id}`),
  ).fetch(new Request(request, { headers }))
}

export class Together {
  private second = 0
  private steps = 0

  constructor(private state: State) {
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
      !(said.startsWith(STEP_STARTS) || said.startsWith(NEEDS_STARTS))
    )
      return this.hangUp(line, 1008)
    const now = Date.now()
    const second = Math.floor(now / 1_000)
    if (second !== this.second) [this.second, this.steps] = [second, 0]
    if (++this.steps > MOST_STEPS_PER_S) return
    const lines = this.state.getWebSockets()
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
    } catch {}
    this.tellWhoIsHere(line)
  }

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
  } catch {}
}
