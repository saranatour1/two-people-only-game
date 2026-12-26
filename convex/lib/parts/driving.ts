import type { driving as rows } from '../rows/driving.ts'
import type { home } from '../driving.ts'
import { definePart } from './part.ts'

export const driving = definePart<typeof home.type, typeof rows>({
  toRows: ({ parked, driver }) => ({
    parkedCar: parked,
    carDriver: driver && { userId: driver.id, startedAt: driver.since },
  }),
  fromRows: ({ parkedCar: [car], carDriver: [driver] }) => ({
    parked: car && { x: car.x, z: car.z, turn: car.turn },
    driver: driver && { id: driver.userId, since: driver.startedAt },
  }),
})
