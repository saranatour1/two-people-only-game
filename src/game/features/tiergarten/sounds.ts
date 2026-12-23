/** Birds, made on the spot like the sounds in game/sound.ts. */
let audio: AudioContext | undefined

/** One whistle that slides from one pitch to another. */
function whistle(
  from: number,
  to: number,
  { after, length, volume }: { after: number; length: number; volume: number },
) {
  audio ??= new AudioContext()
  const start = audio.currentTime + after
  const voice = audio.createOscillator()
  const loudness = audio.createGain()
  voice.type = 'sine'
  voice.frequency.setValueAtTime(from, start)
  voice.frequency.exponentialRampToValueAtTime(to, start + length)
  loudness.gain.setValueAtTime(0.0001, start)
  loudness.gain.exponentialRampToValueAtTime(volume, start + length * 0.25)
  loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
  voice.connect(loudness).connect(audio.destination)
  voice.start(start)
  voice.stop(start + length + 0.02)
}

type Song = (volume: number) => void
const SONGS: ReadonlyArray<Song> = [
  // A great tit, which only knows two notes and is proud of both.
  (volume) => {
    for (let i = 0; i < 4; i++) {
      whistle(4300, 4200, { after: i * 0.34, length: 0.13, volume })
      whistle(3300, 3250, { after: i * 0.34 + 0.16, length: 0.14, volume })
    }
  },
  // A chaffinch runs down the stairs.
  (volume) => {
    for (let i = 0; i < 9; i++)
      whistle(5200 - i * 260, 4300 - i * 220, {
        after: i * 0.1,
        length: 0.08,
        volume: volume * (0.5 + i * 0.06),
      })
    whistle(2600, 4400, { after: 0.95, length: 0.2, volume })
  },
  // A blackbird takes its time.
  (volume) => {
    for (const [after, from, to, length] of [
      [0, 1900, 2300, 0.22],
      [0.28, 2300, 1750, 0.26],
      [0.62, 2050, 2650, 0.18],
      [0.86, 2650, 2100, 0.3],
    ])
      whistle(from, to, { after, length, volume })
  },
]

/** Somebody up in a tree has something to say. */
export function birdsong(volume = 0.02) {
  SONGS[Math.floor(Math.random() * SONGS.length)](
    volume * (0.4 + Math.random() * 0.6),
  )
}
