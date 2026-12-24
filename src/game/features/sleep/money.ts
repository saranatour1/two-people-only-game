const cents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'EUR',
})
export const formatCents = (amount: number) => cents.format(amount / 100)
