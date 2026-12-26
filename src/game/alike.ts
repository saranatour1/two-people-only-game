import { isValidElement, useRef } from 'react'

const isPlain = (value: object) => {
  const kind = Object.getPrototypeOf(value)
  return kind === Object.prototype || kind === null
}

export function isAlike(before: unknown, after: unknown): boolean {
  if (Object.is(before, after)) return true
  if (
    typeof before !== 'object' ||
    typeof after !== 'object' ||
    before === null ||
    after === null
  )
    return false
  if (Array.isArray(before))
    return (
      Array.isArray(after) &&
      before.length === after.length &&
      before.every((one, index) => isAlike(one, after[index]))
    )
  if (isValidElement(before))
    return (
      isValidElement(after) &&
      before.type === after.type &&
      before.key === after.key &&
      isAlike(before.props, after.props)
    )
  if (!isPlain(before) || !isPlain(after) || isValidElement(after)) return false
  const names = Object.keys(before)
  return (
    names.length === Object.keys(after).length &&
    names.every(
      (name) =>
        Object.hasOwn(after, name) &&
        isAlike(
          before[name as keyof typeof before],
          after[name as keyof typeof after],
        ),
    )
  )
}

export function useAlike<Value>(value: Value): Value {
  const kept = useRef(value)
  if (!isAlike(kept.current, value)) kept.current = value
  return kept.current
}
