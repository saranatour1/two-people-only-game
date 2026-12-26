import { TRAIN_LENGTH, onTrack, trainFront } from '../death/railway.ts'

const DANCES: ReadonlyArray<string> = ['dance', 'groove']
export const isDancing = (move: string | undefined) =>
  move !== undefined && DANCES.includes(move)

const DRIVER_SEES_WITHIN_M = 60
export function isTrainNear({ x, z }: { x: number; z: number }, now: number) {
  const front = trainFront(now)
  if (front === null) return false
  return [0, 0.5, 1].some((share) => {
    const part = onTrack(front - TRAIN_LENGTH * share)
    return Math.hypot(part.x - x, part.z - z) < DRIVER_SEES_WITHIN_M
  })
}

const LANGUAGES: Readonly<Partial<Record<string, RegExp>>> = {
  cat: /^(m+[ei]+a*o+w+|m+i+a+u+|m+e+w+)$/,
  dog: /^(w+o+f+|w+u+f+|w+a+u+|b+a+r+k+)$/,
}
export function isInAnimal(message: string, species: string) {
  const words = message.toLowerCase().match(/\p{L}+/gu)
  return words?.every((word) => LANGUAGES[species]?.test(word)) ?? false
}
