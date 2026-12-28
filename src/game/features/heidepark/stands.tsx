import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { ThingId } from '../../../../convex/lib/errands'
import { walker } from '../../world/walker'
import { Baked } from '../../world/baked'
import {
  ClosedStand,
  FarStand,
  STAND_COUNTER_M,
  Stand,
} from '../../world/stand'
import type { StandStyle } from '../../world/stand'
import { worldNow } from '../people/folk'
import { Thing } from '../people/things'
import { STALLS } from './layout'
import { staffOf } from './visits'

type Shop = {
  name: string
  style: StandStyle
  menu: ReadonlyArray<readonly [what: string, price: string]>
  sells: ReadonlyArray<ThingId>
}
const SHOPS: ReadonlyArray<Shop> = [
  {
    name: 'Backstube Vogel',
    style: {
      paint: '#7c4a2b',
      dark: '#3f2618',
      stripe: '#f1e7d2',
      tile: '#e3a72f',
    },
    menu: [
      ['Laugenbrezel', '2 €'],
      ['Käsebrötchen', '3 €'],
      ['Butterkuchen', '3 €'],
      ['Berliner', '2 €'],
    ],
    sells: ['rolls', 'cake', 'rolls'],
  },
  {
    name: 'Café Erika',
    style: {
      paint: '#7a3f73',
      dark: '#402040',
      stripe: '#f1e7d2',
      tile: '#c78abf',
    },
    menu: [
      ['Kaffee', '3 €'],
      ['Kakao mit Sahne', '4 €'],
      ['Apfelschorle', '3 €'],
      ['Heidetorte', '4 €'],
    ],
    sells: ['coffee', 'cake', 'coffee', 'coffee'],
  },
  {
    name: 'Erste Hilfe',
    style: {
      paint: '#2f6b4f',
      dark: '#173a2a',
      stripe: '#f7f7f2',
      tile: '#a9d3bd',
    },
    menu: [
      ['Pflaster', 'gratis'],
      ['Sonnencreme', '6 €'],
      ['Reisetropfen', '5 €'],
      ['Wasser', '2 €'],
    ],
    sells: ['drops', 'bag', 'drops'],
  },
  {
    name: 'Heidegarten',
    style: {
      paint: '#4d6b39',
      dark: '#28391d',
      stripe: '#f1e7d2',
      tile: '#d98ba8',
    },
    menu: [
      ['Heidehonig', '6 €'],
      ['Topferika', '4 €'],
      ['Kürbis', '5 €'],
      ['Blumenstrauß', '8 €'],
    ],
    sells: ['pumpkin', 'can', 'pumpkin'],
  },
]

const DETAILED_WITHIN_M = 45
const SIMPLE_BEYOND_M = 55
const GOODS_APART_M = 0.62

function ParkStand({ index }: { index: number }) {
  const { x, z, turn } = STALLS[index]
  const { name, style, menu, sells } = SHOPS[index]
  const [{ isOpen, isNear }, setState] = useState({
    isOpen: false,
    isNear: false,
  })
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.5
    const staff = staffOf(index)
    const opens = staff !== undefined && worldNow(staff) === 'park'
    const away = Math.hypot(walker.x - x, walker.z - z)
    const nears = away < (isNear ? SIMPLE_BEYOND_M : DETAILED_WITHIN_M)
    if (opens !== isOpen || nears !== isNear)
      setState({ isOpen: opens, isNear: nears })
  })
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]}>
      <group visible={isNear}>
        <Baked>
          <Stand name={name} style={style} menu={menu} isFreestanding />
        </Baked>
        {!isOpen && <ClosedStand />}
      </group>
      {!isNear && (
        <Baked>
          <FarStand style={style} />
        </Baked>
      )}
      {isOpen && isNear && (
        <Baked>
          {sells.map((thing, place) => (
            <group
              key={place}
              position={[
                (place - (sells.length - 1) / 2) * GOODS_APART_M + 0.4,
                STAND_COUNTER_M + 0.045,
                0.04,
              ]}
            >
              <Thing id={thing} />
            </group>
          ))}
        </Baked>
      )}
    </group>
  )
}

export const Stands = () =>
  STALLS.map((_, index) => <ParkStand key={index} index={index} />)
