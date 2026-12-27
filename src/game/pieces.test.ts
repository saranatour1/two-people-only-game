import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changedPieces, joinPieces } from './pieces.ts'
import type { Current, Pieces } from './pieces.ts'

const PIECES = {
  home: {
    me: { _id: 'mia', look: null },
    house: { wallet: 5, floorBox: 'box' },
    views: { kitchen: { pan: 1 }, store: { basket: [] } },
  },
  pantry: { house: { inventory: { kibble: 1 } }, views: { trash: {} } },
  pet: { care: { calls: 'hourly' }, bath: {} },
  moods: { anger: {} },
  town: { rental: { rides: {} }, trouble: { bike: null } },
  hobbies: { tax: {} },
} as unknown as Pieces
const all = joinPieces(PIECES)!

test('the pieces of a home make one home', () => {
  assert.deepEqual(all, {
    me: { _id: 'mia', look: null },
    house: { wallet: 5, floorBox: 'box', inventory: { kibble: 1 } },
    views: {
      ...{ kitchen: { pan: 1 }, store: { basket: [] }, trash: {} },
      ...{ care: { calls: 'hourly' }, bath: {}, anger: {}, tax: {} },
      ...{ rental: { rides: {} }, trouble: { bike: null } },
    },
  })
})

test('nothing is shown before every piece is there', () => {
  for (const name of Object.keys(PIECES))
    assert.equal(joinPieces({ ...PIECES, [name]: undefined }), undefined, name)
})

test('without an account there is nobody, without a home there is only you', () => {
  const nobody = { pantry: null, pet: null, moods: null, town: null }
  const away = { ...PIECES, ...nobody, hobbies: null }
  assert.equal(joinPieces({ ...away, home: null }), null)
  const { me } = PIECES.home!
  assert.deepEqual(
    joinPieces({ ...away, home: { me, house: null, views: null } }),
    { me, house: null, views: null },
  )
})

const change = (now: object) => changedPieces(PIECES, now as Partial<Current>)

test('a change goes into the pieces it belongs to and no others', () => {
  const look = { hat: 'none' }
  assert.deepEqual(change({ me: { ...all.me, look } }), {
    home: { ...PIECES.home, me: { _id: 'mia', look } },
  })
  assert.deepEqual(change({ house: { ...all.house, floorBox: null } }), {
    home: { ...PIECES.home, house: { wallet: 5, floorBox: null } },
  })
  assert.deepEqual(change({ house: { ...all.house, inventory: {} } }), {
    pantry: { ...PIECES.pantry, house: { inventory: {} } },
  })
  const views = { ...all.views, care: { calls: 'off' }, store: { basket: [1] } }
  assert.deepEqual(change({ views }), {
    home: {
      ...PIECES.home,
      views: { kitchen: { pan: 1 }, store: { basket: [1] } },
    },
    pet: { care: { calls: 'off' }, bath: {} },
  })
  assert.deepEqual(change({}), {})
  assert.deepEqual(change(all), {})
})
