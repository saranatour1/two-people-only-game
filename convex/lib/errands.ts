/**
 * What the townspeople pay you for: carrying something to somebody, fetching
 * it for them, or taking it to a place in town. Shared by the server and the
 * client. All pay is in whole euros, in cash, so no tax class changes it.
 */

/** Where things wait or go. The coordinates are in `errand-spots.ts`. */
export const ERRAND_PLACES = {
  supermarket: { name: 'the supermarket', where: 'by the supermarket door' },
  station: { name: 'the station', where: 'on the platform at the station' },
  museum: { name: 'the Spielmuseum', where: 'outside the Spielmuseum' },
  police: { name: 'the police station', where: 'outside the police station' },
  registry: { name: 'the registry office', where: 'at the registry office' },
  doner: { name: 'Spieß & Töchter', where: 'beside Spieß & Töchter' },
  powerbox: { name: 'the power box', where: 'at the power box' },
  bins: { name: 'the bins', where: 'at the bins outside your house' },
  patch: { name: 'Gerlinde', where: 'behind the café square' },
} as const
export type ErrandPlace = keyof typeof ERRAND_PLACES
export const isErrandPlace = (id: string): id is ErrandPlace =>
  Object.hasOwn(ERRAND_PLACES, id)

/** What you carry for someone. Its shape is in `src/game/features/people`. */
export type ThingId =
  | 'rolls'
  | 'letter'
  | 'coffee'
  | 'gadget'
  | 'radio'
  | 'card'
  | 'book'
  | 'drops'
  | 'pumpkin'
  | 'cake'
  | 'flour'
  | 'binoculars'
  | 'poster'
  | 'milk'
  | 'takeaway'
  | 'parcel'
  | 'bag'
  | 'saddle'
  | 'can'

export type Errand = {
  id: string
  /** Who asks for it and pays. */
  from: string
  thing: ThingId
  name: string
  ask: string
  pay: number
  /** Where the thing waits. Missing means that whoever asks has it with them. */
  at?: ErrandPlace
  /** Who gets it, by id, or the place it goes to. */
  to: string
  /** For a place: what you do there, and what came of it. */
  there?: { label: string; done: string }
}

/**
 * Flats store which one a player is on, so never change an id. The further it
 * is, the better it pays. The map takes you most of the way.
 */
