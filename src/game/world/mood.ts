import { useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import type { WishKind } from '../../../convex/lib/favourite'
import type { Bond } from '../features/care/hand'
import type { House } from '../types'
import {
  BowlIcon,
  BoxIcon,
  CheckIcon,
  CrossIcon,
  HandIcon,
  HeartIcon,
  PlayIcon,
} from '../ui/icons'

export type Mood =
  | 'loved'
  | 'ate'
  | 'refused'
  | 'played'
  | 'atToys'
  | 'box'
  | 'hungry'
  | 'bored'
  | 'content'

type Thought = { means: string; Icon: ComponentType<{ className?: string }> }

const THOUGHTS: Record<Exclude<Mood, 'content'>, Thought> = {
  loved: { means: 'loves it', Icon: HeartIcon },
  ate: { means: 'will eat it', Icon: CheckIcon },
  refused: { means: 'refuses it', Icon: CrossIcon },
  played: { means: 'loves this toy', Icon: HeartIcon },
  atToys: { means: 'loves this toy', Icon: HeartIcon },
  box: { means: 'loves the box', Icon: BoxIcon },
  hungry: { means: 'is hungry', Icon: BowlIcon },
  bored: { means: 'is bored', Icon: PlayIcon },
}

const WISHES: Record<WishKind, Thought> = {
  food: { means: 'wants something to eat', Icon: BowlIcon },
  play: { means: 'wants to play', Icon: PlayIcon },
  stroke: { means: 'wants to be stroked', Icon: HandIcon },
}

const REACTION_MS = 7_000
export const SHORT_MOODS: ReadonlyArray<Mood> = [
  'loved',
  'ate',
  'refused',
  'played',
  'atToys',
  'box',
]
export function useMood({
  lastReaction,
  hungry,
  bored,
}: Pick<House, 'lastReaction'> & { hungry: boolean; bored: boolean }): Mood {
  const [seenAt] = useState(lastReaction?.at)
  const [finishedAt, setFinishedAt] = useState(lastReaction?.at)
  const at = lastReaction?.at
  useEffect(() => {
    if (at === undefined || at === seenAt) return
    const timer = setTimeout(() => setFinishedAt(at), REACTION_MS)
    return () => clearTimeout(timer)
  }, [at, seenAt])

  if (lastReaction && lastReaction.at !== finishedAt)
    return lastReaction.atToys ? 'atToys' : lastReaction.kind
  if (hungry) return 'hungry'
  if (bored) return 'bored'
  return 'content'
}

export const isPlaying = (mood: Mood) => mood === 'played' || mood === 'atToys'

export function thought(
  mood: Mood,
  bond: Bond,
  wish: WishKind | null,
  species: string,
) {
  if (mood !== 'content' && SHORT_MOODS.includes(mood)) return THOUGHTS[mood]
  if (bond === 'loves' || bond === 'likes')
    return { means: species === 'cat' ? 'purrs' : 'loves you', Icon: HeartIcon }
  if (bond === 'hates') return { means: 'hates that', Icon: CrossIcon }
  if (bond === 'cross')
    return { means: 'wants to be left alone', Icon: CrossIcon }
  if (wish && mood !== 'hungry') return WISHES[wish]
  return mood === 'content' ? null : THOUGHTS[mood]
}
