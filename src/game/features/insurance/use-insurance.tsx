import { useMutation } from 'convex/react'
import { lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../../../convex/_generated/api'
import * as rules from '../../../../convex/lib/insurance'
import type { ShotId, Shown } from '../../../../convex/lib/insurance'
import { defaultLook } from '../../../../convex/lib/look'
import { useAction } from '../../use-action'
import { isParked } from '../../../../convex/lib/parked'
import { useNow } from '../../use-now'
import { HeartIcon } from '../../ui/icons'
import { beside, mailboxOf } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { useHome } from '../../use-home'
import type { Additions, FeatureGame } from '../feature'
import { CameraIcon, CardIcon, EnvelopeIcon } from './icons'
import { PRACTICE_BELL, OUTSIDE_PRACTICE } from './places'
import type { Holder } from './sheets'
import { flap, shutter } from './sound'
import { formatLeft, formatMoney } from '~/lib/format'
import { onDemand } from '../../ui/on-demand'

const DoctorSheet = onDemand(async () => (await import('./sheets')).DoctorSheet)
const EnvelopeSheet = onDemand(
  async () => (await import('./sheets')).EnvelopeSheet,
)
const KasseSheet = onDemand(async () => (await import('./sheets')).KasseSheet)
const LetterSheet = onDemand(async () => (await import('./sheets')).LetterSheet)
const PickSheet = onDemand(async () => (await import('./sheets')).PickSheet)
const TimerSheet = onDemand(async () => (await import('./sheets')).TimerSheet)

const PhotoCorner = lazy(() => import('./scene'))
const Practice = lazy(() => import('./town'))

const NOTE_MS = 6_000
type View = 'cards' | 'letter' | 'pick' | 'timer' | 'envelope' | 'doctor'

export function useInsurance(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'insurance',
    game ? { householdId: game.house._id } : 'skip',
  )
  const readLetter = useMutation(api.insurance.readLetter)
  const takePhotos = useMutation(api.insurance.takePhotos)
  const sendPhoto = useMutation(api.insurance.sendPhoto)
  const takeSelfie = useMutation(api.insurance.takeSelfie)
  const openCard = useMutation(api.insurance.openCard)
  const seeDoctor = useMutation(api.insurance.seeDoctor)
  const now = useNow()
  // Problems belong inside a dialog while one is open, and not behind it.
  const inSheet = useAction()
  const [view, setView] = useState<View>('cards')
  const [opened, setOpened] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  const mine = game && state?.[game.me._id]
  const phase = mine ? rules.phaseOf(mine, now) : null
  const partnerName = game?.partner?.name
  const before = useRef(phase)
  useEffect(() => {
    const was = before.current
    before.current = phase
    if (was === null || phase === null) return
    if (phase === 'letter' || phase === 'card') {
      if (!isParked('insurance')) flap()
      setNote('Something fell into the mailbox, out on the landing.')
    }
    if (was === 'photo' && phase === 'post') {
      if (partnerName && !selfie.current)
        setNote(`${partnerName} has sent the Kasse a photo of you. Good luck.`)
      selfie.current = false
    }
  }, [phase])

  // Whether you took it yourself, which is no news to you.
  const selfie = useRef(false)
  const { run: runInSheet } = inSheet
  const onTake = useCallback(async () => {
    let shot: ShotId | undefined
    selfie.current = true
    const ok = await runInSheet(async () => {
      shot = await takeSelfie()
    })
    if (ok) shutter()
    else selfie.current = false
    return shot
  }, [takeSelfie, runInSheet])

  if (!game || !state || !mine || !phase) return null
  const { me, house, partner, place, doing, outfit, seat, carrying, run } = game
  const free = doing.state === 'free'
  const theirs = partner && state[partner.id]
  const theirPhase = theirs ? rules.phaseOf(theirs, now) : null
  const show = (next: View) => {
    setOpened(false)
    setAnswer(null)
    setView(next)
    game.open()
  }

  const holderOf = (id: typeof me._id, shown: Shown): Holder => {
    const index = house.players.findIndex((player) => player._id === id)
    return {
      name: house.players[index]?.name ?? 'You',
      look:
        id === me._id
          ? (me.look ?? defaultLook(outfit))
          : (partner?.look ?? defaultLook(outfit ? 0 : 1)),
      // The number on every specimen in the country, and the one after it.
      number: `X08154711${Math.max(0, index)}`,
      card: shown.card,
    }
  }
  const holder = holderOf(me._id, mine)

  const wanted = partner
    ? `Stand on the cross in front of the white wardrobe, and let ${partner.name} press the button. There is also a self-timer.`
    : 'Stand on the cross in front of the white wardrobe. There is a self-timer.'
  const nextFor = (shown: Shown, isMe: boolean) => {
    const name = partner?.name
    switch (rules.phaseOf(shown, now)) {
      case 'fine':
        return isMe
          ? 'All in order. The Kasse will write when it is not.'
          : `${name} is insured, in case you did it.`
      case 'letter':
        return `There is a letter for ${isMe ? 'you' : name} in the mailbox, out on the landing.`
      case 'photo':
        return isMe
          ? `The Kasse wants a photo of you. ${wanted}`
          : `The Kasse wants a photo of ${name}. The camera stands opposite the white wardrobe, and you choose which one to send.`
      case 'post':
        return `The next card takes five to ten working days, so ${formatLeft(shown.sentAt! + rules.NEW_CARD_TAKES_MS - now)}.`
      case 'card':
        return `The new card is in the mailbox, out on the landing.`
    }
  }

  const owed = rules.refundOf(mine.bill, now)
  const refund = owed
    ? ` ${rules.DOCTOR} pays you back ${formatMoney(owed)} if you show a valid card in the next ${formatLeft(mine.bill!.at + rules.REFUND_WITHIN_MS - now)}.`
    : ''

  const spots: Array<Spot> = []
  if (free && place === 'stairs' && house.flat !== null) {
    const box = mailboxOf(house.flat)
    if (phase === 'letter')
      spots.push({
        ...box,
        id: 'kasse-letter',
        label: 'Letter from the Kasse',
        run: async () => {
          if (await run(() => readLetter())) show('letter')
        },
      })
    if (phase === 'card')
      spots.push({
        ...box,
        id: 'kasse-card',
        label: 'Envelope from the Kasse',
        run: () => show('envelope'),
      })
    if (theirPhase === 'letter' || theirPhase === 'card')
      spots.push({
        ...box,
        id: 'kasse-theirs',
        label: `Post for ${partner!.name}`,
        run: () =>
          setNote(
            `It is addressed to ${partner!.name}. Opening it would be a crime, § 202.`,
          ),
      })
  }
  const pose = async () => {
    if (await run(() => takePhotos())) {
      shutter()
      show('pick')
    }
  }
  if (free && place === 'flat' && !seat && !carrying) {
    if (theirPhase === 'photo')
      spots.push({
        id: 'kasse-camera',
        ...rules.CAMERA,
        y: 1.5,
        label: `Take a photo of ${partner!.name}`,
        run: () => void pose(),
      })
    if (phase === 'photo')
      spots.push({
        id: 'kasse-timer',
        ...rules.PHOTO_MARK,
        y: 1.7,
        reach: 0.7,
        label: 'Use the self-timer',
        run: () => show('timer'),
      })
  }
  if (free && place === 'town')
    spots.push({
      id: 'kasse-doctor',
      ...PRACTICE_BELL,
      y: 1.7,
      reach: 2.6,
      label: `Go in, ${rules.DOCTOR}`,
      run: () => show('doctor'),
    })

  const close = game.close
  const sheet = () => {
    if (!game.isOpen) return null
    if (view === 'letter')
      return (
        <LetterSheet
          name={holder.name}
          until={mine.card.until}
          now={now}
          next={wanted}
          onClose={close}
        />
      )
    if (view === 'pick')
      return partner && theirs?.burst ? (
        <PickSheet
          name={partner.name}
          look={partner.look}
          shots={theirs.burst}
          problem={inSheet.problem}
          onSend={async (shot) => {
            if (!(await inSheet.run(() => sendPhoto({ shot })))) return
            close()
            setNote(`Sent. ${partner.name} finds out in the mailbox.`)
          }}
          onAgain={async () => {
            if (await inSheet.run(() => takePhotos())) shutter()
          }}
          onClose={close}
        />
      ) : null
    if (view === 'timer')
      return (
        <TimerSheet
          look={holder.look}
          problem={inSheet.problem}
          onTake={onTake}
          onClose={close}
        />
      )
    if (view === 'envelope')
      return (
        <EnvelopeSheet
          holder={holder}
          now={now}
          isOpen={opened}
          problem={inSheet.problem}
          onOpen={async () => {
            if (await inSheet.run(() => openCard())) setOpened(true)
          }}
          onClose={close}
        />
      )
    if (view === 'doctor')
      return (
        <DoctorSheet
          holder={holder}
          now={now}
          answer={answer}
          problem={inSheet.problem}
          onShow={() =>
            void inSheet.run(async () => {
              setAnswer(diagnosis(await seeDoctor(), mine.card.shot))
            })
          }
          onClose={close}
        />
      )
    return (
      <KasseSheet
        holders={house.players.flatMap(({ _id }) => {
          const shown = state[_id]
          return shown
            ? [
                {
                  ...holderOf(_id, shown),
                  next:
                    _id === me._id
                      ? nextFor(shown, true) + refund
                      : nextFor(shown, false),
                },
              ]
            : []
        })}
        now={now}
        onClose={close}
      />
    )
  }

  const photoWanted = phase === 'photo' || theirPhase === 'photo'
  const hasPost = phase === 'letter' || phase === 'card'
  return {
    // The doctor still owes you money.
    pending: owed > 0,
    spots,
    scenes: {
      flat: photoWanted && <PhotoCorner />,
      town: place === 'town' && <Practice />,
    },
    blocks: photoWanted
      ? { flat: [{ x: rules.CAMERA.x, z: rules.CAMERA.z, w: 0.3, d: 0.3 }] }
      : {},
    pins: [
      {
        id: 'kasse-doctor',
        name: rules.DOCTOR,
        detail: 'Doctor',
        Icon: HeartIcon,
        x: rules.PRACTICE.x,
        z: rules.PRACTICE.z,
        y: 12,
        run: () => game.go('town', beside(OUTSIDE_PRACTICE, outfit)),
      },
    ],
    apps: [
      {
        id: 'insurance',
        label: 'Kasse',
        Icon: CardIcon,
        on: 'both',
        group: 'paperwork',
        run: () => show('cards'),
      },
    ],
    icon:
      hasPost && free
        ? {
            label: 'Post in the mailbox',
            detail: 'Out on the landing',
            Icon: EnvelopeIcon,
            run: () => show('cards'),
          }
        : photoWanted && free
          ? {
              label: 'A photo for the Kasse',
              detail: 'The camera is in the flat',
              Icon: CameraIcon,
              run: () => show('cards'),
            }
          : null,
    sheet: sheet(),
    notice: note,
  }
}

