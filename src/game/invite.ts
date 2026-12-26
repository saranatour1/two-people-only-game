export const spacedCode = (code: string) =>
  code.match(/.{1,4}/g)?.join('-') ?? code

export const inviteLink = (code: string) =>
  `${window.location.origin}/?join=${spacedCode(code)}`

export const codeFrom = (pasted: string) =>
  /[?&]join=([\w-]+)/.exec(pasted)?.[1] ?? pasted.trim()

const relative = new Intl.RelativeTimeFormat('en')
const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS

export function stopsWorking(expiresAt: number, now: number) {
  const left = expiresAt - now
  return `It stops working ${
    left < 2 * HOUR_MS
      ? relative.format(Math.max(1, Math.floor(left / MINUTE_MS)), 'minute')
      : relative.format(Math.floor((left + MINUTE_MS) / HOUR_MS), 'hour')
  }`
}
