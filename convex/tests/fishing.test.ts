import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenericId } from 'convex/values'
import { GAME_DAY, GAME_HOUR } from '../lib/clock.ts'
import { skyAt } from '../lib/weather.ts'
import type { Sky } from '../lib/weather.ts'
import {
  CATCHES,
  EXAM,
  LICENCE_FEE,
  TASKS,
  TASK_IDS,
  UNLOCKS,
  UNLOCK_IDS,
  bitesWellAt,
  bucketHolds,
  missingFor,
  payFor,
  unlockTackle,
  WARDEN,
  caughtByWarden,
  findWater,
  isAllowed,
  onlyLastTaskLeft,
  payDoneTasks,
  wardenAt,
  wrongAnswer,
  CATCH_IDS,
  TRASH_FOR_CLEANER_RIVER,
  FISH_IDS,
  JUNK_IDS,
  WATERS,
  catchOf,
  riverCleanness,
  gramsOf,
  isBelievable,
  isDark,
  isEquipped,
  kindOf,
  mealOf,
  outsideAt,
  newsOf,
  petVerdictOn,
  withCatchInBook,
} from '../lib/fishing.ts'
import type { Cast, CatchId, Fishing, WaterId } from '../lib/fishing.ts'
import { VISIT_FROM_POINTS, fineFor, heatOf } from '../lib/police.ts'

const anna = 'anna' as GenericId<'users'>
const ben = 'ben' as GenericId<'users'>

function casts(water: WaterId, hour: number, count: number, power = 0.5) {
  const caught = new Map<CatchId, number>()
  for (let day = 0; day < count; day++) {
    const at = day * GAME_DAY + hour * GAME_HOUR
    const { kind } = catchOf({ by: anna, water, power, at })
    caught.set(kind, (caught.get(kind) ?? 0) + 1)
  }
  return caught
}

test('the same cast always catches the same', () => {
  const cast = { by: anna, power: 0.42, at: 123_456 } as const
  assert.deepEqual(catchOf(cast), catchOf({ ...cast }))
})

test('there are plenty of fish, and each of them can be caught', () => {
  assert.ok(FISH_IDS.length >= 55)
  const seen = new Set<CatchId>()
  for (const { id } of WATERS)
    for (const hour of [12, 23])
      for (const kind of casts(id, hour, 4_000, 0.8).keys()) seen.add(kind)
  assert.ok(!seen.has('heinz'))
  seen.add('heinz')
  assert.deepEqual(
    CATCH_IDS.filter((id) => !seen.has(id)),
    [],
  )
})

test('every catch is as long as its kind gets', () => {
  for (let at = 0; at < 3_000; at++) {
    const { kind, cm } = catchOf({ by: ben, water: 'mill', power: 1, at })
    const [least, most] = CATCHES[kind].cm
    assert.ok(cm >= least && cm <= most, `${cm} cm for a ${kind}`)
  }
})

test('eels come at night, carp live by the mill, salmon far out', () => {
  const by = (id: CatchId, caught: Map<CatchId, number>) => caught.get(id) ?? 0
  const [day, night] = [casts('town', 12, 4_000), casts('town', 23, 4_000)]
  assert.ok(by('eel', night) > 5 * by('eel', day))
  assert.ok(by('carp', casts('mill', 12, 4_000)) > 3 * by('carp', day))
  assert.ok(
    by('salmon', casts('town', 12, 8_000, 1)) >
      by('salmon', casts('town', 12, 8_000, 0)),
  )
})

test('a fly and a clean river bring salmon', () => {
  const salmon = (extra: { fly?: boolean; clean?: number }) => {
    let count = 0
    for (let at = 0; at < 4_000; at++) {
      const cast = { by: anna, water: 'town', power: 0.9, at: at * 7_919 }
      const { kind } = catchOf({ ...cast, water: 'town', ...extra })
      if (kindOf(kind).salmon) count++
    }
    return count
  }
  const plain = salmon({})
  assert.ok(plain > 4_000 * 0.02 && plain < 4_000 * 0.12)
  assert.ok(salmon({ fly: true }) > 1.5 * plain)
  assert.ok(salmon({ clean: 3 }) > 1.5 * plain)
})

test('nobody fishes with a fly they do not have, or in a cleaner river', () => {
  assert.ok(isEquipped({}, {}))
  assert.ok(!isEquipped({ fly: true }, {}))
  assert.ok(isEquipped({ fly: true, clean: 0 }, { tackle: ['fly'] }))
  assert.ok(!isEquipped({ clean: 1 }, {}))
  assert.ok(!isEquipped({ clean: 0.5 }, {}))
})

