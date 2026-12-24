import { SHIFTS } from './catalog.ts'
import { durationOf, jobNamed } from './offices.ts'

/** Every so often something happens at work, and whoever handles it well is tipped. */
export const MOMENT_EVERY_MS = 40_000
export const MOMENT_OPEN_MS = 30_000
export const TIP = 3
/** An answer may take a moment to arrive. */
const ANSWER_MAY_BE_LATE_MS = 3_000

export type Moment = {
  says: string
  answers: readonly [string, string]
  /** Which answer is tipped. */
  right: 0 | 1
  /** What comes of each answer. */
  then: readonly [string, string]
}

const AT_WORK: Record<string, ReadonlyArray<Moment>> = {
  flyers: [
    {
      says: 'Someone takes a flyer, reads it, and looks for a bin.',
      answers: ['Point at the bin', 'Ask for it back'],
      right: 0,
      then: [
        'They nod. You have both done your job.',
        'They give it back. Now you have one more.',
      ],
    },
    {
      says: 'A dog eats one of your flyers.',
      answers: ['Give the dog a second one', 'Count it as handed out'],
      right: 1,
      then: [
        'The owner wants to talk to you now.',
        'The boss pays by the flyer, not by the reader.',
      ],
    },
    {
      says: 'Somebody wears a badge: “No advertising, please”.',
      answers: ['Respect the badge', '“This is information”'],
      right: 0,
      then: [
        'They turn round and thank you for it.',
        'They have heard that one before.',
      ],
    },
    {
      says: 'A gust of wind. Forty flyers are off on their own.',
      answers: ['Look the other way', 'Run after them'],
      right: 1,
      then: [
        'The Ordnungsamt looks your way.',
        'You get 38 of them back. People clap.',
      ],
    },
  ],
  cafe: [
    {
      says: 'Table four wants to pay. Seven people, seven bills.',
      answers: ['Of course, one by one', 'Together is easier'],
      right: 0,
      then: ['It takes a while, and all seven tip you.', '“Easier for whom?”'],
    },
    {
      says: '“A coffee, please.” You have eleven kinds.',
      answers: ['Explain all eleven', '“Black, in a pot?”'],
      right: 1,
      then: [
        'They leave after the sixth.',
        'That is what they meant. It always is.',
      ],
    },
    {
      says: '“Is the cake fresh?”',
      answers: ['“Fresher than me”', '“I can ask”'],
      right: 0,
      then: ['They laugh, and take two.', 'They watch you ask.'],
    },
    {
      says: 'The bill is €17. They give you 20 and say “Stimmt so”.',
      answers: ['Count out the change', 'Say thank you'],
      right: 1,
      then: [
        'They look at the coins, and then at you.',
        'You have understood this country.',
      ],
    },
    {
      says: 'A pigeon has sat down at table two.',
      answers: ['Ask it to leave', 'Bring it the menu'],
      right: 1,
      then: [
        'It does not speak German.',
        'It orders nothing, but the next table tips you for it.',
      ],
    },
    {
      says: 'Somebody asks for tap water.',
      answers: ['Bring it', '“We sell water”'],
      right: 0,
      then: [
        'They are so surprised that they leave you money.',
        '“I know that you do,” they say, and go.',
      ],
    },
  ],
  luggage: [
    {
      says: 'This suitcase weighs 40 kilos.',
      answers: ['Ask what is in it', 'Lift with your knees'],
      right: 1,
      then: [
        '“Books.” It is always books.',
        'Your back says thank you. So does the owner.',
      ],
    },
    {
      says: 'The train leaves from track 5 today, not from track 2.',
      answers: ['Run', 'It will change back'],
      right: 0,
      then: [
        'You make it. The train is late anyway.',
        'It does, after the train has gone.',
      ],
    },
    {
      says: 'Two black suitcases, exactly the same.',
      answers: ['Take the nearer one', 'Read the name tags'],
      right: 1,
      then: [
        'Somebody in Hamburg now has Frau Krüger’s pyjamas.',
        'Frau Krüger sleeps in her own pyjamas tonight.',
      ],
    },
    {
      says: 'The lift is out of order. The sign has yellowed.',
      answers: ['Take the stairs', 'Wait for the technician'],
      right: 0,
      then: [
        '42 steps. The owner counts them with you.',
        'Booked until spring.',
      ],
    },
    {
      says: 'A wheel comes off and rolls along the platform.',
      answers: ['Shout after it', 'Stop it with your foot'],
      right: 1,
      then: [
        'It does not listen. It has a train to catch.',
        'Elegant. People saw that.',
      ],
    },
  ],
  spit: [
    {
      says: '“With everything,” they say. “But no onions.”',
      answers: ['“So not everything”', '“Everything but onions”'],
      right: 1,
      then: ['True, and nobody asked.', 'They nod. You understand each other.'],
    },
    {
      says: '“Spicy?” you ask. “A little,” they say.',
      answers: ['A little', 'What you call a little'],
      right: 0,
      then: [
        'They cry a little, and tip a little more.',
        'They cannot speak for four minutes.',
      ],
    },
    {
      says: 'The spit leans to one side.',
      answers: ['Turn it faster', 'Cut the thick side'],
      right: 1,
      then: ['Now it leans to every side.', 'Straight again. The queue nods.'],
    },
    {
      says: 'Somebody wants the recipe for the sauce.',
      answers: ['“It is a secret”', '“Yoghurt, garlic, hope”'],
      right: 1,
      then: [
        '“So it is mayonnaise,” they say.',
        'They write it down and buy two more.',
      ],
    },
    {
      says: 'Eleven people at once. All of them were first.',
      answers: ['Hand out numbers', '“Who is hungry?”'],
      right: 0,
      then: ['They queue without a word. They missed it.', 'All eleven.'],
    },
  ],
  shelves: [
    {
      says: '“Where is the yeast?”',
      answers: ['“We are out of it”', '“Aisle three, at the bottom”'],
      right: 1,
      then: [
        'It is right behind you. They can see it.',
        'They had given up hope.',
      ],
    },
    {
      says: 'An old man wants the milk from the very back.',
      answers: ['Get it for him', '“It is all the same”'],
      right: 0,
      then: [
        'It keeps two days longer. He winks.',
        'It is not, and he can prove it.',
      ],
    },
    {
      says: 'Someone pulls a tin from the bottom of your pyramid.',
      answers: ['Look away', 'Hold it up with your hip'],
      right: 1,
      then: ['You hear it. Everyone hears it.', 'It stands. So do you.'],
    },
    {
      says: '“Open another till!” There are three people waiting.',
      answers: ['Open another till', 'Keep stacking'],
      right: 0,
      then: [
        'All three run to you. It is beautiful.',
        'Now there are four, and all of them say it.',
      ],
    },
    {
      says: 'A child has moved in behind the toilet paper.',
      answers: ['Build them a door', 'Ask them to come out'],
      right: 0,
      then: [
        'The parents tip you. The child wants to stay.',
        '“It is taken,” says the toilet paper.',
      ],
    },
  ],
  guard: [
    {
      says: 'A child wants to touch the doll’s house.',
      answers: ['“Look with your eyes”', '“You may ring the bell”'],
      right: 1,
      then: [
        'They look at you, with their eyes.',
        'It is a very small bell. The parents are touched.',
      ],
    },
    {
      says: 'Somebody asks for the toilets.',
      answers: ['“Down the stairs, left”', '“This is a museum”'],
      right: 0,
      then: [
        'The most visited room in the house.',
        '“And in museums nobody has to go?”',
      ],
    },
    {
      says: 'A grandpa had this very train when he was six.',
      answers: ['“Everyone says that”', 'Let him tell you'],
      right: 1,
      then: [
        'He is quiet. So are you, for a while.',
        'It had a steam whistle. He does the whistle.',
      ],
    },
    {
      says: 'The teddy in the glass case has fallen over.',
      answers: ['Set it up again', 'It is resting'],
      right: 0,
      then: [
        'It has sat there since 1904. Now it sits again.',
        'Somebody reports a dead bear.',
      ],
    },
    {
      says: 'Closing time. One visitor is still in the yellow box.',
      answers: ['Lock up', 'Switch the light off and on'],
      right: 1,
      then: [
        'They call at nine. And at ten.',
        'They come down, and are happy.',
      ],
    },
  ],
  night: [
    {
      says: 'Something rattles at the back door.',
      answers: ['Shine a light on it', 'Say “Hello?”'],
      right: 0,
      then: [
        'A hedgehog. It eats on, in a better light.',
        'It says nothing. It is a hedgehog.',
      ],
    },
    {
      says: 'The coffee machine is blinking.',
      answers: ['Blink back', 'Descale it'],
      right: 1,
      then: ['It wins.', 'It purrs. The early shift will love you.'],
    },
    {
      says: 'It is quiet. Too quiet.',
      answers: ['Do a round', 'Enjoy it'],
      right: 0,
      then: [
        'One window was open. Now it is not.',
        'It was the window. It is cold in here now.',
      ],
    },
    {
      says: 'The alarm says “Error 7”.',
      answers: ['Press everything', 'Read the manual'],
      right: 1,
      then: [
        'Now it says “Error 8”.',
        'Error 7: somebody has pressed everything.',
      ],
    },
    {
      says: 'A taxi driver wants to talk about life.',
      answers: ['Listen', '“I am working”'],
      right: 0,
      then: [
        'They used to be a dancer. You get their sandwich.',
        '“So am I,” they say.',
      ],
    },
    {
      says: 'Your eyes are closing.',
      answers: ['Only for a second', 'Walk up and down'],
      right: 1,
      then: [
        'That was nine minutes. There is a camera.',
        'Eleven thousand steps. There is a camera.',
      ],
    },
  ],
}

