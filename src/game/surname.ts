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
