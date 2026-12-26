import { petPlace } from './lib/pet'
import { homeQuery, homeView } from './lib/homeView'

export const view = homeView(['petAt'], (home) => {
  return petPlace(home)
})
export const place = homeQuery(view)
