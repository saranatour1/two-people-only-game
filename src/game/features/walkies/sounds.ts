import { play } from '../../sounds/play'

/** `volume` goes from 0 to 1. */
export function call(species: string, volume: number) {
  if (volume < 0.02) return
  if (species === 'cat') play('meow', { volume })
  else for (const after of [0, 0.42]) play('bark', { volume, after })
}

/** Two animals do not get along. A cat hisses once it has made itself clear. */
export function growl(species: string) {
  if (species !== 'cat') return play('dog-growl')
  play('growl')
  play('hiss', { after: 1.9 })
}
