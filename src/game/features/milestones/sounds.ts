import { tone } from '../../sound'

export const stuckOn = () => {
  tone(170, 0, 0.09, 0.16)
  tone(620, 0.02, 0.05, 0.04)
}
