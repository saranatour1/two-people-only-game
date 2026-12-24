import { findPetLook } from '../../convex/lib/petLooks'

/** Fur, muzzle and markings of every coat, for the drawings of your pet. */
const COAT_COLORS: Record<string, [fur: string, light: string, dark: string]> =
  {
    'ginger-cat': ['#eb9a55', '#fbe3c4', '#c06a2c'],
    'brown-tabby': ['#b59f80', '#f0e4cf', '#6e5a43'],
    'grey-cat': ['#9ba1a9', '#c3c8ce', '#747b85'],
    'black-cat': ['#5c5357', '#6f666a', '#443b3f'],
    'tuxedo-cat': ['#5c5357', '#fbf6ea', '#443b3f'],
    'white-cat': ['#f7f1e6', '#ffffff', '#e2d8c8'],
    'calico-cat': ['#eb9a55', '#fbf6ea', '#4a3f40'],
    'maine-coon': ['#b98a5b', '#ecd9bb', '#5f4632'],
    'red-maine-coon': ['#e39b62', '#fbe8d2', '#bb6733'],
    'silver-maine-coon': ['#d3d4d6', '#f7f6f3', '#7d8087'],
    'black-maine-coon': ['#554d52', '#696066', '#3f373b'],
    'white-maine-coon': ['#f7f1e6', '#ffffff', '#e2d8c8'],
    sphynx: ['#d9b3a4', '#efd2c5', '#b98f82'],
    'golden-retriever': ['#e8b36c', '#f8dfb4', '#cb8c45'],
    'cream-retriever': ['#efe2c8', '#fbf6ea', '#d8c49f'],
    'yellow-labrador': ['#e8cf9c', '#f7e8c6', '#cfae74'],
    'chocolate-labrador': ['#97644a', '#b07d60', '#754835'],
    'black-labrador': ['#5a5256', '#6f666a', '#443b3f'],
    'german-shepherd': ['#d69a5c', '#54494a', '#4a3f40'],
    husky: ['#8d9299', '#fbf8f1', '#6b7078'],
    'red-dachshund': ['#c4713f', '#dd9763', '#a05428'],
    'black-dachshund': ['#5a5054', '#c98650', '#443b3f'],
    'mixed-breed': ['#d8ae78', '#f6e6c8', '#8f6340'],
  }
const POINTED_EARS = ['german-shepherd', 'husky']
const DRAWN_PET_KEY = 'pet-drawn'

/**
 * Draws loading screens with your own pet. It is kept apart from the rest of the
 * last visit, because the page shows it before any of the game is there.
 */
export function drawPet(look: string | null) {
  const root = document.documentElement
  if (!look) {
    localStorage.removeItem(DRAWN_PET_KEY)
    delete root.dataset.pet
    root.style.cssText = ''
    return
  }
  const { id, species } = findPetLook(look)
  const [fur, light, dark] = COAT_COLORS[id] ?? COAT_COLORS['ginger-cat']
  const ears = species === 'cat' || POINTED_EARS.includes(id) ? 'up' : 'down'
  const pet = `${species} ${ears}`
  const colors = `--fur:${fur};--fur-light:${light};--fur-dark:${dark}`
  root.dataset.pet = pet
  root.style.cssText = colors
  try {
    localStorage.setItem(DRAWN_PET_KEY, `${pet}|${colors}`)
  } catch {
    // Then the next visit starts with the ginger cat.
  }
}

/** The same from the last visit. Runs in the page itself, ahead of the game. */
export const DRAW_LAST_PET = `try{const[p,c]=localStorage.getItem('${DRAWN_PET_KEY}').split('|'),r=document.documentElement;r.dataset.pet=p;r.style.cssText=c}catch{}`
