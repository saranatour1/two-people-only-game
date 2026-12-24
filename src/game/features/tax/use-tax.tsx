import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { isHere } from '../../../../convex/lib/arrivals'
import {
  LETTERBOX,
  QUESTIONS,
  TAX_OFFICE_READS_MS,
  isYearOver,
  mustFile,
  questionOf,
} from '../../../../convex/lib/tax'
import { useNow } from '../../use-now'
import type { Block } from '../../world/levels'
import { beside, mailboxOf } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { useHome } from '../../use-home'
import type { Additions, FeatureGame, FeatureIcon } from '../feature'
import { useNews } from '../use-news'
import { EnvelopeIcon, ReceiptIcon } from './icons'
import { ARRIVE, ENVELOPE, TAX_OFFICE, QUAST, SHOEBOX } from './places'
import { flap, stamp } from './sound'
import { onDemand } from '../../ui/on-demand'

const LetterSheet = onDemand(
  async () => (await import('./letter-sheet')).LetterSheet,
)
const QuestionSheet = onDemand(
  async () => (await import('./question-sheet')).QuestionSheet,
)
const TaxSheet = onDemand(async () => (await import('./sheet')).TaxSheet)

const HomeScene = lazy(() => import('./home-scene'))
const TownScene = lazy(() => import('./town-scene'))

const SEEN = 'tax-year-seen'
const NOTE_MS = 6_000

const AT_QUAST: ReadonlyArray<Block> = [
  { x: QUAST.x, z: QUAST.z, w: 0.5, d: 0.5 },
]

type View = 'return' | 'question' | 'letter'