export const ERRANDS: ReadonlyArray<Errand> = [
  {
    id: 'grandma',
    from: 'grandma',
    thing: 'cake',
    name: 'cake',
    to: 'caretaker',
    ask: 'Take Herr Brammer this cake. He has been shouting at a bin.',
    pay: 7,
  },
  {
    id: 'grandma-binoculars',
    from: 'grandma',
    thing: 'binoculars',
    name: 'binoculars',
    at: 'police',
    to: 'grandma',
    ask: 'The police have my binoculars. They call it evidence. I call it a hobby.',
    pay: 10,
  },
  {
    id: 'baker',
    from: 'baker',
    thing: 'rolls',
    name: 'bag of rolls',
    to: 'pharmacist',
    ask: 'These rolls go to Dr. Yilmaz. Do not squeeze them.',
    pay: 8,
  },
  {
    id: 'baker-flour',
    from: 'baker',
    thing: 'flour',
    name: 'flour',
    at: 'supermarket',
    to: 'baker',
    ask: 'I am out of flour. There is a bag for me at the supermarket. Tell nobody where it is from.',
    pay: 16,
  },
  {
    id: 'caretaker',
    from: 'caretaker',
    thing: 'letter',
    name: 'letter',
    to: 'gardener',
    ask: 'A letter for Petersen. It is about the hedge. He knows.',
    pay: 9,
  },
  {
    id: 'caretaker-notice',
    from: 'caretaker',
    thing: 'poster',
    name: 'notice',
    to: 'powerbox',
    ask: 'Put this up on the power box. It says that nobody may put anything up there.',
    pay: 7,
    there: {
      label: 'Put up the notice',
      done: 'It is up. It is the only thing on there that is not allowed.',
    },
  },
  {
    id: 'barista',
    from: 'barista',
    thing: 'coffee',
    name: 'coffee',
    to: 'founder',
    ask: 'Jannik ordered by app. From over there. Would you?',
    pay: 6,
  },
  {
    id: 'barista-milk',
    from: 'barista',
    thing: 'milk',
    name: 'oat milk',
    at: 'supermarket',
    to: 'barista',
    ask: 'We are out of oat milk. People are starting to talk to each other. It is at the supermarket.',
    pay: 16,
  },
  {
    id: 'founder',
    from: 'founder',
    thing: 'gadget',
    name: 'talking egg timer',
    to: 'tinkerer',
    ask: 'It is an AI egg timer. It lies. Can Dieter look at it?',
    pay: 15,
  },
  {
    id: 'founder-lunch',
    from: 'founder',
    thing: 'takeaway',
    name: 'döner',
    at: 'doner',
    to: 'founder',
    ask: 'My agent ordered me a döner. It had it delivered to the döner shop.',
    pay: 9,
  },
  {
    id: 'collector',
    from: 'collector',
    thing: 'card',
    name: 'sealed card',
    to: 'student',
    ask: 'Take this to Leonie. Keep it flat. Flatter.',
    pay: 15,
  },
  {
    id: 'collector-parcel',
    from: 'collector',
    thing: 'parcel',
    name: 'parcel',
    at: 'station',
    to: 'collector',
    ask: 'There is a parcel for me at the station. Carry it like a baby. Like an expensive baby.',
    pay: 18,
  },
  {
    id: 'tinkerer',
    from: 'tinkerer',
    thing: 'radio',
    name: 'old radio',
    to: 'baker',
    ask: 'Uwe gets his radio back. It only plays the weather. From 1974.',
    pay: 15,
  },
  {
    id: 'tinkerer-form',
    from: 'tinkerer',
    thing: 'letter',
    name: 'form',
    to: 'registry',
    ask: 'This goes to the registry office. I am giving a modem my last name.',
    pay: 15,
    there: {
      label: 'Hand in the form',
      done: 'They read it twice and stamped it. The modem has a last name now.',
    },
  },
  {
    id: 'dogwalker',
    from: 'dogwalker',
    thing: 'letter',
    name: 'complaint',
    to: 'grandma',
    ask: 'Hilde collects my complaints. This is number 212.',
    pay: 7,
  },
  {
    id: 'dogwalker-bag',
    from: 'dogwalker',
    thing: 'bag',
    name: 'little bag',
    to: 'bins',
    ask: 'Bismarck has made something. It goes in the bins outside your house. Do not swing it.',
    pay: 9,
    there: {
      label: 'Throw it away',
      done: 'Gone. Restmüll, of course. Bismarck is already working on the next one.',
    },
  },
  {
    id: 'cyclist',
    from: 'cyclist',
    thing: 'gadget',
    name: 'bicycle lamp',
    to: 'tinkerer',
    ask: 'My lamp blinks in Morse code. Dieter is over there. Ask him what it wants.',
    pay: 6,
  },
  {
    id: 'cyclist-saddle',
    from: 'cyclist',
    thing: 'saddle',
    name: 'saddle',
    at: 'police',
    to: 'cyclist',
    ask: 'The police found my saddle. Please hurry. I have been standing since Tuesday.',
    pay: 16,
  },
  {
    id: 'pharmacist',
    from: 'pharmacist',
    thing: 'drops',
    name: 'eye drops',
    to: 'grandma',
    ask: 'Drops for Hilde. For her eyes. She uses them a lot.',
    pay: 7,
  },
  {
    id: 'pharmacist-novel',
    from: 'pharmacist',
    thing: 'book',
    name: 'crime novel',
    at: 'museum',
    to: 'pharmacist',
    ask: 'I left my crime novel at the Spielmuseum. There are nine pages left. I have not slept.',
    pay: 14,
  },
  {
    id: 'student',
    from: 'student',
    thing: 'book',
    name: 'library book',
    to: 'collector',
    ask: 'Svenja lent me this. It has a coffee ring now. Be brave.',
    pay: 15,
  },
  {
    id: 'student-poster',
    from: 'student',
    thing: 'poster',
    name: 'poster',
    to: 'station',
    ask: 'Can you put this up at the station? It says “Silence, a talk”. It is four hours long.',
    pay: 13,
    there: {
      label: 'Put up the poster',
      done: 'It is up. Two people have read it and moved further away.',
    },
  },
  {
    id: 'gardener',
    from: 'gardener',
    thing: 'pumpkin',
    name: 'small pumpkin',
    to: 'barista',
    ask: 'For Mina. It is not Gerlinde. It is Gerlinde’s cousin.',
    pay: 6,
  },
  {
    id: 'gardener-water',
    from: 'gardener',
    thing: 'can',
    name: 'watering can',
    to: 'patch',
    ask: 'Gerlinde is thirsty, and my back is not what it was. Talk to her while you pour.',
    pay: 6,
    there: {
      label: 'Water Gerlinde',
      done: 'You told Gerlinde about your day. She is a very good listener.',
    },
  },
]

export const findErrand = (id: string | null | undefined) =>
  ERRANDS.find((errand) => errand.id === id)

/** They think of something else after this long. */
const NEW_ERRAND_EVERY_MS = 10 * 60_000

/** What someone needs right now, or nothing for someone who is not from here. */
export function errandOf(personId: string, now: number): Errand | undefined {
  const theirs = ERRANDS.filter(({ from }) => from === personId)
  return theirs[Math.floor(now / NEW_ERRAND_EVERY_MS) % theirs.length]
}

/** An offer over the phone waits this long for an answer. */
export const PHONE_OFFER_LASTS_MS = 5 * 60_000
export const isOpen = (ask: { at: number }, now: number) =>
  now < ask.at + PHONE_OFFER_LASTS_MS
