import { v } from 'convex/values'
import { parkingValidator } from '../driving.ts'

export const driving = {
  parkedCar: parkingValidator.fields,
  carDriver: { userId: v.id('users'), startedAt: v.number() },
}
