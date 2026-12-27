export const FIRST_SCANS = [
  'parquet',
  'plaster',
  'floor-tiles',
  'wall-tiles',
] as const
export const LATER_SCANS = ['oak', 'linen', 'teddy', 'stone'] as const
export const VIEW = '/textures/view.webp'

export const PERSON_MODELS = ['rig', 'moves'] as const
export const FLAT_MODELS = [
  'boots',
  'basket',
  'nightstand',
  'shelves',
  'books',
  'plant-small',
  'clock',
  'plant-tall',
  'table',
  'chair',
  'desk-lamp',
  'stove',
  'pan',
  'cutting-board',
  'croissant',
  'kettle',
  'wine',
  'bowl',
  'apple',
  'tea-set',
  'sofa',
  'pillows',
  'coffee-table',
  'cabinet',
  'plant-leafy',
  'drawers',
  'easy-chair',
  'side-table',
  'ceiling-lamp',
  'frame-b',
  'box',
] as const
const ARMCHAIR = 'armchair'

export const scanFiles = (scan: string) =>
  ['color', 'normal', 'arm'].map((kind) => `/textures/${scan}-${kind}.webp`)
export const modelFile = (name: string) => `/models/${name}.glb`
export const lightFile = (name: string) => `/light/${name}.hdr`

/** What the flat always needs, in the order it should arrive. */
export const FLAT_FILES: ReadonlyArray<string> = [
  ...FIRST_SCANS.flatMap(scanFiles),
  VIEW,
  lightFile('room'),
  ...[...PERSON_MODELS, ...FLAT_MODELS, ARMCHAIR].map(modelFile),
  ...LATER_SCANS.flatMap(scanFiles),
]
