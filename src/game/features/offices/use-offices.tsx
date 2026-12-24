import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { closedNow, opensAgain } from '../../../../convex/lib/hours'
import * as rules from '../../../../convex/lib/offices'
import type { OfficeId } from '../../../../convex/lib/offices'
import { useNow } from '../../use-now'
import { beside, inOffice } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { useAction } from '../../use-action'
import { useHome } from '../../use-home'
import { useClosing } from '../../use-closing'
import { formatMoney } from '~/lib/format'
import type { Additions, FeatureGame } from '../feature'
import { FolderIcon, TicketIcon } from './icons'
import {
  BOXES,
  CORNER,
  COUNTER,
  DOOR,
  MACHINE,
  OUTSIDE,
  PLACE,
  TABLE,
  TIMETABLE,
  WORK_DOOR,
} from './places'
import { usePay } from '../family/use-pay'
import { gong } from './sound'
import { onDemand } from '../../ui/on-demand'

const AnswerSheet = onDemand(async () => (await import('./sheets')).AnswerSheet)
const FolderSheet = onDemand(async () => (await import('./sheets')).FolderSheet)
const FormSheet = onDemand(async () => (await import('./sheets')).FormSheet)
const JobsSheet = onDemand(async () => (await import('./sheets')).JobsSheet)
const PhotoSheet = onDemand(async () => (await import('./sheets')).PhotoSheet)

const Room = lazy(() => import('./room'))
const Town = lazy(() => import('./town'))

const NAMES = {
  permit: 'Ausländerbehörde',
  work: 'Agentur für Arbeit',
} as const
const OFFICES = ['permit', 'work'] as const
const NOTE_MS = 6_000

type View =
  | { is: 'folder' | 'form' | 'photo' | 'board' | 'jobs' }
  | { is: 'answer'; title: string; text: string }

const nameOf = (paper: rules.Paper | undefined) =>
  rules.PAPERS.find(({ id }) => id === paper)

