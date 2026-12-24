import { petPlace } from './lib/pet'
import { petPlaceValidator } from './schema'
import { homeQuery, homeView } from './lib/homeView'

export const view = homeView({
  returns: petPlaceValidator,
  of: (home) => {
    return petPlace(home)
  },
})
export const place = homeQuery(view)
