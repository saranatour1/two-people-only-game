import { petPlace } from '../lib/pet'
import { homeView } from '../lib/homeView'

export const view = homeView(['petAt'], (home) => {
  return petPlace(home)
})
