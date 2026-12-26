import type { anger as rows } from '../rows/anger.ts'
import type { ObjectType } from 'convex/values'
import type { Grudge, Scene, home } from '../anger.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

const grudgeRow = ({ id, kind, itemId, at }: Grudge) => ({
  grudgeId: id,
  reason: kind,
  itemId,
  happenedAt: at,
})
const grudgeFrom = ({
  grudgeId,
  reason,
  itemId,
  happenedAt,
}: ObjectType<(typeof rows)['shownGrudge']>): Grudge => ({
  id: grudgeId,
  kind: reason,
  itemId,
  at: happenedAt,
})

export const anger = definePart<typeof home.type, typeof rows>({
  toRows: ({ moods, petMoods, scene, arms, pillow, gifts, vaseAt }) => ({
    atPartner: ofUsers(moods, ({ level, at, relievedAt, silent, sorry }) => ({
      level,
      measuredAt: at,
      relievedAt,
      isSilent: silent,
      apology: sorry,
    })),
    grudgeAtPartner: ofUsers(moods, ({ grudges }) => ({ grudges })).flatMap(
      ({ userId, grudges }) =>
        grudges.map((one, position) => ({
          userId,
          ...grudgeRow(one),
          position,
        })),
    ),
    atPet: ofUsers(petMoods, ({ level, at, relievedAt }) => ({
      level,
      measuredAt: at,
      relievedAt,
    })),
    grudgeAtPet: ofUsers(petMoods, ({ grudges }) => ({ grudges })).flatMap(
      ({ userId, grudges }) =>
        grudges.map(({ kind, itemId, at }, position) => ({
          userId,
          reason: kind,
          itemId,
          happenedAt: at,
          position,
        })),
    ),
    scene: scene && {
      userId: scene.by,
      sceneId: scene.id,
      name: scene.kind,
      gift: scene.kind === 'gift' ? scene.gift : undefined,
      happenedAt: scene.at,
    },
    pillowThrow:
      scene?.kind === 'pillow'
        ? {
            fromX: scene.from.x,
            fromZ: scene.from.z,
            x: scene.to.x,
            z: scene.to.z,
          }
        : undefined,
    hugStand:
      scene?.kind === 'hug'
        ? ofUsers(scene.stands, ({ x, z, turn }) => ({ x, z, turn }))
        : undefined,
    shownGrudge: scene?.kind === 'show' ? grudgeRow(scene.grudge) : undefined,
    openArms: arms && { userId: arms.by, happenedAt: arms.at },
    pillowOnFloor: pillow,
    giftInHand: ofUsers(gifts, (one) => ({ gift: one })),
    flowersInVase: vaseAt === undefined ? undefined : { happenedAt: vaseAt },
  }),
  fromRows: ({
    atPartner: angerAtPartner,
    grudgeAtPartner,
    atPet: angerAtPet,
    grudgeAtPet,
    scene: [scene],
    pillowThrow: [thrown],
    hugStand,
    shownGrudge: [shown],
    openArms: [arms],
    pillowOnFloor: [pillow],
    giftInHand,
    flowersInVase: [flowers],
  }) => {
    const sceneNow = (): Scene | undefined => {
      if (!scene) return undefined
      const { name, gift: given } = scene
      const played = {
        id: scene.sceneId,
        by: scene.userId,
        at: scene.happenedAt,
      }
      switch (name) {
        case 'pillow':
          return (
            thrown && {
              ...played,
              kind: name,
              from: { x: thrown.fromX, z: thrown.fromZ },
              to: { x: thrown.x, z: thrown.z },
            }
          )
        case 'hug':
          return {
            ...played,
            kind: name,
            stands: byUser(hugStand, ({ x, z, turn }) => ({ x, z, turn })),
          }
        case 'gift':
          return given && { ...played, kind: name, gift: given }
        case 'show':
          return shown && { ...played, kind: name, grudge: grudgeFrom(shown) }
        default:
          return { ...played, kind: name }
      }
    }
    return {
      moods: byUser(angerAtPartner, (mood) => ({
        level: mood.level,
        at: mood.measuredAt,
        grudges: inOrder(
          grudgeAtPartner.filter(({ userId }) => userId === mood.userId),
        ).map(grudgeFrom),
        relievedAt: mood.relievedAt,
        silent: mood.isSilent,
        sorry: mood.apology,
      })),
      petMoods: byUser(angerAtPet, (mood) => ({
        level: mood.level,
        at: mood.measuredAt,
        grudges: inOrder(
          grudgeAtPet.filter(({ userId }) => userId === mood.userId),
        ).map(({ reason, itemId, happenedAt }) => ({
          kind: reason,
          itemId,
          at: happenedAt,
        })),
        relievedAt: mood.relievedAt,
      })),
      scene: sceneNow(),
      arms: arms && { by: arms.userId, at: arms.happenedAt },
      pillow: pillow && { x: pillow.x, z: pillow.z },
      gifts: byUser(giftInHand, (one) => one.gift),
      vaseAt: flowers?.happenedAt,
    }
  },
})
