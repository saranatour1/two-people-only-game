import { petPlace } from '../lib/pet'
import { homeView } from '../lib/homeView'

export const view = homeView((home) => {
  return petPlace(home)
})
