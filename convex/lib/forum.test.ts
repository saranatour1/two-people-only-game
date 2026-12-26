import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Id } from '../_generated/dataModel'
import type { Answer } from './forumLines.ts'
import {
  ANY_ANSWERS,
  COMEBACKS,
  FIRST_POSTS,
  FROM_JAIL,
  FROM_WORK,
  RANTS_ABOUT,
  SOMETHING_TO_HATE,
  TOPICS,
} from './forumLines.ts'
import {
  KIND_ANSWER,
  MAX_ANSWERS_EACH,
  MAX_COMMENT_LENGTH,
  MAX_POST_LENGTH,
  answerTo,
  authorOf,
  checkName,
  checkText,
  comebackBy,
  gatherReporter,
  gatherWriter,
  rantAbout,
  replyTo,
  reporterOf,
  waitSeconds,
  writerOf,
} from './forum.ts'
import { findTownsperson } from './townspeople.ts'

const first = () => 0
const last = () => 0.999
const answer = (
  text: string,
  said: Array<{ by: string | null; text: string }> = [],
) => answerTo(text, { from: null, said, random: last })
const topicOf = (line?: Answer) =>
  TOPICS.find(({ answers }) => line && answers.includes(line))?.id

test('everything the town writes is by someone who lives there, and fits', () => {
  const comments = [
    ...FIRST_POSTS.flatMap(({ answers }) => answers),
    ...TOPICS.flatMap(({ answers }) => answers),
    ...[ANY_ANSWERS, FROM_WORK, FROM_JAIL, COMEBACKS].flat(),
  ]
  const posts = [...FIRST_POSTS, ...Object.values(RANTS_ABOUT).flat()]
  for (const { by, text } of [...comments, ...posts])
    assert.ok(findTownsperson(by), `${by}: ${text}`)
  for (const { text } of comments)
    assert.deepEqual(checkText(text, MAX_COMMENT_LENGTH), { text })
  for (const text of [...posts.map((post) => post.text), ...SOMETHING_TO_HATE])
    assert.deepEqual(checkText(text, MAX_POST_LENGTH), { text })
})

test('text is cleaned, and empty, long or linked text is refused', () => {
  assert.deepEqual(checkText('  a\r\n\n\n\nb\u202e\u0000 ', 10), {
    text: 'a\n\nb',
  })
  assert.deepEqual(checkText('👩‍👩‍👧', 20), { text: '👩‍👩‍👧' })
  assert.deepEqual(checkText('1234567890', 10), { text: '1234567890' })
  for (const text of [
    '',
    ' \n ',
    '\u200b\u3164',
    '12345678901',
    'www.x',
    'a.com',
  ])
    assert.ok('problem' in checkText(text, 10), JSON.stringify(text))
})

test('a forum name is neither your sign-in name nor someone from the town', () => {
  assert.deepEqual(
    checkName('  Angry   Bread ', { own: 'sara', partner: 'ben' }),
    {
      text: 'Angry Bread',
    },
  )
  for (const name of [
    'x',
    'a'.repeat(21),
    '12',
    'S-A-R-A',
    'grandma hilde',
    'Mina!',
    'a\u202eb',
    'Ben',
    '\u3164\u3164',
    'sara\u3164',
    '\u041cina',
  ])
    assert.ok(
      'problem' in checkName(name, { own: 'sara', partner: 'ben' }),
      name,
    )
})

test('who wrote a row is the same before and after it is moved, and back', () => {
  const player = { kind: 'player' as const, id: 'u1' as Id<'users'> }
  const town = { kind: 'townsperson' as const, id: 'pharmacist' }
  for (const author of [player, town]) {
    const moved = { author, ...writerOf({ author }) }
    const { author: _, ...fresh } = moved
    assert.deepEqual(writerOf(moved), writerOf({ author }))
    assert.deepEqual(authorOf(fresh), author)
    for (const row of [{ author }, moved, fresh])
      assert.deepEqual(gatherWriter(row), {
        author,
        userId: undefined,
        townspersonId: undefined,
      })
  }
  assert.equal(writerOf({ author: player }).townspersonId, undefined)
  assert.equal(writerOf({ author: town }).userId, undefined)
  assert.equal(authorOf({}), undefined)
})

