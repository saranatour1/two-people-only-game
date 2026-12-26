import { pick } from './random.ts'

export const SWAPS_ADS: boolean = false

export type Renamed = { player?: string; pet?: string }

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

export const isSwapped = (name: string) => SWAPS_ADS && isAd(name)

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

export function sillyName(random: () => number, taken?: string): string {
  const first = pick(FIRST, random)
  const free = LAST.filter((last) => `${first} ${last}` !== taken)
  return `${first} ${pick(free, random)}`
}

const SILLY = new Set(
  FIRST.flatMap((first) => LAST.map((last) => `${first} ${last}`)),
)

export const wasSwapped = (name: string | undefined, username: string) =>
  name !== undefined && SILLY.has(name) && name !== username && isAd(username)

export const sillyPetName = (random: () => number) => pick(PETS, random)
