import { INVITE_PATH } from './invite.ts'

declare global {
  interface Window {
    databuddy?: {
      track(name: string, about?: Record<string, string>): void
    }
  }
}

export const DATABUDDY = {
  src: 'https://cdn.databuddy.cc/databuddy.js',
  async: true,
  crossOrigin: 'anonymous',
  'data-client-id': '9107e695-5ed4-4b92-9bb1-8698dd21b269',
  'data-track-web-vitals': 'true',
  'data-track-errors': 'true',
  'data-track-outgoing-links': 'true',
  // It describes what was clicked by its label, and ours hold names.
  'data-track-interactions': 'false',
  // Whoever has the code can move in.
  'data-mask-patterns': JSON.stringify([`${INVITE_PATH}*`]),
} as const

// A refused move is no bug, and its text can hold a name.
export const SKIP_REFUSALS = `window.databuddyConfig={beforeSend:e=>e.errorType!=='ConvexError'}`

type Moment =
  | [name: 'signup_completed', about?: undefined]
  | [name: 'pet_adopted', about: { species: 'cat' | 'dog' }]
  | [name: 'flat_joined', about: { via: 'invite' | 'search' }]

export function track(...[name, about]: Moment) {
  try {
    window.databuddy?.track(name, about)
  } catch (error) {
    console.error(error)
  }
}
