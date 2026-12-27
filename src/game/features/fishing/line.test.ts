import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WATERS } from '../../../../convex/lib/fishing.ts'
import type { Catch, TackleId } from '../../../../convex/lib/fishing.ts'
import { skyAt } from '../../../../convex/lib/weather.ts'
import type { Sky } from '../../../../convex/lib/weather.ts'
import { again, goOn, isNibble, newLine, press, release } from './line.ts'
import type { Line } from './line.ts'

const FRAME = 1 / 60
const [place] = WATERS
const JULY = Date.UTC(2026, 6, 23)
const thrown = (now = JULY) => ({
  by: 'anna',
  water: place.id,
  place,
  now,
})
const until = (line: Line, isDone: () => boolean, most = 120) => {
  let time = 0
  while (!isDone() && time < most) {
    goOn(line, FRAME)
    time += FRAME
  }
  return time
}
function hooked(
  caught: Catch,
  random = () => 0.5,
  tackle: Array<TackleId> = [],
  late = 0,
  at = JULY,
) {
  const line = newLine(tackle)
  press(line)
  until(line, () => line.phase.is === 'swing' && line.phase.power > 0.8)
  release(line, thrown(at), random)
  line.caught = caught
  until(line, () => line.phase.is === 'bite')
  if (late) goOn(line, late)
  press(line)
  return line
}
function landing(caught: Catch, tackle: Array<TackleId> = [], late = 0) {
  let time = 0
  for (let round = 0; round < 20; round++)
    time += play(hooked(caught, () => round / 20, tackle, late)) / 20
  return time
}
function play(line: Line, careful = 0.75) {
  let time = 0
  while (line.phase.is === 'fight' && time < 120) {
    const { strain } = line.phase
    if (strain > careful) line.held = false
    if (strain < 0.25) line.held = true
    goOn(line, FRAME)
    time += FRAME
  }
  return time
}

test('holding longer casts further, and too long casts short again', () => {
  const powers = [0.2, 0.5, 0.95, 1.6].map((seconds) => {
    const line = newLine()
    press(line)
    for (let time = 0; time < seconds; time += FRAME) goOn(line, FRAME)
    release(line, thrown(), Math.random)
    return line.cast!.power
  })
  assert.ok(powers[0] < powers[1] && powers[1] < powers[2])
  assert.ok(powers[3] < powers[2])
})

test('something bites within a quarter of a minute, after a warning or two', () => {
  for (let round = 0; round < 200; round++) {
    const line = newLine()
    press(line)
    release(line, thrown(JULY + round), Math.random)
    assert.ok(until(line, () => line.phase.is === 'bite') < 15)
    for (const at of line.nibbles) assert.ok(at + 1 < line.bites)
  }
})

test('pressing too soon scares it, and too late as well', () => {
  const early = newLine()
  press(early)
  release(early, thrown(), () => 0.5)
  until(early, () => early.phase.is === 'wait')
  press(early)
  assert.equal(early.phase.is, 'ready')
  assert.equal(early.miss, 'early')

  const fooled = newLine()
  press(fooled)
  release(fooled, thrown(), () => 0.5)
  until(
    fooled,
    () => fooled.phase.is === 'wait' && isNibble(fooled, fooled.phase.time),
  )
  press(fooled)
  assert.equal(fooled.miss, 'nibble')

  const late = newLine()
  press(late)
  release(late, thrown(), () => 0.5)
  until(late, () => late.phase.is === 'bite')
  until(late, () => late.phase.is === 'ready')
  assert.equal(late.miss, 'late')
})

test('a small fish comes in at once, and a big one takes a while', () => {
  const small = hooked({ kind: 'minnow', cm: 7 })
  const quick = play(small)
  assert.equal(small.phase.is, 'landed')
  assert.ok(quick < 8, `${quick} s for a minnow`)
  const big = hooked({ kind: 'catfish', cm: 150 })
  const slow = play(big)
  assert.equal(big.phase.is, 'landed')
  assert.ok(slow > 10 && slow < 60, `${slow} s for a catfish`)
})

test('everybody can land anything who watches the line', () => {
  for (const kind of ['roach', 'pike', 'salmon', 'sturgeon', 'carp'] as const)
    for (let round = 0; round < 30; round++) {
      const line = hooked({ kind, cm: 80 }, Math.random)
      play(line)
      assert.equal(line.phase.is, 'landed', `lost a ${kind}: ${line.miss}`)
    }
})

test('pulling all the time snaps the line of a strong one, not of a small one', () => {
  const strong = hooked({ kind: 'pike', cm: 90 })
  until(strong, () => strong.phase.is !== 'fight')
  assert.equal(strong.miss, 'snap')
  const weak = hooked({ kind: 'bleak', cm: 12 })
  until(weak, () => weak.phase.is !== 'fight')
  assert.equal(weak.phase.is, 'landed')
})

