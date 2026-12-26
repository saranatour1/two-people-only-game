import { v } from 'convex/values'

const item = { itemId: v.string() }

export const tastes = { lovedFood: item, okayFood: item, lovedToy: item }
