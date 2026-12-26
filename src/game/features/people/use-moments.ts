import { useEffect, useRef } from 'react'
import { serverNow } from '../../clock'
import { mover, walker } from '../../world/walker'
import { toot } from '../death/sound'
import type { FeatureGame } from '../feature'
import { onSent } from '../messages/sent'
import { call } from '../walkies/sounds'
import { isDancing, isInAnimal, isTrainNear } from './moments'

const LOOKS_EVERY_MS = 300
const DANCE_LASTS_MS = 3_000
const WAVE_COUNTS_FOR_MS = 3_000
const ANSWERS_AFTER_MS = 700

export function useMoments(
  game: FeatureGame | null,
  onMoment: (eggId: string) => void,
) {
  const latest = useRef({ game, onMoment })
  latest.current = { game, onMoment }
  const place = game?.place
  const petIsHome = game?.petAt?.at === 'flat'
  const partnerIsHere =
    game?.partner?.online === true && game.partner.spot?.place === place

  useEffect(() => {
    if (place !== 'town') return
    let seen = mover.count
    let wavedAt = -Infinity
    const timer = setInterval(() => {
      const now = serverNow()
      if (mover.count !== seen) {
        seen = mover.count
        if (mover.doing?.id === 'wave') wavedAt = now
      }
      if (now - wavedAt > WAVE_COUNTS_FOR_MS || !isTrainNear(walker, now))
        return
      wavedAt = -Infinity
      toot()
      latest.current.onMoment('train')
    }, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [place])

  useEffect(() => {
    if (place !== 'flat' || !petIsHome || !partnerIsHere) return
    let since: number | null = null
    const timer = setInterval(() => {
      const theirs = latest.current.game?.partner?.now()?.gesture?.id
      if (!isDancing(mover.doing?.id) || !isDancing(theirs)) {
        since = null
        return
      }
      since ??= performance.now()
      if (performance.now() - since < DANCE_LASTS_MS) return
      clearInterval(timer)
      latest.current.onMoment('dance')
    }, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [place, petIsHome, partnerIsHere])

  const species = game?.house.species
  useEffect(() => {
    if (place !== 'flat' || !petIsHome || !species) return
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const stop = onSent((message) => {
      if (!isInAnimal(message, species)) return
      timers.add(
        setTimeout(() => {
          call(species, 0.8)
          latest.current.onMoment('accent')
        }, ANSWERS_AFTER_MS),
      )
    })
    return () => {
      stop()
      timers.forEach(clearTimeout)
    }
  }, [place, petIsHome, species])
}
