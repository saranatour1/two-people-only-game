import { outsideAt } from '../../../../convex/lib/fishing'
import type { Verdict } from '../../../../convex/lib/fishing'
import type { Pace } from '../../../../convex/lib/fishing'
import type { Miss, Phase } from './line'
import { isPraised } from './own'

const grams = new Intl.NumberFormat('en-US', { style: 'unit', unit: 'gram' })
const kilos = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'kilogram',
  maximumFractionDigits: 1,
})
const centimetres = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'centimeter',
})
export const formatWeight = (weight: number) =>
  weight < 1_000 ? grams.format(weight) : kilos.format(weight / 1_000)
export const formatLong = (cm: number) => centimetres.format(cm)

export function outsideLine(at: number) {
  const { season, sky } = outsideAt(at)
  return `${season.name}: ${season.says} ${sky.name}: ${sky.says}`
}

export const MISSED: Record<Miss, string> = {
  early: 'Too early. Wait until the float goes under.',
  nibble: 'That was only a nibble. Wait until it goes under.',
  late: 'Too late. It ate the bait and left.',
  snap: 'The line snapped. Let go before the bar is full.',
  slack: 'The line hung loose and it got away. Keep reeling.',
}

const RUNS: Record<Pace, string> = {
  slow: 'It leans on the line. Let go until it gives in.',
  steady: 'It pulls! Let go until it calms down.',
  quick: 'It darts away! Let go, quickly.',
}

export function hintFor(phase: Phase, pace: Pace): string {
  switch (phase.is) {
    case 'ready':
      return 'Hold to swing the rod back, then let go.'
    case 'swing':
      return 'Let go to cast. A longer swing goes further.'
    case 'fly':
    case 'wait':
      return 'Wait until the float goes under.'
    case 'bite':
      return 'Now! Press it!'
    case 'fight':
      if (phase.runs) return RUNS[pace]
      return isPraised(phase)
        ? 'Perfect strike! It is half tired already.'
        : 'Hold to reel it in. The reel speeds up.'
    case 'landed':
      return ''
  }
}

export const verdictOn = (pet: string, verdict: Verdict) =>
  ({
    loved: `${pet} loves it.`,
    ate: `${pet} eats it.`,
    refused: `${pet} will not touch it.`,
  })[verdict]
