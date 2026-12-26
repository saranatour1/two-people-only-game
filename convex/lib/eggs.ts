export const EGGS: ReadonlyArray<{
  id: string
  found: string
  diary?: string
}> = [
  { id: 'window', found: 'You looked out. Grandma Hilde looked in.' },
  { id: 'sign', found: 'Someone wrote under “Bitte leise”: “I heard that.”' },
  { id: 'gnome', found: 'A garden gnome. It was facing the other way before.' },
  { id: 'duck', found: 'A rubber duck, far from any bath.' },
  { id: 'cone', found: 'A traffic cone wearing a scarf. It looks employed.' },
  {
    id: 'pumpkin',
    found: 'Gerlinde. The pumpkin. She has a better view than you.',
  },
  {
    id: 'suitcase',
    found:
      'A small suitcase with a cat’s passport in it. The photo is furious.',
  },
  { id: 'pawn', found: 'A chess piece from the museum, on the run.' },
  {
    id: 'lodger',
    found: 'The garden gnome. He lives here now. He is not on the lease.',
  },
  {
    id: 'bielefeld',
    found: 'A sign to Bielefeld. The town hall says there is no such sign.',
  },
  {
    id: 'sheep',
    found:
      'A Heidschnucke, out alone at night. It asks you not to tell anyone.',
  },
  {
    id: 'train',
    found: 'You waved, and the train driver waved back. Loudly.',
    diary: 'waved at a train. The driver waved back, loudly.',
  },
  {
    id: 'dance',
    found: 'You both danced. Someone with four legs is embarrassed for you.',
    diary: 'danced at home, and not alone. The pet looked away.',
  },
  {
    id: 'accent',
    found: 'You wrote it in animal. Your accent is terrible.',
    diary: 'wrote a message in animal. The accent was terrible.',
  },
]
