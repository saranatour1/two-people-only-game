import type { needs as rows } from '../rows/needs.ts'
import type { Needs } from '../things.ts'
import { definePart } from './part.ts'

const rowOf = ({ level, at }: Needs['food']) => ({ level, measuredAt: at })
const needFrom = (row: { level: number; measuredAt: number } | undefined) => ({
  level: row?.level ?? 0,
  at: row?.measuredAt ?? 0,
})

export const needs = definePart<Needs, typeof rows>({
  toRows: ({ food, fun }) => ({ food: rowOf(food), fun: rowOf(fun) }),
  fromRows: ({ food: [food], fun: [fun] }) => ({
    food: needFrom(food),
    fun: needFrom(fun),
  }),
})
