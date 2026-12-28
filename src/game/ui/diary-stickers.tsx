import type { ReactNode } from 'react'
import { STICKERS } from '../features/milestones/stickers'

const PAW = (
  <>
    <ellipse cx="17" cy="46" rx="11" ry="15" fill="#f0872f" />
    <ellipse cx="38" cy="25" rx="11" ry="15" fill="#f0872f" />
    <ellipse cx="62" cy="25" rx="11" ry="15" fill="#f0872f" />
    <ellipse cx="83" cy="46" rx="11" ry="15" fill="#f0872f" />
    <path
      d="M50 46c16 0 30 17 30 29 0 15-15 14-30 9-15 5-30 6-30-9 0-12 14-29 30-29z"
      fill="#f0872f"
    />
  </>
)
const PARCEL = (
  <>
    <path d="M10 32l40-18 40 18-40 18z" fill="#f1d7a8" />
    <path d="M10 32l40 18v42L10 74z" fill="#d9a566" />
    <path d="M90 32L50 50v42l40-18z" fill="#c58f50" />
    <path d="M30 23l40 18v16" fill="none" stroke="#1b9a94" strokeWidth="8" />
  </>
)
const BAG = (
  <>
    <path d="M34 36V24c0-20 32-20 32 0v12" fill="none" strokeWidth="6" />
    <path d="M16 32h68l6 60H10z" fill="#1b9a94" />
    <path
      d="M32 50c4 18 32 18 36 0"
      fill="none"
      stroke="#fff"
      strokeWidth="6"
    />
  </>
)
const BED = (
  <>
    <path d="M8 24v62M92 58v28" strokeWidth="8" />
    <path d="M10 56h80v18H10z" fill="#fffdf6" />
    <path d="M40 46h38c8 0 12 6 12 12v12H40z" fill="#8d63c7" />
    <rect x="13" y="42" width="27" height="16" rx="7" fill="#a9d8ee" />
    <path d="M58 12h14L58 28h14M80 6h9L80 16h9" fill="none" />
  </>
)
const PAN = (
  <>
    <path d="M70 62l24 22" strokeWidth="14" />
    <path d="M70 62l23 21" stroke="#a8693a" strokeWidth="7" />
    <circle cx="43" cy="44" r="36" fill="#58545a" />
    <path
      d="M24 40c-2-16 18-20 28-14 14-2 20 16 10 24-2 14-18 14-24 8-10 2-16-8-14-18z"
      fill="#fffdf6"
    />
    <circle cx="43" cy="42" r="9" fill="#ffc93c" />
  </>
)
const CUP = (
  <>
    <path d="M70 48h10c14 0 14 26-6 26h-8" fill="none" strokeWidth="6" />
    <path d="M14 40h58v30c0 24-58 24-58 0z" fill="#d9412f" />
    <path d="M32 28c-6-8 6-10 0-18M52 28c-6-8 6-10 0-18" fill="none" />
  </>
)
const DONER = (
  <>
    <path
      d="M14 42c4-10 10-6 14-14 6 4 10-8 18-4 6-10 14 0 20-2 4 8 14 6 20 18z"
      fill="#4a9d57"
    />
    <path
      d="M18 44c8-12 16-4 24-12 8 6 16-4 22 6 8-4 14 2 18 8z"
      fill="#a8693a"
    />
    <circle cx="34" cy="40" r="6" fill="#d9412f" />
    <circle cx="64" cy="40" r="6" fill="#d9412f" />
    <path d="M8 44h84c0 28-18 46-42 46S8 72 8 44z" fill="#f1d7a8" />
    <path d="M30 62h.1M46 72h.1M62 60h.1M70 70h.1" strokeWidth="5" />
  </>
)
const SIREN = (
  <>
    <path d="M50 14V4M20 24l-7-7M80 24l7-7" />
    <path d="M24 72V48c0-34 52-34 52 0v24z" fill="#3f82cf" />
    <path d="M36 60V48c0-8 4-13 10-15" fill="none" stroke="#fff" />
    <path d="M12 72h76v18H12z" fill="#58545a" />
  </>
)
const STORM = (
  <>
    <path d="M52 54L34 78h14l-6 18 24-26H52l10-16z" fill="#ffc93c" />
    <path
      d="M26 62c-24 0-24-30-4-31C22 6 56 2 62 22c22-8 34 14 24 28-3 9-10 12-18 12z"
      fill="#8d63c7"
    />
    <path d="M34 34l10 5M66 34l-10 5M42 52c5-5 11-5 16 0" fill="none" />
  </>
)
const BIN = (
  <>
    <path d="M18 32h64l-7 60H25z" fill="#4a9d57" />
    <path d="M12 20h76v13H12z" fill="#4a9d57" />
    <path d="M40 20v-9h20v9M38 46l3 32M62 46l-3 32M50 46v32" fill="none" />
  </>
)
const HOUSE = (
  <>
    <path d="M18 46h64v46H18z" fill="#f1d7a8" />
    <path d="M6 50L50 10l44 40z" fill="#d9412f" />
    <path d="M42 64h16v28H42z" fill="#1b9a94" />
    <circle cx="50" cy="38" r="6" fill="#a9d8ee" />
  </>
)
const PRESENT = (
  <>
    <path
      d="M50 30C24 28 24 6 36 8c8 1 12 12 14 22 2-10 6-21 14-22 12-2 12 20-14 22z"
      fill="#ffc93c"
    />
    <path d="M16 46h68v46H16z" fill="#f29bb2" />
    <path d="M10 30h80v17H10z" fill="#f29bb2" />
    <path d="M43 30h14v62H43z" fill="#ffc93c" />
  </>
)
const WHEEL = (
  <>
    <circle cx="50" cy="50" r="41" fill="#58545a" />
    <circle cx="50" cy="50" r="25" fill="#fffdf6" />
    <path d="M50 25v50M25 50h50M33 33l34 34M67 33L33 67" />
    <circle cx="50" cy="50" r="7" fill="#f0872f" />
  </>
)