test('trash is worth something, and cleans the river', () => {
  for (const id of JUNK_IDS) assert.ok(kindOf(id).pays! > 0, id)
  const cans = { count: 9, cm: 11, by: anna }
  assert.equal(riverCleanness({ can: cans }), 0)
  assert.equal(riverCleanness({ can: cans, perch: cans }), 0)
  assert.equal(riverCleanness({ can: cans, boot: { ...cans, count: 1 } }), 1)
  assert.equal(
    riverCleanness({ can: { ...cans, count: 400 } }),
    TRASH_FOR_CLEANER_RIVER.length,
  )
})

test('little of it is junk', () => {
  const caught = [...casts('meadow', 12, 4_000)]
  const junk = caught
    .filter(([id]) => !FISH_IDS.includes(id))
    .reduce((sum, [, count]) => sum + count, 0)
  assert.ok(junk > 0 && junk < 4_000 * 0.15)
})

test('they weigh about what they weigh in a river', () => {
  const between = (kind: CatchId, cm: number, low: number, high: number) => {
    const grams = gramsOf({ kind, cm })
    assert.ok(grams > low && grams < high, `${grams} g for a ${kind}`)
  }
  between('pike', 100, 6_000, 9_000)
  between('carp', 80, 7_500, 11_000)
  between('eel', 70, 450, 800)
  between('perch', 30, 250, 450)
  between('catfish', 180, 32_000, 48_000)
})

test('only a cast that was just made counts, and only once', () => {
  const now = 10_000_000
  const cast = { power: 0.5, at: now - 20_000 }
  assert.ok(isBelievable(cast, undefined, now))
  assert.ok(!isBelievable(cast, cast.at, now))
  assert.ok(!isBelievable({ ...cast, at: now + 60_000 }, undefined, now))
  assert.ok(!isBelievable({ ...cast, at: now - 3_600_000 }, undefined, now))
  assert.ok(!isBelievable({ ...cast, power: 2 }, undefined, now))
  assert.ok(!isBelievable({ ...cast, at: now - 0.5 }, undefined, now))
})

test('the book keeps the longest one and whoever caught it', () => {
  const perch = (cm: number) => ({ kind: 'perch', cm }) as const
  assert.equal(newsOf(undefined, perch(20)), 'first')
  let book = withCatchInBook(undefined, perch(20), anna)
  assert.equal(newsOf(book, perch(20)), null)
  assert.equal(newsOf(book, perch(31)), 'record')
  book = withCatchInBook(book, perch(31), ben)
  book = withCatchInBook(book, perch(12), anna)
  assert.deepEqual(book.perch, { count: 3, cm: 31, by: ben })
})

test('a second verdict on the same fish is still there after the next catch', () => {
  const first = withCatchInBook(undefined, { kind: 'eel', cm: 50 }, anna)
  const tried = { ...first, eel: { ...first.eel, pet: 'refused' as const } }
  const after = withCatchInBook(tried, { kind: 'eel', cm: 60 }, ben)
  assert.equal(after.eel.pet, 'refused')
})

test('every pet is fussy about some fish and mad about others', () => {
  for (const flat of ['one', 'two', 'three']) {
    const all = FISH_IDS.map((id) => petVerdictOn(flat, id))
    assert.deepEqual(
      all,
      FISH_IDS.map((id) => petVerdictOn(flat, id)),
    )
    for (const verdict of ['loved', 'ate', 'refused'] as const)
      assert.ok(all.filter((one) => one === verdict).length >= 3)
  }
})

test('a big fish fills it more than a small one', () => {
  const small = mealOf({ kind: 'minnow', cm: 6 }, 'ate')
  const big = mealOf({ kind: 'pike', cm: 90 }, 'ate')
  assert.ok(small >= 10 && big > small && big < 50)
})

function patrols(water: WaterId, hours = 6) {
  const seen = []
  for (let second = 0; second < hours * 3_600; second++) {
    const now = 1_798_000_000_000 + second * 1_000
    seen.push(wardenAt('flat', findWater(water), now))
  }
  return seen
}

