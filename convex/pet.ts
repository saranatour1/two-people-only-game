import { petPlace } from './lib/pet'
import { petPlaceValidator } from './schema'
import { homeQuery, homeView } from './lib/homeView'

/** Where the pet of your flat is. Never reads `users`, like players.current. */
export const view = homeView({
  returns: petPlaceValidator,
  of: (home) => {
    return petPlace(home)
  },
})
export const place = homeQuery(view)
