const cents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
})
/** Pfand is the only money in the game that counts cents. */
export const formatCents = (amount: number) => cents.format(amount / 100)
