import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seatAt } from '../../world/seats.ts'
import { SEATS } from './seats.ts'
import { bumps } from './solid.ts'

test('you can get up from every bench, and every seat is its own', () => {
  assert.ok(SEATS.length > 20)
  for (const seat of SEATS) {
    assert.equal(seatAt(SEATS, 'town', seat)?.id, seat.id)
    for (const at of seat.leave) assert.ok(!bumps(at, 0.25), seat.id)
  }
})