const PICTURES: ReadonlyArray<[ReactNode, ReadonlyArray<string>]> = [
  [PAW, ['care', 'walk', 'need', 'habit']],
  [PARCEL, ['order', 'delivery', 'missed']],
  [BAG, ['shopping', 'impulse', 'spent']],
  [BED, ['sleep', 'woken', 'sleepwalk', 'pillow']],
  [PAN, ['cooking', 'table']],
  [CUP, ['coffee', 'drinks']],
  [DONER, ['doner', 'salad']],
  [SIREN, ['police', 'crime', 'ambulance', 'hospital', 'collapse']],
  [STORM, ['anger', 'trouble', 'leak']],
  [BIN, ['trash', 'pile']],
  [PRESENT, ['gift', 'find']],
  [WHEEL, ['rental', 'driving', 'racing', 'repair']],
  [STICKERS.wages, ['shift']],
  [STICKERS.dinner, ['dinner']],
  [STICKERS.loved, ['meal']],
  [STICKERS.picked, ['favourite']],
  [STICKERS.fair, ['settle']],
  [STICKERS.thread, ['toy']],
  [STICKERS.box, ['box']],
  [STICKERS.found, ['lost', 'found']],
  [STICKERS.guests, ['visit']],
  [STICKERS.friend, ['people', 'grandma', 'townsperson']],
  [STICKERS.eggs, ['egg', 'tiergarten']],
  [STICKERS.thousand, ['coin']],
  [STICKERS.married, ['marry']],
  [STICKERS.pfand, ['pfand']],
  [STICKERS.fish, ['fishing']],
  [STICKERS.coaster, ['heidepark', 'heidepark-ride']],
  [STICKERS.set, ['obsession']],
  [STICKERS.sick, ['sick', 'nursed']],
  [STICKERS.hug, ['toe', 'scratch', 'bath']],
  [STICKERS.jail, ['jail']],
  [STICKERS.dead, ['death']],
  [STICKERS.engaged, ['family']],
  [STICKERS.granted, ['benefits', 'permit']],
  [STICKERS.filed, ['tax', 'tax-form', 'insurance']],
]
const PICTURE_OF = new Map(
  PICTURES.flatMap(([picture, kinds]) =>
    kinds.map((kind) => [kind, picture] as const),
  ),
)

export const pictureOf = (kind?: string): ReactNode =>
  PICTURE_OF.get(kind ?? '') ?? HOUSE
