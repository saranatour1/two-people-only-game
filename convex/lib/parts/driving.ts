import { v } from 'convex/values'
import { parkingValidator } from '../driving.ts'
import type { home } from '../driving.ts'
import { definePart } from './part.ts'

export const driving = definePart<typeof home.type>()({
  kinds: {
    parkedCar: parkingValidator.fields,
    carDriver: { userId: v.id('users'), startedAt: v.number() },
  },
  toRows: ({ parked, driver }) => ({
    parkedCar: parked,
    carDriver: driver && { userId: driver.id, startedAt: driver.since },
  }),
  fromRows: ({ parkedCar: [car], carDriver: [driver] }) => ({
    parked: car && { x: car.x, z: car.z, turn: car.turn },
    driver: driver && { id: driver.userId, since: driver.startedAt },
  }),
})