test('doing nothing loses it', () => {
  const line = hooked({ kind: 'perch', cm: 20 })
  line.held = false
  until(line, () => line.phase.is !== 'fight')
  assert.equal(line.miss, 'slack')
})

test('after a catch it starts again without casting by itself', () => {
  const line = hooked({ kind: 'bleak', cm: 12 })
  play(line)
  again(line)
  goOn(line, 1)
  assert.equal(line.phase.is, 'ready')
})

test('a perfect strike, a better reel and a better rod all save time', () => {
  const pike = { kind: 'pike', cm: 90 } as const
  const plain = landing(pike, [], 0.8)
  assert.ok(landing(pike) < plain)
  assert.ok(landing(pike, ['reel'], 0.8) < plain)
  assert.ok(landing(pike, ['rod'], 0.8) < plain)
})

test('with worms something bites sooner, and still not at once', () => {
  for (let round = 0; round < 200; round++) {
    const line = newLine(['worms'])
    press(line)
    release(line, thrown(JULY + round), Math.random)
    assert.ok(line.bites >= 1.7 && line.bites <= 6)
    for (const at of line.nibbles) assert.ok(at > 0 && at + 1 < line.bites)
  }
})

test('quick fish change their mind more often than slow ones', () => {
  const turns = (caught: Catch) => {
    const line = hooked(caught)
    let [count, was] = [0, false]
    for (let time = 0; time < 40 && line.phase.is === 'fight'; time += FRAME) {
      line.held = line.phase.strain < 0.5
      line.phase.far = 8
      line.phase.left = 1
      if (line.phase.runs && !was) count++
      was = line.phase.runs
      goOn(line, FRAME)
    }
    return count
  }
  assert.ok(turns({ kind: 'salmon', cm: 80 }) > turns({ kind: 'carp', cm: 60 }))
})

test('a net, a golden rod and a bell each make it easier', () => {
  const pike = { kind: 'pike', cm: 110 } as const
  const lost = (tackle: Array<TackleId>) => {
    let count = 0
    for (let round = 0; round < 40; round++) {
      const line = hooked(pike, () => round / 40, tackle)
      play(line, 0.97)
      if (line.miss === 'snap') count++
    }
    return count
  }
  assert.ok(lost(['gold']) <= lost(['rod']))
  assert.ok(landing(pike, ['net']) <= landing(pike))
  assert.ok(landing(pike, ['gold']) < landing(pike, ['rod']))
  const line = newLine(['bell'])
  press(line)
  until(line, () => line.phase.is === 'swing' && line.phase.power > 0.8)
  release(line, thrown(), () => 0.5)
  line.caught = pike
  until(line, () => line.phase.is === 'bite')
  assert.ok(line.phase.is === 'bite' && line.phase.left > 1.5)
})

test('warm hands make a perfect strike easier', () => {
  const isClean = (tackle: Array<TackleId>) => {
    const { phase } = hooked({ kind: 'roach', cm: 20 }, undefined, tackle, 0.65)
    return phase.is === 'fight' && phase.clean
  }
  assert.ok(!isClean([]))
  assert.ok(isClean(['flask']))
})

test('a circle hook holds longer on a loose line', () => {
  const loose = (tackle: Array<TackleId>) => {
    const line = hooked({ kind: 'roach', cm: 20 }, undefined, tackle)
    line.held = false
    return until(line, () => line.phase.is !== 'fight')
  }
  assert.ok(loose(['hook']) > loose([]) + 1.5)
})

const JANUARY = Date.UTC(2027, 0, 23)
const APRIL = Date.UTC(2027, 3, 23)
const waits = (from: number, sky: Sky) => {
  let [sum, count] = [0, 0]
  for (let at = from; count < 200; at += 60_000) {
    if (skyAt(at) !== sky) continue
    const line = newLine()
    press(line)
    release(line, thrown(at), () => count / 200)
    sum += line.bites
    count++
  }
  return sum / count
}

test('something bites sooner in spring and in the rain, and later in winter', () => {
  const summer = waits(JULY, 'clear')
  assert.ok(waits(APRIL, 'clear') < summer - 1)
  assert.ok(waits(JULY, 'rain') < summer - 1)
  assert.ok(waits(JANUARY, 'clear') > summer + 0.5)
  assert.ok(waits(APRIL, 'rain') > 3.5)
})

test('fish pull harder in summer than in winter, and can be landed in both', () => {
  const pike = { kind: 'pike', cm: 90 } as const
  const time = (at: number) => {
    let sum = 0
    for (let round = 0; round < 20; round++) {
      const line = hooked(pike, () => round / 20, [], 0.8, at)
      sum += play(line)
      assert.equal(line.phase.is, 'landed')
    }
    return sum / 20
  }
  assert.ok(time(JULY) > time(JANUARY) + 1)
})
