import { Player, Sender } from '@convex-dev/batched-replay'
import type { PlayerBatch } from '@convex-dev/batched-replay'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { between } from './partner-steps.ts'
import type { Spot } from './partner-steps.ts'
import { PLAY_BEHIND_MS, SEND_EVERY_MS } from './sending.ts'

const here: Spot = { place: 'flat', x: 0, z: 0, turn: 0, carrying: null }

test('stands between two steps', () => {
  const { x, z } = between(here, { ...here, x: 1, z: -2 }, 0.25)
  assert.deepEqual({ x, z }, { x: 0.25, z: -0.5 })
})

test('turns the short way round', () => {
  const { turn } = between({ ...here, turn: 3 }, { ...here, turn: -3 }, 0.5)
  assert.ok(Math.abs(turn - Math.PI) < 0.01, `${turn}`)
})

test('does not glide through a door, or into bed', () => {
  assert.equal(between(here, { ...here, place: 'stairs', x: 1 }, 0.9), here)
  assert.equal(between(here, { ...here, x: 6 }, 0.9), here)
})

test('keeps what they carry and do until the next step', () => {
  const wave = {
    ...here,
    x: 1,
    carrying: 'box',
    gesture: { id: 'wave', count: 1 },
  }
  const now = between(here, wave, 0.9)
  assert.equal(now.carrying, null)
  assert.equal(now.gesture, undefined)
})

/** A walk of two seconds, sent as the game does, over a line that takes 60 ms. */
test('plays a walk back whole and in order, and ends where it ended', async () => {
  let now = 0
  const arriving: Array<{ at: number; batch: PlayerBatch<Spot> }> = []
  const sender = new Sender<Spot>({
    now: () => now,
    // Sent by hand below, because time is made up here.
    flushMs: 1_000_000,
    send: async ({ samples, duration }) => {
      const seq = arriving.length
      const batch = {
        _id: `${seq}`,
        _creationTime: now + 30,
        seq,
        start: now + 30 - duration,
        end: now + 30,
        samples,
      }
      arriving.push({ at: now + 60, batch })
    },
  })
  const player = new Player<Spot>({
    interpolate: between,
    delayMs: PLAY_BEHIND_MS,
    now: () => now,
  })
  player.ingest('them', [])
  const seen: number[] = []
  const got: Array<PlayerBatch<Spot>> = []
  for (; now <= 4_000; now += 20) {
    if (now % 100 === 0 && now <= 2_000) sender.push({ ...here, x: now / 1000 })
    if (now % SEND_EVERY_MS === 0) await sender.flush()
    const next = arriving
      .filter(({ at }) => at <= now)
      .map(({ batch }) => batch)
    if (next.length > got.length) {
      got.push(...next.slice(got.length))
      player.ingest('them', got.slice(-3))
    }
    player.tick()
    const spot = player.value('them')
    if (spot) seen.push(spot.x)
  }
  sender.dispose()
  assert.ok(arriving.length <= 8, `${arriving.length} batches`)
  assert.equal(seen.at(-1), 2)
  for (const [i, x] of seen.entries()) {
    const step = x - (seen[i - 1] ?? x)
    assert.ok(step >= 0 && step < 0.1, `from ${seen[i - 1]} to ${x}`)
  }
})