test('the warden walks past every water, and jumps nowhere', () => {
  for (const { id } of WATERS) {
    const seen = patrols(id)
    const rounds = new Set(seen.flatMap((at) => (at?.checks ? [at.round] : [])))
    const share = rounds.size / ((6 * 3_600) / WARDEN.round)
    const expected = id === 'pond' ? WARDEN.comesToPond : WARDEN.comes
    assert.ok(Math.abs(share - expected) < 0.12, `${id}: ${share}`)
    seen.forEach((at, index) => {
      const next = seen[index + 1]
      if (!at || !next || at.round !== next.round) return
      const moved = Math.hypot(next.x - at.x, next.z - at.z)
      assert.ok(moved <= WARDEN.pace + 0.01, `${id}: ${moved} m in a second`)
    })
  }
})

test('everybody has time to pack up when they see him', () => {
  for (const { id } of WATERS) {
    const seen = patrols(id)
    seen.forEach((at, index) => {
      if (!at?.checks || seen[index - 1]?.checks) return
      const early = seen[index - WARDEN.warns]
      assert.ok(early && early.round === at.round && early.until > 0)
    })
  }
})

test('he lets you off once, and looks at you once on every round', () => {
  const there = patrols('town').find((at) => at?.checks)!
  assert.equal(caughtByWarden(there, {}, anna), 'warned')
  assert.equal(caughtByWarden(there, { warned: [anna] }, anna), 'caught')
  assert.equal(caughtByWarden(there, { warned: [ben] }, anna), 'warned')
  const met = { [anna]: there.round }
  assert.equal(caughtByWarden(there, { warned: [anna], met }, anna), null)
  assert.equal(caughtByWarden(null, { warned: [anna] }, anna), null)
  assert.equal(caughtByWarden({ ...there, until: 12 }, {}, anna), null)
})

test('the lakes in the Heide Park hold what lives in still water', () => {
  const share = (water: WaterId, home: WaterId) => {
    let count = 0
    for (const [kind, times] of casts(water, 12, 4_000))
      if (kindOf(kind).home === home) count += times
    return count / 4_000
  }
  assert.ok(share('heide-squid', 'meadow') > 2 * share('town', 'meadow'))
  assert.ok(share('heide-quiet', 'mill') > 2 * share('town', 'mill'))
})

test('a licence is good everywhere but at the pond', () => {
  const licences = [anna]
  assert.ok(isAllowed('town', { licences }, anna))
  assert.ok(!isAllowed('town', { licences }, ben))
  assert.ok(!isAllowed('pond', { licences }, anna))
})

test('every task can be done, and is paid once', () => {
  const page = { count: 1, cm: 100, by: anna, pet: 'loved' as const }
  const book = Object.fromEntries(CATCH_IDS.map((id) => [id, page]))
  book.roach = { ...page, by: ben }
  const { heinz, ...others } = book
  const all: Fishing = { book: others, licences: [anna] }
  const once = payDoneTasks(all)
  assert.deepEqual(
    once.done,
    TASK_IDS.filter((id) => id !== 'heinz'),
  )
  assert.ok(onlyLastTaskLeft(once.fishing))
  assert.deepEqual(payDoneTasks(once.fishing).done, [])
  const last = payDoneTasks({ ...once.fishing, book: { ...others, heinz } })
  assert.deepEqual(last.done, ['heinz'])
  assert.equal(last.pays, TASKS.heinz.pays)
  assert.ok(last.fishing.tackle?.includes('gold'))
  assert.ok(!onlyLastTaskLeft(last.fishing))
  assert.deepEqual(payDoneTasks({}).done, [])
})

test('Old Heinz only bites once everything else is done', () => {
  const cast = { by: anna, water: 'meadow', power: 0.8 } as const
  const count = (ready: boolean, extra: Partial<Cast> = {}) =>
    Array.from({ length: 4_000 }, (_, at) =>
      catchOf({ ...cast, at: at * 7_919, ready, ...extra }),
    ).filter(({ kind }) => kind === 'heinz').length
  assert.equal(count(false), 0)
  assert.equal(count(true, { water: 'heide-squid' }), 0)
  assert.ok(count(true) > 400 && count(true) < 2_000)
  assert.ok(count(true, { map: true, cheese: true }) > 0.9 * count(true))
  assert.ok(!isEquipped({ ready: true }, {}))
})

test('a light on the float brings more of those that bite at night', () => {
  const nightly = (glow: boolean, hour: number) => {
    let count = 0
    for (let day = 0; day < 4_000; day++) {
      const at = day * GAME_DAY + hour * GAME_HOUR
      const cast = { by: anna, water: 'meadow', power: 0.5, at, glow } as const
      if (kindOf(catchOf(cast).kind).night) count++
    }
    return count
  }
  assert.ok(nightly(true, 23) > 1.3 * nightly(false, 23))
  assert.equal(nightly(true, 12), nightly(false, 12))
  assert.ok(!isEquipped({ glow: true }, {}))
})

