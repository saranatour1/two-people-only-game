import { play } from '../../sounds/play'

export function call(species: string, volume: number) {
  if (volume < 0.02) return
  if (species === 'cat') play('meow', { volume })
  else for (const after of [0, 0.42]) play('bark', { volume, after })
}

export function growl(species: string) {
  if (species !== 'cat') return play('dog-growl')
  play('growl')
  play('hiss', { after: 1.9 })
}
