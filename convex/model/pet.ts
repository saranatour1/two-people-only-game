import { petPlace } from '../lib/pet'
import { homeQuery, homeView } from '../lib/homeView'

export const view = homeView((home) => {
  return petPlace(home)
})
const place = homeQuery(view)

export const petApi = { place }
