import { PING, PONG, PROTOCOL } from './relay-words.ts'
import type { Step } from './steps.ts'

/** Finds out this soon that the line is dead, without anybody saying so. */
const PING_EVERY_MS = 10_000
const ANSWERS_WITHIN_MS = 5_000
const CONNECTS_WITHIN_MS = 10_000
/** Waits twice as long after every time it did not work, up to five minutes. */
const FIRST_WAIT_MS = 2_000
const LONGEST_WAIT_MS = 5 * 60_000

const isNumber = (value: unknown) => Number.isFinite(value)

/** The partner's browser says these, and it may say anything. */
export function readStep(said: unknown): Step | null {
  const { spot, going } = (said ?? {}) as Partial<Step>
  if (!spot || !going) return null
  const { place, x, z, turn, carrying, gesture } = spot
  const isFine =
    typeof place === 'string' &&
    [x, z, turn, going.at, going.x, going.z, going.turn].every(isNumber) &&
    (carrying === null || typeof carrying === 'string') &&
    (gesture === undefined ||
      (typeof gesture?.id === 'string' && isNumber(gesture.count)))
  return isFine ? { spot, going } : null
}

/**
 * The line to your partner's browser, over Cloudflare. It may be down at any
 * time, and then `isUp` is false and everything goes over the backend.
 */
export function openRelay(
  url: string,
  {
    token,
    onUp,
    onStep,
  }: {
    /** What you are signed in with. */
    token: () => string | null
    /** Whether your partner is on the line as well. */
    onUp: (isUp: boolean) => void
    onStep: (step: Step) => void
  },
) {
  let line: WebSocket | null = null
  let isUp = false
  let isOver = false
  let failed = 0
  let heardAt = 0
  let next: ReturnType<typeof setTimeout> | undefined
  let ping: ReturnType<typeof setInterval> | undefined
  let answer: ReturnType<typeof setTimeout> | undefined

  const setUp = (now: boolean) => {
    if (isUp === now) return
    isUp = now
    onUp(now)
  }
  const drop = () => {
    clearTimeout(next)
    clearInterval(ping)
    clearTimeout(answer)
    const old = line
    line = null
    old?.close()
    setUp(false)
  }
  const lost = () => {
    drop()
    if (isOver) return
    const wait = Math.min(FIRST_WAIT_MS * 2 ** failed++, LONGEST_WAIT_MS)
    // Not both of them at the same moment.
    next = setTimeout(connect, wait * (0.75 + Math.random() / 2))
  }
  function connect() {
    const signedIn = token()
    if (!signedIn) return lost()
    const mine = new WebSocket(url, [PROTOCOL, signedIn])
    line = mine
    answer = setTimeout(lost, CONNECTS_WITHIN_MS)
    mine.onopen = () => {
      clearTimeout(answer)
      ping = setInterval(() => {
        const askedAt = Date.now()
        mine.send(PING)
        clearTimeout(answer)
        answer = setTimeout(() => {
          if (heardAt < askedAt) lost()
        }, ANSWERS_WITHIN_MS)
      }, PING_EVERY_MS)
    }
    mine.onmessage = ({ data }) => {
      if (mine !== line) return
      heardAt = Date.now()
      if (data === PONG) {
        failed = 0
        return
      }
      let said: { here?: boolean }
      try {
        said = JSON.parse(data)
      } catch {
        return
      }
      if (typeof said?.here === 'boolean') return setUp(said.here)
      const step = readStep(said)
      if (step && isUp) onStep(step)
    }
    mine.onclose = () => {
      if (mine === line) lost()
    }
  }
  connect()

  return {
    isUp: () => isUp,
    tell(step: Step) {
      line?.send(JSON.stringify(step))
    },
    close() {
      isOver = true
      drop()
    },
  }
}
