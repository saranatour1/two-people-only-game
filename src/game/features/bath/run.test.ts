import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RACES_FOR_MS } from '../../../../convex/lib/bath.ts'
import { FLAT_EITHER_WAY, FLAT_LEVEL } from '../../world/levels.ts'
import { isFree } from '../../world/path.ts'
import { petRadius } from '../../world/pet-places.ts'
import { HELPER, HIDEOUTS, WASHER_STANDS } from './places.ts'
import { trackOf } from './run.ts'

const SEEDS = Array.from({ length: 25 }, (_, i) => i * 7919 + 3)

test('it is in its corner before the panic is over, wherever it ran', () => {
  for (const climbs of [true, false])
    for (const seed of SEEDS) {
      const { seconds, end, at } = trackOf(seed, climbs, FLAT_LEVEL)
      assert.ok(seconds <= RACES_FOR_MS / 1_000 + 0.01, `${seconds}`)
      // Long enough to be seen.
      assert.ok(seconds > RACES_FOR_MS / 2_000, `${seconds}`)
      const { x, z, y, runs } = at(seconds + 1)
      assert.deepEqual([x, z, y, runs], [end.x, end.z, 0, false])
    }
})

test('it runs round the furniture or over it, and never through it', () => {
  for (const climbs of [true, false])
    for (const seed of SEEDS) {
      const track = trackOf(seed, climbs, FLAT_LEVEL)
      for (let now = 0.4; now < track.seconds; now += 0.1) {
        const spot = track.at(now)
        if (spot.y > 0.001) continue
        assert.ok(
          isFree(FLAT_LEVEL, spot, petRadius(climbs) - 0.03),
          `${climbs} ${seed} ${now} ${spot.x} ${spot.z}`,
        )
      }
    }
})

test('both of you see it run the same way', () => {
  const [one, other] = [1, 2].map(() => trackOf(42, true, FLAT_LEVEL))
  assert.deepEqual(one.at(5), other.at(5))
  assert.notDeepEqual(one.at(5), trackOf(43, true, FLAT_LEVEL).at(5))
})

test('there is room for you beside the tub, and for it in its corner', () => {
  for (const place of [WASHER_STANDS, HELPER])
    assert.ok(isFree(FLAT_EITHER_WAY, place, 0.24))
  for (const place of HIDEOUTS)
    assert.ok(isFree(FLAT_EITHER_WAY, place, 0.28), JSON.stringify(place))
})
