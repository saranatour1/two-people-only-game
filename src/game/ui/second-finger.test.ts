import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clickForSecondFinger } from './second-finger.ts'

class Click extends Event {
  detail: number
  constructor(type: string, { detail = 0, ...more }: MouseEventInit) {
    super(type, more)
    this.detail = detail
  }
}
globalThis.MouseEvent = Click as unknown as typeof MouseEvent

function tapped(isPrimary: boolean, isOnButton = true) {
  const clicks: Array<number> = []
  const button = new EventTarget()
  button.addEventListener('click', (event) =>
    clicks.push((event as MouseEvent).detail),
  )
  const label = { closest: () => (isOnButton ? button : null) }
  clickForSecondFinger({
    isPrimary,
    target: label as unknown as EventTarget,
  })
  return clicks
}

test('a finger beside the thumb on the stick presses a button once', () => {
  assert.deepEqual(tapped(false), [1])
})

test('a lone finger is left to the click the phone sends itself', () => {
  assert.deepEqual(tapped(true), [])
})

test('a second finger beside the buttons presses nothing', () => {
  assert.deepEqual(tapped(false, false), [])
})