export function useOffices(game: FeatureGame | null): Additions | null {
  const payOf = usePay(game?.house)
  const state = useHome(
    'offices',
    game ? { householdId: game.house._id } : 'skip',
  )
  const takeNumber = useMutation(api.offices.takeNumber)
  const fillForm = useMutation(api.offices.fillForm)
  const takePhoto = useMutation(api.offices.takePhoto)
  const printAddress = useMutation(api.offices.printAddress)
  const handIn = useMutation(api.offices.handIn)
  const collect = useMutation(api.offices.collectPermit)
  const getLetter = useMutation(api.offices.getLetter)
  const takeJob = useMutation(api.offices.takeJob)
  const now = useNow()
  // Problems belong inside a dialog while one is open, and not behind it.
  const inSheet = useAction()
  const [view, setView] = useState<View>({ is: 'folder' })
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  const ticketAt = (office: OfficeId) => state?.tickets?.[office] ?? null
  const called = OFFICES.find((office) => {
    const ticket = ticketAt(office)
    return ticket && rules.ticketState(ticket, now) === 'called'
  })
  const calledNumber = called && ticketAt(called)!.number
  const heard = useRef<number>(undefined)
  useEffect(() => {
    if (calledNumber !== undefined && calledNumber !== heard.current) gong()
    heard.current = calledNumber
  }, [calledNumber])

  const closed = closedNow('office', now)
  const insideOf = OFFICES.find((office) => game?.place === PLACE[office])
  const theirTicket = insideOf && ticketAt(insideOf)
  // Whoever has a number still gets their turn.
  useClosing(
    'office',
    insideOf !== undefined &&
      game?.doing.state === 'free' &&
      !game.isOpen &&
      (!theirTicket || rules.ticketState(theirTicket, now) === 'missed'),
    () => {
      if (!game || !insideOf) return
      game.go(
        'town',
        beside(
          insideOf === 'permit' ? facing('permit') : OUTSIDE.work,
          game.outfit,
        ),
      )
    },
  )

  if (!game || !state) return null
  const { me, place, doing, carrying, outfit, seat, run, go } = game
  const free = doing.state === 'free'
  const papers = state.papers ?? []
  const hasPermit = state.permits?.includes(me._id) ?? false
  const everyoneHas = game.house.players.every(({ _id }) =>
    state.permits?.includes(_id),
  )
  const readyIn = state.readyAt === undefined ? null : state.readyAt - now
  const applying = !everyoneHas && readyIn === null
  const needs = (paper: rules.Paper) =>
    applying &&
    !papers.includes(paper) &&
    rules.askedFor(state.asked).some(({ id }) => id === paper)
  const jobs = rules.jobsOnBoardAt(now, hasPermit)

  const show = (next: View) => {
    setView(next)
    game.open()
  }

  /** What is the same in both offices: the way out, the chairs, the numbers. */
  const common = (office: OfficeId): Array<Spot> => {
    const ticket = ticketAt(office)
    const spots: Array<Spot> = [
      {
        id: 'office-out',
        x: DOOR.x + 0.4,
        z: DOOR.z,
        y: 2.1,
        label: office === 'permit' ? 'Train to Soltau' : 'Leave',
        // Facing away from the station sign, it would stand between you and the camera.
        run: () =>
          go(
            'town',
            beside(
              office === 'permit' ? facing('permit') : OUTSIDE.work,
              outfit,
            ),
          ),
      },
    ]
    if (free && (!ticket || rules.ticketState(ticket, now) === 'missed'))
      spots.push({
        id: 'office-number',
        x: MACHINE.x + 0.5,
        z: MACHINE.z,
        y: 1.6,
        label: 'Take a number',
        run: () => void run(() => takeNumber({ office })),
      })
    if (!seat)
      spots.push({
        id: 'office-sit',
        x: -3.95,
        z: -0.4,
        y: 1.3,
        label: 'Sit and wait',
        run: () => game.sit('waiting'),
      })
    return spots
  }

  /** At the counter you get a word in only when it is your turn. */
  const counter = (
    office: OfficeId,
    actions: Array<Pick<Spot, 'id' | 'label' | 'run'>>,
  ): Array<Spot> => {
    const ticket = ticketAt(office)
    const turn = ticket ? rules.ticketState(ticket, now) : 'missed'
    const at = {
      ...COUNTER,
      y: 1.75,
      reach: 1.5,
      group: 'office-counter',
      name: NAMES[office],
    }
    if (turn === 'called') return actions.map((one) => ({ ...at, ...one }))
    return [
      {
        ...at,
        id: 'office-early',
        label: 'Ask something quick',
        run: () =>
          show({
            is: 'answer',
            title: NAMES[office],
            text: ticket
              ? turn === 'waiting'
                ? `“You have number ${ticket.number}. That is not the number on the board.”`
                : `“Number ${ticket.number} was called. Nobody came. Please take a new one.”`
              : '“Do you have a number?” There is a red machine by the chairs.',
          }),
      },
    ]
  }

  const submit = async () => {
    let said: Awaited<ReturnType<typeof handIn>> | undefined
    await run(async () => {
      said = await handIn()
    })
    if (!said) return
    const paper = said.result === 'complete' ? null : nameOf(said.paper)
    show({
      is: 'answer',
      title: 'The clerk turns a page',
      text:
        said.result === 'complete'
          ? '“This is complete.” They look at it again. “I have never had one that was complete.” The card is ready in five minutes, in the boxes behind you.'
          : said.result === 'missing'
            ? `“There is something missing: ${paper?.name}. ${paper?.where}.” You now have an appointment, so it will go faster next time.`
            : `“Very good. Now I only need one more thing: ${paper?.name}.” It was not on the list. ${paper?.where}. You now have an appointment, so it will go faster next time.`,
    })
  }

  const spots: Array<Spot> = []
  if (place === 'town' && free) {
    const enter = (office: OfficeId) => () => {
      if (closed) return
      game.carry(null)
      go(PLACE[office], inOffice(outfit))
    }
    spots.push(
      {
        id: 'office-work',
        x: WORK_DOOR.x,
        z: WORK_DOOR.z,
        y: 1.7,
        reach: 3,
        label: closed ?? `Go in, ${NAMES.work}`,
        off: closed !== null,
        run: enter('work'),
      },
      {
        id: 'office-permit',
        x: TIMETABLE.x,
        z: TIMETABLE.z,
        y: 1.9,
        reach: 2.6,
        label: closed
          ? `${NAMES.permit}. ${closed}`
          : `Train to the ${NAMES.permit}`,
        off: closed !== null,
        run: enter('permit'),
      },
    )
  }
  if (place === PLACE.permit) {
    spots.push(...common('permit'))
    if (free) {
      const complete =
        rules.handInFolder(papers, state.asked).result === 'complete' &&
        applying
      spots.push(
        ...counter('permit', [
          applying
            ? {
                id: 'office-hand-in',
                label: complete
                  ? `Hand in the folder, ${formatMoney(rules.PERMIT_FEE)}`
                  : 'Hand in the folder',
                run: () => void submit(),
              }
            : {
                id: 'office-done',
                label: 'Ask how long it takes',
                run: () =>
                  show({
                    is: 'answer',
                    title: NAMES.permit,
                    text:
                      readyIn === null
                        ? '“You have everything already. You may go home.” It sounds almost sad.'
                        : '“Five minutes.” You are not sure when they started.',
                  }),
              },
        ]),
      )
      if (needs('form'))
        spots.push({
          id: 'office-form',
          x: TABLE.x,
          z: TABLE.z,
          y: 1.3,
          reach: 1.7,
          label: 'Fill in the form',
          run: () => show({ is: 'form' }),
        })
      if (needs('photo'))
        spots.push({
          id: 'office-photo',
          x: CORNER.x + 0.3,
          z: CORNER.z + 0.7,
          y: 1.9,
          label: 'Have your photo taken',
          run: () => show({ is: 'photo' }),
        })
      if (readyIn !== null && readyIn <= 0)
        spots.push({
          id: 'office-collect',
          x: BOXES.x,
          z: BOXES.z + 0.6,
          y: 1.6,
          label: 'Collect the permits',
          run: async () => {
            if (await run(() => collect()))
              show({
                is: 'answer',
                title: 'Residence permit',
                text: 'Two cards, one for each of you, and nobody smiles on them. The Agentur für Arbeit is now looking for people who understand forms.',
              })
          },
        })
    }
  }
  if (place === PLACE.work) {
    spots.push(...common('work'), {
      id: 'office-board',
      x: CORNER.x,
      z: CORNER.z + 0.7,
      y: 1.9,
      label: 'Read the job board',
      run: () => show({ is: 'board' }),
    })
    if (free)
      spots.push(
        ...counter('work', [
          {
            id: 'office-jobs',
            label: 'Apply for a job',
            run: () => show({ is: 'jobs' }),
          },
          ...(needs('work')
            ? [
                {
                  id: 'office-letter',
                  label: 'Ask for the letter',
                  run: async () => {
                    if (await run(() => getLetter()))
                      show({
                        is: 'answer',
                        title: NAMES.work,
                        text: '“This letter confirms that you asked for this letter.” It has two stamps. It goes in the folder.',
                      })
                  },
                },
              ]
            : []),
        ]),
      )
  }

  const close = game.close
  const sheet = () => {
    if (!game.isOpen) return null
    if (view.is === 'answer') return <AnswerSheet {...view} onClose={close} />
    if (view.is === 'form')
      return (
        <FormSheet
          problem={inSheet.problem}
          onHandIn={async (answers) => {
            let wrong: number | null | undefined
            await inSheet.run(async () => {
              wrong = await fillForm({ answers })
            })
            return wrong
          }}
          onClose={close}
        />
      )
    if (view.is === 'photo')
      return (
        <PhotoSheet
          problem={inSheet.problem}
          onPhoto={() => inSheet.run(() => takePhoto())}
          onClose={close}
        />
      )
    if (view.is === 'board' || view.is === 'jobs')
      return (
        <JobsSheet
          jobs={jobs}
          payOf={payOf}
          problem={inSheet.problem}
          onTake={
            view.is === 'board'
              ? null
              : async ({ id }, answer) => {
                  let got: Awaited<ReturnType<typeof takeJob>> | undefined
                  await inSheet.run(async () => {
                    got = await takeJob({ jobId: id, answer })
                  })
                  if (!got) return
                  close()
                  setNote(
                    got.liked
                      ? `They liked that. You get ${formatMoney(got.pay)}.`
                      : 'They wrote something down. You can start right away.',
                  )
                }
          }
          onClose={close}
        />
      )
    return (
      <FolderSheet
        papers={papers}
        asked={state.asked}
        readyIn={readyIn}
        hasPermit={hasPermit}
        onClose={close}
      />
    )
  }

  const room = (office: OfficeId) => {
    const ticket = ticketAt(office)
    return (
      <Room
        office={office}
        number={rules.numberOnBoard(ticket, now)}
        isYours={called === office}
        cardReady={readyIn !== null && readyIn <= 0}
      />
    )
  }
  const waitingAt = OFFICES.find((office) => {
    const ticket = ticketAt(office)
    return ticket && rules.ticketState(ticket, now) === 'waiting'
  })
  const started = state.asked !== undefined || papers.length > 0
  const active = called ?? waitingAt
  const inTown = place === 'town'
  return {
    spots,
    scenes: {
      town: inTown && <Town />,
      'permit-office': place === PLACE.permit && room('permit'),
      'work-office': place === PLACE.work && room('work'),
    },
    blocks: { town: [{ x: TIMETABLE.x, z: TIMETABLE.z, w: 0.7, d: 1.9 }] },
    pins: [
      {
        id: 'office-work',
        name: NAMES.work,
        x: OUTSIDE.work.x,
        z: OUTSIDE.work.z,
        run: () => go('town', beside(facing('work'), outfit)),
        y: 22,
        detail: 'Jobs',
        opens: opensAgain('office', now),
        Icon: FolderIcon,
        office: true,
      },
      {
        id: 'office-permit',
        name: NAMES.permit,
        x: OUTSIDE.permit.x,
        z: OUTSIDE.permit.z,
        run: () => go('town', beside(facing('permit'), outfit)),
        y: 26,
        detail: 'Permit',
        opens: opensAgain('office', now),
        Icon: FolderIcon,
        office: true,
      },
    ],
    apps: [
      {
        id: 'offices-folder',
        label: 'Permit',
        Icon: FolderIcon,
        on: 'both',
        group: 'paperwork',
        run: () => show({ is: 'folder' }),
      },
      ...(needs('address')
        ? [
            {
              id: 'offices-portal',
              label: 'Citizen portal',
              Icon: FolderIcon,
              on: 'computer' as const,
              run: async () => {
                if (await run(() => printAddress()))
                  show({
                    is: 'answer',
                    title: 'Citizen portal',
                    text: 'The portal closes at 16:00, like every website. You were just in time. The Meldebescheinigung is in the folder.',
                  })
              },
            },
          ]
        : []),
    ],
    icon:
      active && free
        ? {
            label:
              called === active
                ? `Number ${ticketAt(active)!.number} is called`
                : `You have number ${ticketAt(active)!.number}`,
            detail: called === active ? 'Go to counter 1.' : NAMES[active],
            Icon: TicketIcon,
            urgent: called === active,
            leads: true,
            run: () => show({ is: 'folder' }),
          }
        : started && applying && carrying === null && place === PLACE.permit
          ? {
              label: 'Check your folder',
              detail: 'It shows what the office wants to see.',
              Icon: FolderIcon,
              run: () => show({ is: 'folder' }),
            }
          : null,
    sheet: sheet(),
    notice:
      note ??
      (called && free
        ? `Number ${calledNumber}, please. ${NAMES[called]}, counter 1.`
        : waitingAt && place === PLACE[waitingAt]
          ? `You have number ${ticketAt(waitingAt)!.number}.`
          : null),
  }
}

/** Coming from the map, you arrive looking at it. */
const facing = (office: OfficeId) => ({
  ...OUTSIDE[office],
  turn: OUTSIDE[office].turn + Math.PI,
})