test('a report says who made it before and after it is moved, and back', () => {
  const old = { flat: 'h1' as Id<'households'>, by: 'u1' as Id<'users'> }
  const fresh = { householdId: old.flat, userId: old.by }
  for (const row of [old, { ...old, ...fresh }, fresh]) {
    assert.deepEqual(reporterOf(row), fresh)
    assert.deepEqual(gatherReporter(row), {
      ...old,
      householdId: undefined,
      userId: undefined,
    })
  }
})

test('people wait between two posts', () => {
  assert.equal(waitSeconds(undefined, 60_000, 1e12), 0)
  assert.equal(waitSeconds(1_000, 60_000, 2_000), 59)
  assert.equal(waitSeconds(1_000, 60_000, 61_000), 0)
})

test('the town answers what a rant is about, in both languages', () => {
  assert.equal(topicOf(answer('I hate my bike lock')), 'bikes')
  assert.equal(topicOf(answer('Ich hasse Müll')), 'rubbish')
  assert.equal(topicOf(answer('My boyfriend snores')), 'partner')
  assert.ok(ANY_ANSWERS.includes(answer('I hate buttons')!))
  assert.ok(ANY_ANSWERS.includes(answer('Training a network of catalogues')!))
})

test('nobody answers a post twice, until nobody is left', () => {
  const said: Array<Answer> = []
  for (;;) {
    const line = answer('bread', said)
    if (!line) break
    assert.ok(!said.some(({ by }) => by === line.by))
    said.push(line)
  }
  assert.ok(said.length >= 10)
})

test('writing from work or jail is noticed', () => {
  const from = (place: 'work' | 'jail') =>
    answerTo('bread', { from: place, said: [], random: first })!
  assert.ok(FROM_WORK.includes(from('work')))
  assert.ok(FROM_JAIL.includes(from('jail')))
})

test('nobody jokes about someone who is not well', () => {
  assert.equal(answer('I want to die'), KIND_ANSWER)
  assert.equal(answer('I want to die', [KIND_ANSWER]), undefined)
  assert.equal(
    answer('I want to die', [{ by: null, text: 'lol' }]),
    KIND_ANSWER,
  )
  for (const text of ['I am cutting myself', 'Ich bringe mich um'])
    assert.equal(answer(text), KIND_ANSWER)
  assert.notEqual(answer('It makes me want to die laughing'), KIND_ANSWER)
  assert.notEqual(answer('My phone is dying'), KIND_ANSWER)
})

test('a townsperson argues back a few times and never repeats themselves', () => {
  const said: Array<{ by: string | null; text: string }> = []
  for (let i = 0; i < MAX_ANSWERS_EACH; i++) {
    const line = comebackBy('grandma', said, first)
    assert.ok(line && !said.includes(line))
    said.push({ by: null, text: 'No' }, line)
  }
  assert.equal(comebackBy('grandma', said, first), undefined)
})

test('others from the town join in when one is done, but never uninvited', () => {
  const reply = (said: Array<{ by: string | null; text: string }>) =>
    replyTo('No', { author: null, said, random: last })
  assert.equal(reply([{ by: null, text: 'No' }]), undefined)
  const said = [{ by: 'grandma' as string | null, text: 'Hm.' }]
  for (let i = 1; i < MAX_ANSWERS_EACH; i++) {
    const line = reply(said)!
    assert.equal(line.by, 'grandma')
    said.push(line)
  }
  assert.notEqual(reply(said)?.by, 'grandma')
  assert.equal(topicOf(answer('My café is shut')), 'coffee')
})

test('the town complains about what happened, and not about the same twice', () => {
  const [one, two] = RANTS_ABOUT.need
  assert.equal(rantAbout(['need', 'constructor'], [], first), one)
  assert.equal(rantAbout(['need'], [one.text], first), two)
  assert.equal(rantAbout(['need'], [one.text, two.text], first), undefined)
  assert.equal(rantAbout(['unknown'], [], first), undefined)
})
