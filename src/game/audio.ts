import { useSyncExternalStore } from 'react'

const VOLUME_KEY = 'volume'
const watchers = new Set<() => void>()
let volume: number | undefined
let speakers: { audio: AudioContext; volume: GainNode } | undefined

export function getVolume() {
  if (volume === undefined) {
    const kept = Number.parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
    volume = kept >= 0 && kept <= 1 ? kept : 1
  }
  return volume
}
const strength = () => getVolume() ** 2

export function setVolume(to: number) {
  volume = Math.min(1, Math.max(0, to))
  localStorage.setItem(VOLUME_KEY, String(volume))
  speakers?.volume.gain.setTargetAtTime(
    strength(),
    speakers.audio.currentTime,
    0.03,
  )
  watchers.forEach((tell) => tell())
}

export const changeVolume = (by: number) =>
  setVolume(Math.round((getVolume() + by) * 100) / 100)

export const useVolume = () =>
  useSyncExternalStore((tell) => {
    watchers.add(tell)
    return () => watchers.delete(tell)
  }, getVolume)

export function openAudio(): AudioContext {
  if (speakers) return speakers.audio
  const audio = new AudioContext()
  const master = audio.createGain()
  master.gain.value = strength()
  master.connect(audio.destination)
  Object.defineProperty(audio, 'destination', { value: master })
  speakers = { audio, volume: master }
  const wake = () => {
    if (audio.state !== 'running') void audio.resume()
  }
  window.addEventListener('pointerdown', wake)
  window.addEventListener('keydown', wake)
  return audio
}
