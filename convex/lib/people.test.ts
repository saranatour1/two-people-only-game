import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BAKE_MS, CRUMBS_MS, FURY_MS, areOut } from './cookies.ts'
import { isWearable } from './look.ts'
import {
  EGGS,
  FED_UP,
  FOLK,
  FRIEND,
  GREET_EVERY_MS,
  HELP_EVERY_MS,
  HELP_LIKES,
  LEAST,
  LEVELS,
  MAX_NAME,
  MOST,
  POLITE,
  SPOIL_AFTER_MS,
  SPOIL_EVERY_MS,
  STRANGER,
  brokeCookies,
  cleanName,
  forSpecies,
  forgiven,
  greeted,
  helped,
  inNames,
  isFurious,
  isSpoiled,
  levelOf,
  moodOf,
  payFor,
  sawLine,
  teased,
  wantsHelp,
} from './people.ts'
import { TOWNSPEOPLE } from './townspeople.ts'

const now = 1_000_000_000

test('every townsperson has a look and a present', () => {
  assert.deepEqual(
    Object.keys(FOLK).toSorted(),
    TOWNSPEOPLE.map(({ id }) => id).toSorted(),
  )
  for (const [id, folk] of Object.entries(FOLK)) {
    assert.ok(isWearable(folk.look), `${id} wears something that fits`)
    const { money, heal, box } = folk.gift
    assert.ok(money || heal || box, `${id} gives something`)
  }
})

test('saying hello helps now and then, and only so far', () => {
  const once = greeted(STRANGER, now)
  assert.equal(once.likes, 1)
  assert.equal(greeted(once, now + GREET_EVERY_MS - 1), once)
  const twice = greeted(once, now + GREET_EVERY_MS)
  assert.equal(twice.likes, POLITE)
  assert.equal(greeted(twice, now + 10 * GREET_EVERY_MS), twice)
})

test('teasing makes an enemy, favours make a friend', () => {
  let known = STRANGER
  for (let i = 0; i < 20; i++) known = teased(known)
  assert.equal(known.likes, LEAST)
  assert.equal(moodOf(known), 'fedUp')
  assert.equal(wantsHelp(known, now), false)
  // Being friendly gets you out of it again.
  assert.equal(greeted(known, now).likes, LEAST + 1)

  known = STRANGER
  for (let i = 0; i < 20; i++) known = helped(known, now)
  assert.equal(known.likes, MOST)
  assert.equal(moodOf(known), 'friend')
  assert.equal(moodOf({ likes: FRIEND - 1 }), 'fine')
  assert.equal(moodOf({ likes: FED_UP }), 'fedUp')
})

test('levels go up one by one, and agree with the moods', () => {
  for (const [index, level] of LEVELS.entries()) {
    assert.equal(levelOf({ likes: level.from }), level)
    if (index > 0)
      assert.equal(levelOf({ likes: level.from - 1 }), LEVELS[index - 1])
  }
  for (let likes = LEAST; likes <= MOST; likes++) {
    const { id } = levelOf({ likes })
    assert.equal(id === 'fed-up', moodOf({ likes }) === 'fedUp')
    assert.equal(id.endsWith('friend'), moodOf({ likes }) === 'friend')
  }
})

test('favours lead all the way to a best friend, who pays more', () => {
  let known = STRANGER
  const seen = [levelOf(known).id]
  for (let i = 0; i < MOST / HELP_LIKES; i++) {
    known = helped(known, now)
    seen.push(levelOf(known).id)
  }
  assert.deepEqual(
    [...new Set(seen)],
    LEVELS.map(({ id }) => id).filter((id) => id !== 'fed-up'),
  )
  assert.equal(payFor({ pay: 7 }, STRANGER), 7)
  assert.equal(payFor({ pay: 7 }, { likes: FRIEND }), 7)
  assert.equal(payFor({ pay: 7 }, known), 12)
  // What the list promises is what they pay.
  for (const { brings, extra } of LEVELS)
    if (extra) assert.ok(brings?.includes(`€${extra} more`))
})

test('a favour takes a break', () => {
  const known = helped(STRANGER, now)
  assert.equal(wantsHelp(known, now + HELP_EVERY_MS - 1), false)
  assert.equal(wantsHelp(known, now + HELP_EVERY_MS), true)
})

test('grandma feeds up a pet that stays, but not all day', () => {
  assert.equal(isSpoiled({}, now), false)
  assert.equal(isSpoiled({ leftAt: now }, now + SPOIL_AFTER_MS - 1), false)
  assert.equal(isSpoiled({ leftAt: now }, now + SPOIL_AFTER_MS), true)
  const again = { leftAt: now, spoiledAt: now - SPOIL_EVERY_MS / 2 }
  assert.equal(isSpoiled(again, now + SPOIL_AFTER_MS), false)
})

test('names are tidied, and never empty or endless', () => {
  assert.equal(cleanName('  Frau \n  Holle '), 'Frau Holle')
  assert.equal(cleanName('   '), null)
  assert.equal(cleanName('\u200b'), null)
  assert.equal(cleanName('\u202eedliH'), null)
  assert.equal(cleanName('x'.repeat(MAX_NAME + 1)), null)
})

test('grandma saw the latest thing she understands', () => {
  assert.equal(sawLine([], false, 0), null)
  assert.equal(sawLine([undefined, 'need', 'constructor'], false, 0), null)
  assert.match(sawLine(['need', 'order', 'meal'], false, 0.99)!, /parcel/)
  assert.match(sawLine(['order'], true, 0)!, /policeman/)
})

test('a dog is not called a cat', () => {
  assert.equal(
    forSpecies('The cat is too thin. All cats are too thin.', 'dog'),
    'The dog is too thin. All dogs are too thin.',
  )
})

test('every easter egg counts on its own', () => {
  assert.equal(new Set(EGGS.map(({ id }) => id)).size, EGGS.length)
})

test('townspeople use the names your flat gave them', () => {
  const changed = {
    pharmacist: { name: 'Doctor Pumpernickel' },
    grandma: { name: 'Uwe' },
    baker: { name: 'Hilde' },
  }
  assert.equal(
    inNames('These rolls go to Dr. Yilmaz.', changed),
    'These rolls go to Doctor Pumpernickel.',
  )
  // Two people can swap names.
  assert.equal(inNames('Hilde likes Uwe.', changed), 'Uwe likes Hilde.')
  assert.equal(inNames('Gerlinde’s cousin.', changed), 'Gerlinde’s cousin.')
  assert.equal(inNames('A letter for Petersen.'), 'A letter for Petersen.')
})

test('she is furious about her cookies, and sorry helps', () => {
  const broke = brokeCookies({ likes: 5, gifted: true }, now)
  assert.equal(moodOf(broke), 'fedUp')
  assert.ok(isFurious(broke, now) && isFurious(broke, now + FURY_MS - 1))
  assert.ok(!isFurious(broke, now + FURY_MS))
  const after = forgiven(broke)
  assert.ok(!isFurious(after, now) && moodOf(after) === 'fine')
  assert.equal(after.gifted, true)
})

test('she has calmed down before the next plate is out', () => {
  assert.ok(FURY_MS < BAKE_MS && CRUMBS_MS < BAKE_MS)
  assert.ok(areOut(null, 0))
  assert.ok(!areOut({ goneAt: 1 }, BAKE_MS))
  assert.ok(areOut({ goneAt: 1 }, BAKE_MS + 1))
})
