import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  SWAPS_ADS,
  isAd,
  isSwapped,
  sillyName,
  sillyPetName,
} from '../lib/names.ts'

test('addresses, handles and invites are ads', () => {
  for (const name of [
    'https://x.y',
    'www.sara',
    'ｗｗｗ.sara',
    'MyShop.com',
    'buy at my-shop.net!',
    'sara.shop',
    'sara@example.com',
    'example.de/sara',
    't.me/sara',
    'discord.gg/abc',
    'linktr.ee',
    '@sara',
    'follow @sara_k',
    'ig: sara',
    'Insta:sara.k',
    'yt/sara',
  ])
    assert.ok(isAd(name), name)
})

test('normal names are not, not even odd ones', () => {
  for (const name of [
    'sara',
    'sara.dev',
    'anna.de',
    'j.r.smith',
    'anna.k',
    'St. Pauli',
    'mr.company',
    'dot.common',
    's@ra',
    'c@',
    '@',
    'Insta Queen',
    'Snap',
    'snap :D',
    'Big: the cat',
    'ben/anna',
    'Ben & Anna',
    'Jürgen',
    'Мина',
    'x_X_ben_X_x',
    'comet',
    'www',
  ])
    assert.ok(!isAd(name), name)
})

test('an ad is only swapped while the swap is on', () => {
  assert.equal(isSwapped('https://x.y'), SWAPS_ADS)
  assert.equal(isSwapped('sara'), false)
})

test('new names are short, no ads, and never the one next door', () => {
  for (let i = 0; i < 64; i++) {
    const random = () => i / 64
    const name = sillyName(random)
    assert.ok(name.length <= 24 && !isAd(name))
    assert.notEqual(sillyName(random, name), name)
    const pet = sillyPetName(random)
    assert.ok(pet.length <= 20 && !isAd(pet))
  }
})