/** What they tell you on your way out. */
function diagnosis(
  {
    valid,
    refund,
    bonus,
    healed,
    paid,
    tooSoon,
  }: FunctionReturnType<typeof api.insurance.seeDoctor>,
  shot: ShotId | undefined,
) {
  if (paid)
    return `Private patients do not wait, and they get coffee. You feel much better, and ${formatMoney(paid)} lighter. Show a valid card within the hour, which is how long a quarter lasts here, and you get it back.`
  if (!valid)
    return 'Without a valid card you may look at the waiting room. There is a magazine from 2019. Luckily there is nothing wrong with you.'
  return (
    [
      bonus
        ? rules.isSilly(shot)
          ? `The receptionist holds your card beside your face, and has to sit down for a moment. Then the others are called in. The check-up is ${formatMoney(bonus)} from the Kasse, laughing included.`
          : `The receptionist looks at your card, and then at you. It matches, which is rare. The check-up is ${formatMoney(bonus)} from the Kasse.`
        : '',
      refund
        ? `You also get back the ${formatMoney(refund)} from last time.`
        : '',
      healed
        ? 'Dr. Husten recommends tea, fresh air and a different job. You feel much better.'
        : '',
      tooSoon
        ? 'Dr. Husten has just seen you. Come back later, when you are more interesting.'
        : '',
    ]
      .filter(Boolean)
      .join(' ') ||
    'You are perfectly healthy. Dr. Husten is a little disappointed.'
  )
}
