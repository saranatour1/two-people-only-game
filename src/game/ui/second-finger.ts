/** While a thumb is on the stick, a phone sends no click for the finger that taps a button. */
export function clickForSecondFinger({
  isPrimary,
  target,
}: Pick<PointerEvent, 'isPrimary' | 'target'>) {
  if (isPrimary) return
  ;(target as Element)
    .closest('button')
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}
