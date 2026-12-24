import { PING, PONG, PROOF_LASTS_MS, PROTOCOL } from './relay-words.ts'
import type { Step } from './steps.ts'

const PING_EVERY_MS = 30_000
const ANSWERS_WITHIN_MS = 5_000
const CONNECTS_WITHIN_MS = 10_000
const FIRST_WAIT_MS = 2_000
const LONGEST_WAIT_MS = 5 * 60_000
const RENEW_AFTER_MS = PROOF_LASTS_MS - 10 * 60_000
const RENEW_LATER_MS = 60_000

const isNumber = (value: unknown) => Number.isFinite(value)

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

export function openRelay(
  url: string,
  {
    token,
    onStep,
  }: {
    token: () => string | null
    onStep: (step: Step) => void
  },
) {
  let line: WebSocket | null = null
  let isUp = false
  let needsIt = false
  let partnerNeedsIt = false
  let isOver = false
  let failed = 0
  let heardAt = 0
  let next: ReturnType<typeof setTimeout> | undefined
  let ping: ReturnType<typeof setInterval> | undefined
  let answer: ReturnType<typeof setTimeout> | undefined
  let renewal: ReturnType<typeof setTimeout> | undefined

  const tellNeeds = () => line?.send(JSON.stringify({ needs: needsIt }))
  const setUp = (now: boolean) => {
    isUp = now
    if (!now) partnerNeedsIt = false
    else if (needsIt) tellNeeds()
  }
  const drop = () => {
    clearTimeout(next)
    clearInterval(ping)
    clearTimeout(answer)
    clearTimeout(renewal)
    const old = line
    line = null
    old?.close()
    setUp(false)
  }
  const lost = () => {
    drop()
    if (isOver) return
    const wait = Math.min(FIRST_WAIT_MS * 2 ** failed++, LONGEST_WAIT_MS)
    next = setTimeout(connect, wait * (0.75 + Math.random() / 2))
  }
  const renew = () => {
    if (needsIt || partnerNeedsIt) {
      renewal = setTimeout(renew, RENEW_LATER_MS)
      return
    }
    drop()
    connect()
  }
  function connect() {
    const signedIn = token()
    if (!signedIn) return lost()
    const mine = new WebSocket(url, [PROTOCOL, signedIn])
    line = mine
    answer = setTimeout(lost, CONNECTS_WITHIN_MS)
    mine.onopen = () => {
      clearTimeout(answer)
      renewal = setTimeout(renew, RENEW_AFTER_MS)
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
      let said: { here?: boolean; needs?: boolean }
      try {
        said = JSON.parse(data)
      } catch {
        return
      }
      if (typeof said?.here === 'boolean') return setUp(said.here)
      if (typeof said?.needs === 'boolean') {
        partnerNeedsIt = said.needs
        return
      }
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
    isNeeded: () => needsIt || partnerNeedsIt,
    setNeeds(now: boolean) {
      if (needsIt === now) return
      needsIt = now
      if (isUp) tellNeeds()
    },
    tell(step: Step) {
      line?.send(JSON.stringify(step))
    },
    close() {
      isOver = true
      drop()
    },
  }
}