test('one call brings the police, for the pond too, and a licence costs less than that', () => {
  const heat = heatOf([{ kind: 'fishing', at: 0 }], 1)
  assert.ok(heat >= VISIT_FROM_POINTS)
  assert.ok(heatOf([{ kind: 'poaching', at: 0 }], 1) >= VISIT_FROM_POINTS)
  assert.ok(LICENCE_FEE < fineFor(heat))
})

test('the test for the licence can be passed', () => {
  assert.equal(wrongAnswer(EXAM.map(({ right }) => right)), null)
  assert.equal(wrongAnswer([0, 0, 2]), 1)
  assert.equal(wrongAnswer([]), 0)
})

const pages = (ids: ReadonlyArray<CatchId>, by = anna, cm = 20, count = 1) =>
  Object.fromEntries(ids.map((id) => [id, { count, cm, by }]))

test('every unlock says how much is missing, and can be reached', () => {
  const fish = (count: number): Fishing => ({
    book: pages(['roach'], anna, 20, count),
  })
  assert.deepEqual(missingFor('duck', {}), {
    count: 5,
    of: 'more fish',
    share: 0,
  })
  assert.equal(missingFor('duck', fish(2)).count, 3)
  assert.equal(missingFor('duck', fish(9)).count, 0)
  assert.equal(
    missingFor('magnet', { book: pages(['can'], anna, 11, 14) }).of,
    'more piece of trash',
  )
  assert.equal(missingFor('flask', { book: pages(FISH_IDS) }).count, 5)
  const everything: Fishing = {
    tasks: [...TASK_IDS],
    book: {
      ...pages(FISH_IDS, anna, 60),
      ...pages(FISH_IDS.slice(0, 20), ben, 60),
      ...pages(JUNK_IDS, anna, 10, 5),
    },
  }
  for (const id of UNLOCK_IDS)
    assert.equal(missingFor(id, everything).count, 0, id)
  assert.equal(missingFor('gold', { tasks: ['first'] }).count, 12)
})

test('what is unlocked stays, and is unlocked once', () => {
  const owned: Fishing = { tackle: ['reel', 'gold'] }
  assert.equal(unlockTackle(owned).fishing, owned)
  const { fishing, unlocked } = unlockTackle({
    ...owned,
    book: pages(['roach'], anna, 20, UNLOCKS.bucket.needs),
  })
  assert.deepEqual(unlocked, ['duck', 'bucket'])
  assert.deepEqual(fishing.tackle, ['reel', 'gold', 'duck', 'bucket'])
  assert.deepEqual(unlockTackle(fishing).unlocked, [])
  assert.deepEqual(unlockTackle({ ...fishing, book: {} }).fishing.tackle, [
    ...fishing.tackle!,
  ])
})

test('Old Heinz brings one golden rod', () => {
  const tasks = TASK_IDS.filter((id) => id !== 'heinz')
  const paid = payDoneTasks({ tasks, book: pages(['heinz'], anna, 231) })
  const { tackle } = unlockTackle(paid.fishing).fishing
  assert.equal(tackle?.filter((id) => id === 'gold').length, 1)
})

test('cheese, a map and boilies change what bites', () => {
  const caught = (extra: {
    cheese?: boolean
    map?: boolean
    boilies?: boolean
  }) =>
    Array.from({ length: 4_000 }, (_, day) =>
      catchOf({
        by: anna,
        water: 'mill',
        power: 0.5,
        at: day * GAME_DAY + 12 * GAME_HOUR,
        ...extra,
      }),
    )
  const plain = caught({})
  const nightly = (all: typeof plain) =>
    all.filter(({ kind }) => kindOf(kind).night).length
  const local = (all: typeof plain) =>
    all.filter(({ kind }) => kindOf(kind).home === 'mill').length
  const long = (all: typeof plain) => all.reduce((sum, { cm }) => sum + cm, 0)
  assert.ok(nightly(caught({ cheese: true })) > 3 * nightly(plain))
  assert.ok(local(caught({ map: true })) > 1.2 * local(plain))
  assert.ok(long(caught({ boilies: true })) > 1.1 * long(plain))
  for (const id of ['cheese', 'map', 'boilies'] as const) {
    assert.ok(!isEquipped({ [id]: true }, {}))
    assert.ok(isEquipped({ [id]: true }, { tackle: [id] }))
  }
})