/** For the jobs from the Agentur für Arbeit, which are never the same for long. */
const MOMENTS_IN_ANY_JOB: ReadonlyArray<Moment> = [
  {
    says: '“Mahlzeit,” says somebody. It is ten in the morning.',
    answers: ['“Mahlzeit”', '“Good morning”'],
    right: 0,
    then: ['You belong here now.', 'They look at the clock, and then at you.'],
  },
  {
    says: 'The boss asks if you have a minute.',
    answers: ['“Of course”', '“One”'],
    right: 1,
    then: ['It takes forty.', 'It takes one. They respect you.'],
  },
  {
    says: 'There is a form for what you have just done.',
    answers: ['Fill it in', 'You have done nothing'],
    right: 0,
    then: [
      'It is the first one this year. They frame it.',
      'There is a form for that as well.',
    ],
  },
  {
    says: 'Somebody has eaten your yoghurt.',
    answers: ['Let it go', 'Write a note'],
    right: 1,
    then: [
      'Tomorrow it is your sandwich.',
      'You get an answer, and a new yoghurt.',
    ],
  },
  {
    says: 'Somebody new asks how this works. You started today.',
    answers: ['Explain it with confidence', '“No idea”'],
    right: 0,
    then: [
      'It is all wrong, but you are both faster now.',
      'They ask somebody else. You listen in.',
    ],
  },
]

