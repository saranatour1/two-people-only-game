import { useRef } from 'react'
import type { MoveId } from '../moves/moves'
import type { Speech } from './folk'

const GESTURE_SECONDS = 2.6

/** The gesture that goes with what somebody just said. */
const answerWith = ({ feels, says }: Speech): MoveId =>
  feels === 'glad'
    ? 'wave'
    : feels === 'cross'
      ? 'argue'
      : says.length % 2
        ? 'shrug'
        : 'no'

/** How long ago they said it, for the gesture to end by itself. */
export function useGesture(speech: Speech | null) {
  const said = useRef({ count: -1, for: 0 })
  return (seconds: number) => {
    if (!speech) return null
    if (said.current.count !== speech.count)
      said.current = { count: speech.count, for: 0 }
    said.current.for += seconds
    return said.current.for < GESTURE_SECONDS
      ? { id: answerWith(speech), count: speech.count }
      : null
  }
}
