import { cn } from 'cn'
import { formatDay, formatStamp } from '~/lib/format'

type Line = {
  _id: string
  _creationTime: number
  message: string
  isMine: boolean
  name: string | null
}

export function Lines({ messages }: { messages: ReadonlyArray<Line> }) {
  const today = formatDay(Date.now())
  const days = messages.map(({ _creationTime }) => formatDay(_creationTime))
  return (
    <ol className="grid gap-1.5 text-sm">
      {messages.map(({ _id, _creationTime, message, isMine, name }, index) => {
        const day = days[index]
        const isNewDay = index === 0 ? day !== today : day !== days[index - 1]
        return (
          <li key={_id} className="grid">
            {isNewDay && (
              <span className="my-1.5 text-center font-bold">{day}</span>
            )}
            <p
              title={formatStamp(_creationTime)}
              className={cn(
                'w-fit max-w-[88%] rounded-2xl px-3 py-1.5 wrap-anywhere whitespace-pre-line',
                isMine
                  ? 'justify-self-end bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground',
              )}
            >
              {name && !isMine ? (
                <span className="block font-bold">{name}</span>
              ) : (
                <span className="sr-only">{isMine ? 'You: ' : 'They: '}</span>
              )}
              {message}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
