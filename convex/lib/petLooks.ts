/** The pets waiting to be adopted. Shared by the server and the client. */
export type PetLook = {
  /** Also the file name of its coat and its picture. */
  id: string
  species: 'cat' | 'dog'
  name: string
  /** The model that wears this coat. */
  body:
    | 'cat'
    | 'maine-coon'
    | 'sphynx'
    | 'golden-retriever'
    | 'labrador'
    | 'german-shepherd'
    | 'husky'
    | 'dachshund'
    | 'mixed-breed'
}

// prettier-ignore
export const PET_LOOKS: ReadonlyArray<PetLook> = [
  { id: 'ginger-cat', species: 'cat', name: 'Ginger cat', body: 'cat' },
  { id: 'brown-tabby', species: 'cat', name: 'Brown tabby', body: 'cat' },
  { id: 'grey-cat', species: 'cat', name: 'Grey cat', body: 'cat' },
  { id: 'black-cat', species: 'cat', name: 'Black cat', body: 'cat' },
  { id: 'tuxedo-cat', species: 'cat', name: 'Tuxedo cat', body: 'cat' },
  { id: 'white-cat', species: 'cat', name: 'White cat', body: 'cat' },
  { id: 'calico-cat', species: 'cat', name: 'Calico cat', body: 'cat' },
  { id: 'maine-coon', species: 'cat', name: 'Brown Maine Coon', body: 'maine-coon' },
  { id: 'red-maine-coon', species: 'cat', name: 'Red Maine Coon', body: 'maine-coon' },
  { id: 'silver-maine-coon', species: 'cat', name: 'Silver Maine Coon', body: 'maine-coon' },
  { id: 'black-maine-coon', species: 'cat', name: 'Black Maine Coon', body: 'maine-coon' },
  { id: 'white-maine-coon', species: 'cat', name: 'White Maine Coon', body: 'maine-coon' },
  { id: 'sphynx', species: 'cat', name: 'Sphynx', body: 'sphynx' },
  { id: 'golden-retriever', species: 'dog', name: 'Golden retriever', body: 'golden-retriever' },
  { id: 'cream-retriever', species: 'dog', name: 'Cream retriever', body: 'golden-retriever' },
  { id: 'yellow-labrador', species: 'dog', name: 'Yellow labrador', body: 'labrador' },
  { id: 'chocolate-labrador', species: 'dog', name: 'Brown labrador', body: 'labrador' },
  { id: 'black-labrador', species: 'dog', name: 'Black labrador', body: 'labrador' },
  { id: 'german-shepherd', species: 'dog', name: 'German shepherd', body: 'german-shepherd' },
  { id: 'husky', species: 'dog', name: 'Husky', body: 'husky' },
  { id: 'red-dachshund', species: 'dog', name: 'Red dachshund', body: 'dachshund' },
  { id: 'black-dachshund', species: 'dog', name: 'Black and tan dachshund', body: 'dachshund' },
  { id: 'mixed-breed', species: 'dog', name: 'Mixed breed', body: 'mixed-breed' },
]

/** Too big for a lap. These lie across the sofa instead, with their front on you. */
const TOO_BIG_FOR_LAP: ReadonlyArray<PetLook['body']> = [
  'golden-retriever',
  'labrador',
  'german-shepherd',
  'husky',
  'mixed-breed',
]
export const isBig = (look: string | undefined) =>
  TOO_BIG_FOR_LAP.includes(findPetLook(look).body)

/** Flats from before there was a choice have the first cat. */
export const findPetLook = (id: string | undefined): PetLook =>
  PET_LOOKS.find((look) => look.id === id) ?? PET_LOOKS[0]
