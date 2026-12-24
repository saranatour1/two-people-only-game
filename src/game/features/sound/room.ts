import { openAudio } from '../../audio'
import type { Place } from '../../world/levels'
import { walker } from '../../world/walker'
import type { Doing } from '../moves/moves'
import { floorAt } from './floors'
import { echo, footfall } from './sounds'
import type { Out } from './sounds'

/** How much bare walls throw back. Rooms with carpets and curtains do not. */
const ECHOES: Partial<Record<Place, number>> = {
  stairs: 0.55,
  jail: 0.45,
  'permit-office': 0.25,
  'work-office': 0.25,
  store: 0.18,
  museum: 0.15,
}

/** Null until the player has pressed something, as browsers want it. */
export function heard() {
  if (!navigator.userActivation.hasBeenActive) return null
  const audio = openAudio()
  return audio.state === 'running' ? audio : null
}

let room: { out: Out; walls: GainNode } | undefined
/** Where sounds inside a place go. */
function roomFor(audio: AudioContext, place: Place) {
  if (!room) {
    const into = audio.createGain()
    const walls = audio.createGain()
    into.connect(audio.destination)
    into.connect(walls).connect(echo(audio, 1.3)).connect(audio.destination)
    room = { out: { audio, into }, walls }
  }
  room.walls.gain.value = ECHOES[place] ?? 0
  return room.out
}

const IN_THE_AIR: ReadonlyArray<string | undefined> = ['jump', 'roll', 'hop']
/** How far away somebody's steps are half as loud. */
const HALF_AS_LOUD_AT_M = 3

/** A foot of somebody landed. Yours are the loudest, because you are there. */
export function stepped(
  place: Place,
  {
    x,
    z,
    speed,
    crouching,
    doing,
  }: {
    x: number
    z: number
    speed: number
    crouching: boolean
    doing: Doing | null
  },
) {
  const audio = heard()
  if (!audio || document.hidden || IN_THE_AIR.includes(doing?.id)) return
  const away = Math.hypot(x - walker.x, z - walker.z)
  const volume =
    (0.7 + speed * 0.13) *
    (crouching ? 0.2 : 1) *
    (HALF_AS_LOUD_AT_M / (HALF_AS_LOUD_AT_M + away))
  if (volume > 0.05)
    footfall(roomFor(audio, place), floorAt(place, { x, z }), volume)
}
