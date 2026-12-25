const INVISIBLE_OR_TURNING_CHARACTERS =
  /[^\P{Cc}\n]|[\u00ad\u061c\u115f\u1160\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0]/gu

export type Checked = { text: string } | { problem: string }

export const withoutInvisible = (text: string) =>
  text.replace(INVISIBLE_OR_TURNING_CHARACTERS, '')

export function checkWords(raw: string, maxLength: number): Checked {
  const text = withoutInvisible(
    raw.replace(/\r\n?/g, '\n').replaceAll('\t', ' '),
  )
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(text))
    return { problem: 'Write something first.' }
  if (text.length > maxLength)
    return { problem: `Shorter. ${maxLength} characters at most.` }
  return { text }
}
