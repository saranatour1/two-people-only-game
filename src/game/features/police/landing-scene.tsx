import { doorX } from '../../world/levels'
import { OFFICERS, Officer } from './officer'
import { onMat } from './places'

export default function LandingScene({ flat }: { flat: number }) {
  return onMat(doorX(flat)).map(({ x, z }, index) => (
    <Officer key={x} look={OFFICERS[index]} x={x} z={z} turn={Math.PI} />
  ))
}
