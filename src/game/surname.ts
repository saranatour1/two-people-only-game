/**
 * Common German surnames, handed out by building and door. Real usernames stay
 * private, because they are also what people sign in with.
 */
const SURNAMES = [
  'Krüger',
  'Petersen',
  'Lohmann',
  'Behrens',
  'Meyer',
  'Cordes',
  'Witte',
  'Harms',
]
export const surname = (building: number, flat: number) =>
  SURNAMES[(building * 4 + flat) % SURNAMES.length]
