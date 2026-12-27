import { timeAtHome } from '../../clock.ts'
import { FORMS, daysDue } from '../../../../convex/lib/benefits.ts'
import type { Paper } from '../../../../convex/lib/benefits.ts'
import { GAME_DAY } from '../../../../convex/lib/clock.ts'
import { gameDate } from '../../../../convex/lib/hours.ts'
import { STARTS } from '../friday/time.ts'

export const dayAt = (at: number) => gameDate(at).toISOString().slice(0, 10)
export const monthOf = (day: string) => day.slice(0, 7)
const noon = (day: string) => new Date(`${day}T12:00:00Z`)

export function daysOf(month: string, later = 0): Array<string> {
  const [year, number] = month.split('-').map(Number)
  const first = Date.UTC(year, number - 1 + later, 1)
  const count = new Date(Date.UTC(year, number + later, 0)).getUTCDate()
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * 86_400_000).toISOString().slice(0, 10),
  )
}

export const weeksOf = (month: string) => {
  const days = daysOf(month)
  return Math.ceil((((noon(days[0]).getUTCDay() + 6) % 7) + days.length) / 7)
}

const weekday = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  timeZone: 'UTC',
})
const month = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  timeZone: 'UTC',
})
const full = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
export const numberOf = (day: string) => String(Number(day.slice(8)))
export const weekdayName = (day: string) => weekday.format(noon(day))
export const monthName = (day: string) => month.format(noon(day))
export const fullName = (day: string) => full.format(noon(day))
export const isSunday = (day: string) => noon(day).getUTCDay() === 0
export const isFriday = (day: string) => noon(day).getUTCDay() === 5

export type Coming = {
  tax: { what: 'form' | 'bill'; at: number } | null
  papers: Partial<Record<string, Paper>>
}
export type Notes = ReadonlyMap<string, ReadonlyArray<string>>

export function notesFrom({ tax, papers }: Coming, now: number): Notes {
  const notes = new Map<string, Array<string>>()
  const add = (at: number, text: string) => {
    const day = dayAt(timeAtHome(at))
    notes.set(day, [...(notes.get(day) ?? []), text])
  }
  if (tax)
    add(
      Math.max(now, tax.at),
      tax.what === 'form' ? 'Tax return due' : 'Tax bill due',
    )
  for (const { id, name } of FORMS) {
    const paper = papers[id]
    if (paper?.state !== 'granted' || !paper.nextAt || !paper.endsAt) continue
    const { nextAt, endsAt } = paper
    if (daysDue(paper, now)) add(now, `${name} to collect`)
    for (let at = nextAt; at < endsAt; at += GAME_DAY)
      if (at > now && dayAt(timeAtHome(at)) !== dayAt(timeAtHome(now)))
        add(at, `${name} arrives`)
    if (endsAt > now) add(endsAt, `${name} ends, apply again`)
  }
  return notes
}

export const notesOn = (notes: Notes, day: string): ReadonlyArray<string> => [
  ...(notes.get(day) ?? []),
  ...(isFriday(day) ? [`Friday beer at ${STARTS}`] : []),
  ...(isSunday(day) ? ['Shops and offices closed'] : []),
]
