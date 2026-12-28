import { isExpired } from '../../convex/lib/joinCode.ts'

export const spacedCode = (code: string) =>
  code.match(/.{1,4}/g)?.join('-') ?? code

export const INVITE_PATH = '/join/'

export const inviteLink = (code: string) =>
  `${window.location.origin}${INVITE_PATH}${spacedCode(code)}`

export const codeFrom = (pasted: string) =>
  /(?:[?&]join=|\/join\/)([\w-]+)/.exec(pasted)?.[1] ?? pasted.trim()

export type Invite =
  | {
      status: 'open'
      expiresAt: number
      petName: string
      hostName: string
      look: string
    }
  | { status: 'expired' | 'yours' | 'full' | 'missing' }

export const inviteAt = (
  invite: Invite | undefined,
  now: number,
): Invite | undefined =>
  invite?.status === 'open' && isExpired(invite.expiresAt, now)
    ? { status: 'expired' }
    : invite

const NO_ENTRY = {
  expired: 'That invite has expired',
  yours: 'You already live there',
  full: 'Two people already live there',
  missing: 'That invite does not work',
}

export const inviteTitle = (invite: Invite) =>
  invite.status === 'open'
    ? `${invite.hostName} and ${invite.petName} are waiting`
    : NO_ENTRY[invite.status]

export const inviteAbout = (invite: Invite) =>
  invite.status === 'open'
    ? `Live with them. Every evening ${invite.petName} picks one lap: yours or ${invite.hostName}’s.`
    : 'Ask for a new link, or adopt a pet of your own.'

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
