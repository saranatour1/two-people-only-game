import type { Infer } from 'convex/values'
import { v } from 'convex/values'

export const renamedValidator = v.object({
  player: v.optional(v.string()),
  pet: v.optional(v.string()),
})
export type Renamed = Infer<typeof renamedValidator>

const CLEARLY_ADS = [
  /https?:\/\//i,
  /(?<![\p{L}\p{N}])www\.[\p{L}\p{N}]/iu,
  /[\p{L}\p{N}-]{2,}\.(com|net|org|shop)(?![\p{L}\p{N}])/iu,
  /[\p{L}\p{N}-]{2,}\.[a-z]{2,}\/[\p{L}\p{N}]/iu,
  /(?<![\p{L}\p{N}])(t\.me|wa\.me|bit\.ly|linktr\.ee|discord\.gg|youtu\.be|twitch\.tv)(?![\p{L}\p{N}])/iu,
  /(?<![\p{L}\p{N}])@[\p{L}\p{N}_.]{2,}/u,
  /(?<![\p{L}\p{N}])(ig|insta|instagram|snap|snapchat|tiktok|twitter|twitch|youtube|yt|discord|telegram|whatsapp) ?[:/] ?[\p{L}\p{N}_.+]{3,}/iu,
]

export const isAd = (name: string) => {
  const plain = name.normalize('NFKC')
  return CLEARLY_ADS.some((ad) => ad.test(plain))
}

const FIRST = [
  'Captain',
  'Professor',
  'Soggy',
  'Sleepy',
  'Baron',
  'Tiny',
  'Suspicious',
  'Doctor',
]
const LAST = [
  'Noodle',
  'Pretzel',
  'Turnip',
  'Slipper',
  'Pickle',
  'Teapot',
  'Dumpling',
  'Radish',
]
const PETS = [
  'Sir Crumbs',
  'Lady Biscuit',
  'Mister Socks',
  'Count Fluff',
  'Madame Waffle',
  'Big Potato',
  'Agent Whiskers',
  'Little Goblin',
]

const pick = (from: ReadonlyArray<string>, random: () => number) =>
  from[Math.floor(random() * from.length)]

export function sillyName(random: () => number, taken?: string): string {
  const first = pick(FIRST, random)
  const free = LAST.filter((last) => `${first} ${last}` !== taken)
  return `${first} ${pick(free, random)}`
}

export const sillyPetName = (random: () => number) => pick(PETS, random)
