import { asset } from '~/assets'
const RECORDING_FILES = {
  meow: ['meow-1', 'meow-2', 'meow-3', 'meow-4'],
  yowl: ['yowl-1', 'yowl-2', 'yowl-3'],
  purr: ['purr-1', 'purr-2'],
  growl: ['growl'],
  hiss: ['hiss'],
  bark: ['bark'],
  'dog-growl': ['dog-growl'],
  psps: ['psps-1', 'psps-2'],
  door: ['door'],
  slam: ['slam'],
  'car-door': ['car-door'],
  'car-start': ['car-start'],
  'car-idle': ['car-idle'],
  'car-revs': ['car-revs'],
  'car-stop': ['car-stop'],
  'scooter-motor': ['scooter-motor'],
  freewheel: ['freewheel'],
  'bike-bell': ['bike-bell'],
  'kickstand-up': ['kickstand-up'],
  'kickstand-down': ['kickstand-down'],
} satisfies Record<string, ReadonlyArray<string>>
export type Recording = keyof typeof RECORDING_FILES

export const PURR_SECONDS = 4.2

const loaded = new Map<string, AudioBuffer>()
let loading = false

export function loadRecordings() {
  if (loading) return
  loading = true
  const decoder = new OfflineAudioContext(1, 1, 44_100)
  for (const file of Object.values(RECORDING_FILES).flat())
    void fetch(asset(`/sounds/${file}.mp3`), { priority: 'low' })
      .then((answer) => {
        if (!answer.ok) throw new Error(`${file}: ${answer.status}`)
        return answer.arrayBuffer()
      })
      .then((bytes) => decoder.decodeAudioData(bytes))
      .then((buffer) => loaded.set(file, buffer))
      .catch((problem: unknown) => console.warn('No sound', problem))
}

export function takeOf(recording: Recording) {
  const files = RECORDING_FILES[recording]
  return loaded.get(files[Math.floor(Math.random() * files.length)])
}
