import { tone } from '../../sound'
import { hiss } from '../bath/sounds'

export const whoosh = () => hiss(1900, 0.8, 0.35, [0.02, 0.16, 0])
/** The float lands, or something small touches it. */
export const plop = (volume = 1) =>
  hiss(620, 2.4, 0.22, [0.5 * volume, 0.12 * volume, 0])
export const splash = () => hiss(900, 0.5, 0.8, [0.5, 0.3, 0.12, 0.05, 0])
/** One tooth of the reel. */
export const click = () => hiss(3600, 6, 0.03, [0.3, 0])
export const snap = () => hiss(2400, 1.2, 0.12, [0.7, 0.1, 0])
/** The bell on the rod, which rings twice. */
export const ring = () => {
  tone(2100, 0, 0.5, 0.12)
  tone(2350, 0.14, 0.6, 0.12)
}
