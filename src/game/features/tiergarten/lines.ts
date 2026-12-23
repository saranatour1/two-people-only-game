import type { PenId } from '../../../../convex/lib/tiergarten'

/** What goes through your head on each bench, one after the other. */
export const THOUGHTS: Record<PenId, ReadonlyArray<string>> = {
  deer: [
    'The deer looks at you. You look at the deer. Nobody needs anything.',
    'Those antlers grow back every year. Your phone charger just gets lost.',
    'One of them chews on nothing. You respect that.',
  ],
  bear: [
    'The bear sat down too. Great minds.',
    'It weighs 300 kilos and nobody tells it to do more sport.',
    'The bear has no appointments today. You could check yours later.',
  ],
  boar: [
    'The wild boar digs a hole. It is a good hole.',
    'Mud is only dirty if you think about it.',
    'One of them grunts. That sums up the week.',
  ],
  alpaca: [
    'The alpaca has better hair than anyone in Soltau.',
    'It chews to the left. Now to the right. This is going well.',
    'It could spit. It decided against it. That is love.',
  ],
  meerkat: [
    'One meerkat keeps watch, so you do not have to.',
    'All of them look left. You look left too. Nothing.',
    'They stand up straight. You do not. It is your break.',
  ],
  owl: [
    'The owl turned its head and saw everything you did this week.',
    'It says nothing. It knows, though.',
    'It is awake at the wrong time of day. You know the feeling.',
  ],
  pond: [
    'The ducks go round and round. Nobody is in a hurry.',
    'The otter sniffs the same stone again. Still good.',
    'The swan is very beautiful and very rude. Stay on the bench.',
  ],
}

export const ALONE = [
  'One minute on the bench. Your shoulders came down a little.',
  'Two minutes. You forgot what you were worried about.',
  'Three minutes. You are completely relaxed.',
] as const
export const TOGETHER = [
  'One minute side by side. Nobody has to say anything.',
  'Two minutes. Your heads are almost touching.',
  'Three minutes together. Whatever it was, it can wait.',
] as const
