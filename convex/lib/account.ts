/** What a diary calls somebody who has deleted their account. */
export const DELETED_PLAYER_NAME = 'Someone'

const escaped = (name: string) => name.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')

/** The same line without a name. Longer names that contain it stay. */
export function withoutName(text: string, name: string): string {
  const letter = '[\\p{L}\\p{N}]'
  const whole = new RegExp(`(?<!${letter})${escaped(name)}(?!${letter})`, 'gu')
  return text.replace(whole, DELETED_PLAYER_NAME)
}

/**
 * The same for all that a flat stores, however deep: lines are in fields called
 * `text`, and `by` can say who took a photo. Returns the very same value when
 * the name is nowhere in it.
 */
export function forgetName<T>(value: T, name: string): T {
  if (Array.isArray(value)) {
    const items = value.map((item) => forgetName(item, name))
    return items.some((item, at) => item !== value[at]) ? (items as T) : value
  }
  if (typeof value !== 'object' || value === null) return value
  let hasChanged = false
  const after = Object.fromEntries(
    Object.entries(value).map(([key, before]) => {
      const now =
        key === 'text' && typeof before === 'string'
          ? withoutName(before, name)
          : key === 'by' && before === name
            ? DELETED_PLAYER_NAME
            : forgetName(before, name)
      hasChanged ||= now !== before
      return [key, now]
    }),
  )
  return hasChanged ? (after as T) : value
}
