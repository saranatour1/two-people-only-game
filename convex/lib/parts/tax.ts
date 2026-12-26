import type { tax as rows } from '../rows/tax.ts'
import type { Tax } from '../tax.ts'
import { inOrder } from './lists.ts'
import { byUser, definePart, ofUsers } from './part.ts'

export const tax = definePart<Tax, typeof rows>({
  toRows: ({ earned, answers, piles = {}, signed, sent, news, ...year }) => ({
    year: {
      year: year.year,
      startedAt: year.since,
      months: year.months,
      isTogether: year.together,
      commuteChoice: answers?.way,
      sofaChoice: answers?.sofa,
      petChoice: answers?.pet,
      signedByUserIds: signed?.length ? signed : undefined,
      reminders: year.reminders,
      remindedAt: year.remindedAt,
    },
    earnings: ofUsers(earned, ({ gross, net }) => ({
      payBeforeTax: gross,
      pay: net,
    })),
    receipt: Object.entries(piles).map(([receiptId, pile]) => ({
      receiptId,
      pile,
    })),
    return: sent && {
      userId: sent.by,
      code: sent.id,
      year: sent.year,
      wages: sent.base.wages,
      taxPaid: sent.base.paid,
      taxOwed: sent.base.owed,
      workers: sent.base.workers,
      isTogether: sent.together,
      isForged: sent.forged,
      postedAt: sent.postedAt,
      answeredCount: sent.answered,
      isDecided: sent.decided,
      isGuessed: sent.guessed,
    },
    claim: sent?.claims.map((claim, position) => ({
      claimId: claim.id,
      pile: claim.pile,
      text: claim.what,
      money: claim.amount,
      question: claim.asks,
      isStruck: claim.struck,
      position,
    })),
    question: sent?.questions?.map(({ id, claim, pet }, position) => ({
      question: id,
      claimId: claim,
      petAnswer: pet,
      position,
    })),
    answer: ofUsers(sent?.said, (answer) => ({ answer })),
    news: news && { text: news.text, happenedAt: news.at },
  }),
  fromRows: ({
    year: [year],
    earnings: taxEarnings,
    receipt: taxReceipt,
    return: [sent],
    claim: taxClaim,
    question: taxQuestion,
    answer: taxAnswer,
    news: [news],
  }) => ({
    year: year?.year,
    since: year?.startedAt,
    months: year?.months,
    earned: byUser(taxEarnings, ({ payBeforeTax, pay }) => ({
      gross: payBeforeTax,
      net: pay,
    })),
    together: year?.isTogether,
    answers: {
      way: year?.commuteChoice,
      sofa: year?.sofaChoice,
      pet: year?.petChoice,
    },
    piles: Object.fromEntries(
      taxReceipt.map(({ receiptId, pile }) => [receiptId, pile]),
    ),
    signed: year?.signedByUserIds,
    reminders: year?.reminders,
    remindedAt: year?.remindedAt,
    sent: sent && {
      id: sent.code,
      year: sent.year,
      by: sent.userId,
      base: {
        wages: sent.wages,
        paid: sent.taxPaid,
        owed: sent.taxOwed,
        workers: sent.workers,
      },
      together: sent.isTogether,
      claims: inOrder(taxClaim).map((claim) => ({
        id: claim.claimId,
        pile: claim.pile,
        what: claim.text,
        amount: claim.money,
        asks: claim.question,
        struck: claim.isStruck,
      })),
      forged: sent.isForged,
      postedAt: sent.postedAt,
      questions:
        taxQuestion.length === 0
          ? undefined
          : inOrder(taxQuestion).map(({ question, claimId, petAnswer }) => ({
              id: question,
              claim: claimId,
              pet: petAnswer,
            })),
      answered: sent.answeredCount,
      said: byUser(taxAnswer, ({ answer }) => answer),
      decided: sent.isDecided,
      guessed: sent.isGuessed,
    },
    news: news && { text: news.text, at: news.happenedAt },
  }),
})