export function useTax(game: FeatureGame | null): Additions | null {
  const tax = useHome('tax', game ? { householdId: game.house._id } : 'skip')
  const post = useMutation(api.tax.post)
  const now = useNow()
  const news = useNews(tax === undefined ? undefined : (tax?.news ?? null))
  const [view, setView] = useState<View>('return')
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN))

  const sent = tax?.sent ?? null
  const isPacked = Boolean(sent && !sent.decided && !sent.postedAt)
  // Your partner was faster, or the Finanzamt did not want to wait.
  const holding = game?.carrying === ENVELOPE
  const carry = game?.carry
  useEffect(() => {
    if (tax && holding && !isPacked) carry?.(null)
  }, [tax, holding, isPacked])
  const decided = sent?.decided ? sent.id : null
  const heard = useRef<string | null>(undefined)
  useEffect(() => {
    if (tax === undefined) return
    if (heard.current !== undefined && decided && decided !== heard.current)
      stamp()
    heard.current = decided
  }, [tax, decided])

  const thisYear = game && tax ? `${game.house._id} ${tax.year}` : null
  const full = tax ? isYearOver(tax) : false
  const isLooking = Boolean(game?.isOpen && view === 'return' && full)
  useEffect(() => {
    if (!isLooking || !thisYear) return
    localStorage.setItem(SEEN, thisYear)
    setSeen(thisYear)
  }, [isLooking, thisYear])

  if (!game || !tax) return null
  const { me, place, doing, partner, house, outfit } = game
  const free = doing.state === 'free'
  const question = sent?.question ?? null
  const show = (next: View) => {
    setView(next)
    game.open()
  }

  /** Nobody has to walk back for an envelope they forgot. */
  const goPost = () => {
    game.close()
    game.go('town', beside(ARRIVE, outfit))
    // Last, because going to town empties your hands.
    if (isPacked) game.carry(ENVELOPE)
  }

  const spots: Array<Spot> = []
  if (place === 'flat' && free) {
    spots.push({
      id: 'tax-shoebox',
      x: SHOEBOX.x,
      z: SHOEBOX.z + 0.7,
      y: 0.75,
      reach: 1.1,
      label: isPacked && !holding ? 'Take the envelope' : 'Tax return',
      run: () => (isPacked && !holding ? game.carry(ENVELOPE) : show('return')),
    })
    if (question)
      spots.push({
        id: 'tax-quast',
        x: QUAST.x + 0.5,
        z: QUAST.z + 0.45,
        y: 0.7,
        reach: 1.5,
        label: 'Answer Frau Quast',
        run: () => show('question'),
      })
  }
  if (place === 'stairs' && free && decided && house.flat !== null)
    spots.push({
      ...mailboxOf(house.flat),
      id: 'tax-letter',
      label: 'Open the letter from the Finanzamt',
      run: () => show('letter'),
    })
  if (place === 'town' && free)
    spots.push({
      id: 'tax-letterbox',
      ...LETTERBOX,
      y: 1.9,
      reach: 2.8,
      label: holding ? 'Post the tax return' : 'Read the opening hours',
      run: () => {
        if (holding)
          return void game
            .run(() => post())
            .then((posted) => posted && (flap(), game.carry(null)))
        setNote(
          isPacked
            ? 'Open on Thursdays, 9:00 to 9:20. The envelope is still at home.'
            : 'Open on Thursdays, 9:00 to 9:20. Not this Thursday.',
        )
      },
    })

  const theySigned = Boolean(
    partner && tax.signed.includes(partner.id) && !tax.signed.includes(me._id),
  )
  const openReturn = () => show('return')
  const icon = (): FeatureIcon | null => {
    if (!free) return null
    if (question)
      return question.said.includes(me._id)
        ? null
        : {
            label: 'Frau Quast has a question',
            detail: 'Both of you have to answer',
            Icon: ReceiptIcon,
            urgent: true,
            run: () => show(place === 'flat' ? 'question' : 'return'),
          }
    if (decided)
      return {
        label: 'A letter from the Finanzamt',
        detail: 'In your mailbox',
        Icon: EnvelopeIcon,
        run: openReturn,
      }
    if (isPacked)
      return holding
        ? null
        : {
            label: 'Post the tax return',
            detail: 'Take it to the Finanzamt',
            Icon: EnvelopeIcon,
            run: openReturn,
          }
    if (sent || !full) return null
    if (theySigned)
      return {
        label: `${partner!.name} has signed the tax return`,
        detail: 'Now it is your turn',
        Icon: ReceiptIcon,
        run: openReturn,
      }
    return mustFile(tax.base) || seen !== thisYear
      ? {
          label: 'File a tax return',
          detail: 'A form for the two of you',
          Icon: ReceiptIcon,
          run: openReturn,
        }
      : null
  }

  const sheet = () => {
    if (!game.isOpen) return null
    if (view === 'question' && question)
      return <QuestionSheet game={game} sent={sent!} question={question} />
    if (view === 'letter' && sent?.decided)
      return <LetterSheet sent={sent} onClose={game.close} />
    return (
      <TaxSheet
        game={game}
        tax={tax}
        readingFor={
          sent?.postedAt === undefined
            ? 0
            : sent.postedAt + TAX_OFFICE_READS_MS - now
        }
        onPost={goPost}
        onAnswer={() => show('question')}
      />
    )
  }

  const asked = question && questionOf({ id: question.id, pet: 0 })
  return {
    // Everything from the envelope to the letter with the money in it.
    pending: sent !== null,
    notice: note ?? news?.text ?? null,
    spots,
    apps: [
      {
        id: 'tax',
        label: 'Tax return',
        Icon: ReceiptIcon,
        on: 'both',
        group: 'paperwork',
        run: openReturn,
      },
    ],
    pins: isPacked
      ? [
          {
            id: 'tax-office',
            name: 'Finanzamt',
            detail: 'Post it here',
            Icon: EnvelopeIcon,
            x: TAX_OFFICE.x,
            z: TAX_OFFICE.z,
            stays: true,
            y: 14,
            strong: true,
            run: goPost,
          },
        ]
      : [],
    icon: icon(),
    blocks: { flat: question ? AT_QUAST : [] },
    scenes: {
      // Nothing stands around in the flat that nobody can use yet.
      flat: (sent || isHere(house.arrived, 'tax')) && (
        <HomeScene
          papers={tax.months}
          envelope={isPacked && !holding}
          asks={
            !asked
              ? null
              : asked === QUESTIONS.honest
                ? 'I found nothing wrong. Sit down.'
                : 'I have a question. Both of you, please.'
          }
        />
      ),
      town: place === 'town' && <TownScene />,
    },
    sheet: sheet(),
  }
}
