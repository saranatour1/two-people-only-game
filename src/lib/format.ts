const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const signedMoney = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
})
const count = new Intl.NumberFormat('en-US')
const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' })
const stamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export const formatMoney = (dollars: number) => money.format(dollars)
export const formatSignedMoney = (dollars: number) =>
  signedMoney.format(dollars)
export const formatCount = (value: number) => count.format(value)
export const formatClock = (time: number) => clock.format(time)
export const formatStamp = (time: number) => stamp.format(time)
