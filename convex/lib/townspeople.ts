/**
 * The people of the town. Shared by the server and the client, so it must stay
 * free of secrets.
 */

export type Townsperson = {
  id: string
  name: string
  /** Things they say, whether or not anyone asked. */
  opinions: ReadonlyArray<string>
  obsession: string
}

export const TOWNSPEOPLE: ReadonlyArray<Townsperson> = [
  {
    // Always at the window. She also looks after pets that got lost.
    id: 'grandma',
    name: 'Grandma Hilde',
    opinions: [
      'I saw that.',
      'You came home at 23:14. I am not judging. I am writing it down.',
      'The cat is too thin. All cats are too thin.',
    ],
    obsession: 'the street outside her window',
  },
  {
    id: 'baker',
    name: 'Uwe from the bakery',
    opinions: [
      'Bread needs time. You people need bread.',
      'Toasting it is an admission.',
      'We close at one. We have always closed at one.',
    ],
    obsession: 'sourdough',
  },
  {
    id: 'caretaker',
    name: 'Herr Brammer',
    opinions: [
      'The bins are sorted by colour. It is not a suggestion.',
      'Quiet hours are from one to three.',
      'Somebody left a bicycle in the hallway. Somebody will regret it.',
    ],
    obsession: 'the bins',
  },
  {
    id: 'barista',
    name: 'Mina',
    opinions: [
      'Oat milk costs extra. So does the look.',
      'I can draw a cat in the foam. It will look disappointed.',
      'You can sit here all day. People have.',
    ],
    obsession: 'old coffee machines',
  },
  {
    id: 'founder',
    name: 'Jannik',
    opinions: [
      'My fridge has an agent now. It ordered a second fridge.',
      'In two years nobody will walk a dog themselves.',
      'I asked the AI. It agreed with me. It always does.',
    ],
    obsession: 'AI',
  },
  {
    id: 'collector',
    name: 'Svenja',
    opinions: [
      'Do not touch the card. Do not breathe near the card.',
      'It is not a hobby, it is a pension.',
      'I have two of them. That is worse than one, somehow.',
    ],
    obsession: 'trading cards',
  },
  {
    id: 'tinkerer',
    name: 'Dieter',
    opinions: [
      'This radio is from 1962. It gets one station, and it is right.',
      'They do not make chargers like this any more.',
      'I own eleven modems. You never know.',
    ],
    obsession: 'old devices',
  },
  {
    id: 'dogwalker',
    name: 'Frau Osterloh',
    opinions: [
      'He does not bite. He considers it.',
      'A cat on a lead? Well. It is a free country.',
      'We walk at six. In the morning, of course.',
    ],
    obsession: 'step counts',
  },
  {
    id: 'cyclist',
    name: 'Malte',
    opinions: [
      'That is a cycle path. You are standing in my personal best.',
      'My bike cost more than your sofa. It is also more comfortable.',
      'Three locks. They took the saddle.',
    ],
    obsession: 'bicycle parts',
  },
  {
    id: 'pharmacist',
    name: 'Dr. Yilmaz',
    opinions: [
      'Have you tried drinking water?',
      'The internet says it is rare. The internet has not met you.',
      'I cannot sell you that for a cat.',
    ],
    obsession: 'crime novels',
  },
  {
    id: 'student',
    name: 'Leonie',
    opinions: [
      'My thesis is about silence. I cannot stop talking about it.',
      'A bottle is eight cents. Twelve bottles is lunch.',
      'I will move to Hamburg. Next year.',
    ],
    obsession: 'deposit bottles',
  },
  {
    id: 'gardener',
    name: 'Herr Petersen',
    opinions: [
      'The hedge is one metre twenty. I measured. So did he.',
      'Your cat was in my beds again. The cat knows.',
      'Rain is good. Not this rain.',
    ],
    obsession: 'a pumpkin he has given a name',
  },
]

export function findTownsperson(id: string): Townsperson | undefined {
  return TOWNSPEOPLE.find((person) => person.id === id)
}