type Shift = { name: string; endsAt: number; answered?: number }

/** How long a shift takes, also one from the Agentur für Arbeit. */
export const shiftLengthOf = ({ name }: Pick<Shift, 'name'>) => {
  const job = jobNamed(name)
  return job
    ? durationOf(job)
    : (SHIFTS.find((shift) => shift.name === name)?.durationMs ?? 0)
}

/**
 * What happens at work right now, or null. Counted from the end of the shift, so
 * that nothing has to be stored: number 0 is the last one.
 */
export function momentAt(
  shift: Shift,
  now: number,
  late = 0,
): { number: number; moment: Moment } | null {
  const left = shift.endsAt - now
  if (left <= 0) return null
  const number = Math.ceil(left / MOMENT_EVERY_MS) - 1
  const opened = (number + 1) * MOMENT_EVERY_MS
  if (opened > shiftLengthOf(shift)) return null
  if (opened - left > MOMENT_OPEN_MS + late) return null
  if (shift.answered === number) return null
  const job = SHIFTS.find(({ name }) => name === shift.name)
  const list = (job && AT_WORK[job.id]) ?? MOMENTS_IN_ANY_JOB
  // Every shift starts somewhere else in the list, and none repeats before the end.
  const first = Math.floor(shift.endsAt / 1000)
  return { number, moment: list[(first + number) % list.length] }
}

/** The same for an answer that has just arrived. */
export const momentOfAnswer = (shift: Shift, now: number) =>
  momentAt(shift, now, ANSWER_MAY_BE_LATE_MS)
