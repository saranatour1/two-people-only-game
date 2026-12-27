import type { House, Landing } from './types'

type Address = Pick<House, 'building' | 'flat' | 'boxOnMat'>

/** Your own door is always there, also while the server has not told the rest of the landing. */
export function landingOf(
  told: Landing | null | undefined,
  { building, flat, boxOnMat }: Address,
): Landing {
  if (told) return told
  const myFlat = flat ?? 0
  return {
    building: building ?? 1,
    myFlat,
    flats: [{ flat: myFlat, lit: true, boxOnMat }],
  }
}