test('a magnet pays more for trash only, and a bigger bucket holds more', () => {
  assert.equal(payFor('can', ['magnet']), payFor('can') + 2)
  assert.equal(payFor('roach', ['magnet']), 0)
  assert.ok(bucketHolds(['bucket']) > bucketHolds())
})

const SEASON_STARTS = {
  winter: Date.UTC(2026, 11, 1),
  spring: Date.UTC(2027, 2, 1),
  summer: Date.UTC(2027, 5, 1),
  autumn: Date.UTC(2027, 8, 1),
}
function catchesIn(
  from: number,
  {
    water = 'town',
    sky,
    days = 85,
  }: Partial<Cast> & { sky?: Sky; days?: number } = {},
  suits = (_: number) => true,
) {
  const all = []
  for (let at = from; at < from + days * 86_400_000; at += 300_017)
    if ((!sky || skyAt(at) === sky) && suits(at))
      all.push(catchOf({ by: anna, water, power: 0.6, at }))
  return all
}
const shareOf = (
  all: ReadonlyArray<{ kind: CatchId }>,
  suits: (id: CatchId) => boolean,
) => all.filter(({ kind }) => suits(kind)).length / all.length

test('fish bite more in their season and under their sky', () => {
  const { winter, spring, summer, autumn } = SEASON_STARTS
  const inSummer = catchesIn(summer, { water: 'mill' })
  const inWinter = catchesIn(winter, { water: 'mill' })
  const inAutumn = catchesIn(autumn)
  const inSpring = catchesIn(spring)
  const isCarp = (id: CatchId) => id === 'carp' || id === 'mirror-carp'
  const isSalmon = (id: CatchId) => kindOf(id).salmon === true
  assert.ok(shareOf(inSummer, isCarp) > 1.5 * shareOf(inWinter, isCarp))
  assert.ok(shareOf(inAutumn, isSalmon) > 1.4 * shareOf(inSpring, isSalmon))

  const hunts = (id: CatchId) => id === 'pike' || id === 'zander'
  const under = (sky: Sky) => catchesIn(summer, { water: 'meadow', sky })
  assert.ok(
    shareOf(under('clouds'), hunts) > 1.5 * shareOf(under('clear'), hunts),
  )
})

test('rain brings night fish out by day', () => {
  const by = (sky: Sky) =>
    catchesIn(
      SEASON_STARTS.summer,
      { water: 'meadow', sky },
      (at) => !isDark(at),
    )
  const isNightFish = (id: CatchId) => kindOf(id).night === true
  assert.ok(
    shareOf(by('rain'), isNightFish) > 3 * shareOf(by('clear'), isNightFish),
  )
})

test('bigger fish bite in autumn', () => {
  const long = (from: number) => {
    const roaches = catchesIn(from).filter(({ kind }) => kind === 'roach')
    return roaches.reduce((sum, { cm }) => sum + cm, 0) / roaches.length
  }
  assert.ok(long(SEASON_STARTS.autumn) > long(SEASON_STARTS.summer) + 1)
})

test('nobody waits for a season: every fish bites in all four', () => {
  for (const [season, from] of Object.entries(SEASON_STARTS)) {
    const seen = new Set<CatchId>()
    for (const { id } of WATERS)
      for (const power of [0.1, 0.9])
        for (let at = from; at < from + 85 * 86_400_000; at += 2_700_017)
          seen.add(catchOf({ by: ben, water: id, power, at }).kind)
    assert.deepEqual(
      FISH_IDS.filter((id) => id !== 'heinz' && !seen.has(id)),
      [],
      season,
    )
  }
})

test('Old Heinz does not care about the weather', () => {
  const cast = { by: anna, water: 'meadow', power: 0.8, ready: true } as const
  for (const from of Object.values(SEASON_STARTS)) {
    const all = Array.from({ length: 4_000 }, (_, index) =>
      catchOf({ ...cast, at: from + index * 7_919 }),
    )
    const share = shareOf(all, (id) => id === 'heinz')
    assert.ok(share > 0.1 && share < 0.5, String(share))
  }
})

test('the book knows what bites well now', () => {
  const at = SEASON_STARTS.summer
  assert.equal(outsideAt(at).season.name, 'Summer')
  assert.ok(bitesWellAt('barbel', at))
  assert.ok(!bitesWellAt('roach', at))
  assert.ok(!bitesWellAt('houting', at))
})
