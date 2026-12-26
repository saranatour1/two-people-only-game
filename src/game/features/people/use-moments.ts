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
  found: ReadonlyArray<string> | undefined,
  onMoment: (eggId: string) => Promise<boolean>,
) {
  const latest = useRef({ game, found, onMoment })
  latest.current = { game, found, onMoment }
  const isNew = (eggId: string) =>
    latest.current.found?.includes(eggId) === false
  const place = game?.place
  const petIsHome = game?.petAt?.at === 'flat' || game?.petAt?.at === 'lap'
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
      if (isNew('train')) void latest.current.onMoment('train')
    }, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [place])

  useEffect(() => {
    if (place !== 'flat' || !petIsHome || !partnerIsHere) return
    let since: number | null = null
    let isFirstDance = false
    const timer = setInterval(() => {
      const theirs = latest.current.game?.partner?.now()?.gesture?.id
      if (!isDancing(mover.doing?.id) || !isDancing(theirs)) {
        since = null
        return
      }
      if (since === null) {
        since = performance.now()
        isFirstDance = isNew('dance')
      }
      if (!isFirstDance || performance.now() - since < DANCE_LASTS_MS) return
      isFirstDance = false
      void latest.current.onMoment('dance').then((isTold) => {
        if (!isTold) since = null
      })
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
          if (isNew('accent')) void latest.current.onMoment('accent')
        }, ANSWERS_AFTER_MS),
      )
    })
    return () => {
      stop()
      timers.forEach(clearTimeout)
    }
  }, [place, petIsHome, species])
}
