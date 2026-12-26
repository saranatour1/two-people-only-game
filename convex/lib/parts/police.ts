import type { police as rows } from '../rows/police.ts'
import type { PoliceHome } from '../police.ts'
import { definePart, ofUsers } from './part.ts'
import { forEachUser } from './users.ts'

export const police = definePart<PoliceHome, typeof rows>({
  toRows: ({ visit, music, cones, paintedAt, marks, players }) => {
    const everyone = ofUsers(players, (player) => player)
    return {
      visit: visit && {
        userId: visit.suspect,
        happenedAt: visit.at,
        offenceNames: visit.kinds,
        money: visit.fine,
        isOpened: visit.opened,
        excuses: visit.excuses,
        failedExcuses: visit.failed,
        partnerSaid: visit.partner,
      },
      loudMusic: music && { userId: music.by, happenedAt: music.at },
      record: { coneCount: cones, wallMarkCount: marks, paintedAt },
      crime: everyone.flatMap(({ userId, done = {} }) =>
        Object.entries(done).map(([name, happenedAt]) => ({
          userId,
          name,
          happenedAt,
        })),
      ),
      news: everyone.flatMap(({ userId, news }) =>
        news ? { userId, text: news.text, happenedAt: news.at } : [],
      ),
      jailCell: everyone.flatMap(({ userId, cell }) =>
        cell
          ? {
              userId,
              endsAt: cell.until,
              tunesPlayed: cell.tunes,
              notes: cell.notes,
              happenedAt: cell.at,
            }
          : [],
      ),
    }
  },
  fromRows: ({
    visit: [visit],
    loudMusic: [music],
    record: [record],
    crime,
    news: policeNews,
    jailCell,
  }) => ({
    visit: visit && {
      at: visit.happenedAt,
      suspect: visit.userId,
      kinds: visit.offenceNames,
      fine: visit.money,
      opened: visit.isOpened,
      excuses: visit.excuses,
      failed: visit.failedExcuses,
      partner: visit.partnerSaid,
    },
    music: music && { by: music.userId, at: music.happenedAt },
    cones: record?.coneCount,
    marks: record?.wallMarkCount,
    paintedAt: record?.paintedAt,
    players: forEachUser([crime, policeNews, jailCell], (isTheirs) => {
      const crimes = crime.filter(isTheirs)
      const news = policeNews.find(isTheirs)
      const cell = jailCell.find(isTheirs)
      return {
        done:
          crimes.length === 0
            ? undefined
            : Object.fromEntries(
                crimes.map(({ name, happenedAt }) => [name, happenedAt]),
              ),
        news: news && { text: news.text, at: news.happenedAt },
        cell: cell && {
          until: cell.endsAt,
          tunes: cell.tunesPlayed,
          notes: cell.notes,
          at: cell.happenedAt,
        },
      }
    }),
  }),
})
