import type { Job, Way } from '../../../../convex/lib/settle'

export const WAY_NAMES: Record<Way, string> = {
  hands: 'Rock paper scissors',
  coin: 'Toss a coin',
  dice: 'Roll the dice',
  guess: 'Pick a hand',
}

/** What a player can pick, for the buttons and for screen readers. */
export const PICK_NAMES: Record<string, string> = {
  rock: 'Rock',
  paper: 'Paper',
  scissors: 'Scissors',
  heads: 'Heads',
  tails: 'Tails',
  roll: 'Roll',
  left: 'Left',
  right: 'Right',
}

export function question(job: Job, petName: string): string {
  switch (job) {
    case 'feed':
      return `Who feeds ${petName}?`
    case 'bath':
      return `Who bathes ${petName}?`
    case 'cook':
      return 'Who cooks?'
    case 'dishes':
      return 'Who washes up?'
    case 'trash':
      return 'Who takes the trash out?'
  }
}

/** The answer to it. `name` is null for yourself. */
export function answer(job: Job, petName: string, name: string | null): string {
  const does = (you: string, they: string, rest = '') =>
    `${name ?? 'You'} ${name === null ? you : they}${rest}.`
  switch (job) {
    case 'feed':
      return does('feed', 'feeds', ` ${petName}`)
    case 'bath':
      return does('bathe', 'bathes', ` ${petName}`)
    case 'cook':
      return does('cook', 'cooks')
    case 'dishes':
      return does('wash up', 'washes up')
    case 'trash':
      return does('take', 'takes', ' the trash out')
  }
}

/** What there is to do in a round, under its question. */
export function hint(way: Way, mine: boolean, name: string): string {
  switch (way) {
    case 'hands':
      return 'Rock, paper or scissors?'
    case 'coin':
      return mine ? `You toss, ${name} calls it` : `${name} tosses, you call it`
    case 'dice':
      return 'The lower number loses'
    case 'guess':
      return mine
        ? 'Which hand do you hide the treat in?'
        : 'Which hand has the treat?'
  }
}
