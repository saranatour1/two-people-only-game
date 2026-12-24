import { cn } from 'cn'
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import {
  FORUM_NAME,
  MAX_COMMENT_LENGTH,
  MAX_POST_LENGTH,
} from '../../../../convex/lib/forum'
import type { News } from '../../../../convex/lib/forum'
import { SOMETHING_TO_HATE } from '../../../../convex/lib/forumLines'
import { Fetching } from '../../ui/paws'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import type { Run } from '../../use-action'
import { Compose, NameForm } from './compose'
import type { Drafts } from './compose'
import { VoteIcon } from './icons'
import { Button } from '~/components/ui/button'
import { formatCount } from '~/lib/format'

type Written = FunctionReturnType<typeof api.forum.posts>['page'][number]
type Sort = 'new' | 'top'
const PAGE = 15
const UNDO_MS = 8_000
// Shorter than elsewhere, so that names have room.
const stamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'short',
  timeStyle: 'short',
})

export default function Forum({
  householdId,
  name,
  news,
  drafts,
  onClose,
}: {
  householdId: Id<'households'>
  /** Null until you have written something. */
  name: string | null
  news: News | null
  drafts: Drafts
  onClose: () => void
}) {
  const visit = useMutation(api.forum.visit)
  const { problem, run } = useAction()
  // Straight to what is new.
  const [openId, setOpenId] = useState(news?.postId ?? null)
  const [renaming, setRenaming] = useState(false)
  const [undo, setUndo] = useState<Id<'posts'> | null>(null)
  const hide = useMutation(api.forum.hide)

  // Also while it is open: whatever comes in is seen at once.
  const count = news?.count ?? 0
  useEffect(() => {
    visit().catch(console.error)
  }, [visit, count])

  // Back to the post you came from.
  const left = useRef<Id<'posts'> | null>(null)
  useEffect(() => {
    if (openId) left.current = openId
    else if (left.current) document.getElementById(left.current)?.focus()
  }, [openId])

  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [undo])

  const shared = { householdId, name, run, drafts, onHidden: setUndo }
  return (
    <Sheet
      title={FORUM_NAME}
      aside={
        name && (
          <Button
            variant="ghost"
            title="Change your name here"
            aria-expanded={renaming}
            onClick={() => setRenaming(!renaming)}
          >
            {name}
          </Button>
        )
      }
      // The height twice: what scrolls inside goes by the highest it may be.
      className="h-[min(46rem,calc(100dvh-2rem))] max-h-[min(46rem,calc(100dvh-2rem))] w-[min(40rem,calc(100vw-2rem))]"
      onClose={onClose}
    >
      {renaming && name && (
        <NameForm name={name} run={run} onDone={() => setRenaming(false)} />
      )}
      {/* Kept while a thread is open, with your draft and your place in it. */}
      <div hidden={openId !== null}>
        <Posts {...shared} onOpen={setOpenId} />
      </div>
      {openId && (
        // Escape goes back to the list first.
        <div
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            setOpenId(null)
          }}
        >
          <Thread
            key={openId}
            {...shared}
            postId={openId}
            onBack={() => setOpenId(null)}
          />
        </div>
      )}
      <div
        role="status"
        className={cn(
          'sticky -bottom-5 -mx-5 mt-3 -mb-5 flex min-h-12 items-center gap-3 bg-accent px-5 py-2 text-sm font-medium text-accent-foreground',
          !problem && !undo && 'sr-only',
        )}
      >
        {problem ?? (undo && 'You will not see that again.')}
        {!problem && undo && (
          <Button
            variant="ghost"
            className="ml-auto hover:bg-black/10"
            onClick={() =>
              void run(() => hide({ id: undo, hidden: false })).then(
                (done) => done && setUndo(null),
              )
            }
          >
            Undo
          </Button>
        )}
      </div>
    </Sheet>
  )
}

type Shared = {
  householdId: Id<'households'>
  name: string | null
  run: Run
  drafts: Drafts
  onHidden: (id: Id<'posts'>) => void
}

function Posts({
  householdId,
  drafts,
  name,
  run,
  onHidden,
  onOpen,
}: Shared & { onOpen: (id: Id<'posts'>) => void }) {
  const post = useMutation(api.forum.post)
  const [sort, setSort] = useState<Sort>('new')
  const { results, status, loadMore } = usePaginatedQuery(
    api.forum.posts,
    { householdId, sort },
    { initialNumItems: PAGE },
  )
  return (
    <>
      <Compose
        label="What do you hate?"
        placeholder="I hate …"
        button="Post"
        drafts={drafts}
        draft="post"
        maxLength={MAX_POST_LENGTH}
        ideas={SOMETHING_TO_HATE}
        name={name}
        run={run}
        onSend={async (text) => {
          await post({ text })
          setSort('new')
        }}
      />
      <div role="group" aria-label="Order" className="mt-4 mb-2 flex gap-1">
        {(['new', 'top'] as const).map((one) => (
          <Button
            key={one}
            variant={one === sort ? 'secondary' : 'ghost'}
            aria-pressed={one === sort}
            onClick={() => setSort(one)}
          >
            {one === 'new' ? 'New' : 'Most hated'}
          </Button>
        ))}
      </div>
      <ul className="divide-y">
        {results.map((row) => (
          <li key={row._id}>
            <Entry
              row={row}
              run={run}
              onHidden={onHidden}
              onOpen={() => onOpen(row._id)}
            />
          </li>
        ))}
      </ul>
      {status === 'CanLoadMore' && (
        <Button
          variant="outline"
          className="mt-3 w-full"
          onClick={() => loadMore(PAGE)}
        >
          More
        </Button>
      )}
    </>
  )
}

function Thread({
  householdId,
  drafts,
  postId,
  name,
  run,
  onHidden,
  onBack,
}: Shared & { postId: Id<'posts'>; onBack: () => void }) {
  const thread = useQuery(api.forum.thread, { householdId, postId })
  const comment = useMutation(api.forum.comment)
  return (
    <>
      <Button variant="ghost" className="-ml-2.5" autoFocus onClick={onBack}>
        ← All posts
      </Button>
      {thread === undefined && <Fetching className="py-10" />}
      {thread === null && (
        <p className="py-10 text-center text-muted-foreground">
          That post is gone.
        </p>
      )}
      {thread && (
        <>
          <Entry
            row={thread.post}
            run={run}
            onHidden={(id) => {
              onHidden(id)
              onBack()
            }}
            large
          />
          <Compose
            label="Your comment"
            placeholder="And another thing …"
            button="Comment"
            drafts={drafts}
            draft={postId}
            maxLength={MAX_COMMENT_LENGTH}
            name={name}
            run={run}
            onSend={(text) => comment({ postId, text })}
          />
          <ul aria-label="Comments" className="mt-2 divide-y">
            {thread.comments.map((row) => (
              <li key={row._id}>
                <Entry row={row} run={run} onHidden={onHidden} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

/** A post or a comment, with its votes. */
function Entry({
  row,
  run,
  onHidden,
  onOpen,
  large = false,
}: {
  row: Written
  run: Run
  onHidden: (id: Id<'posts'>) => void
  /** Only for posts in the list. */
  onOpen?: () => void
  large?: boolean
}) {
  const hide = useMutation(api.forum.hide)
  const report = useMutation(api.forum.report)
  const remove = useMutation(api.forum.remove)
  const [sure, setSure] = useState(false)
  const id = row._id
  const small =
    'rounded font-medium hover:text-foreground hover:underline focus-visible:outline-3 focus-visible:outline-ring'
  const text = (
    <span
      className={cn(
        'block overflow-hidden break-words whitespace-pre-line',
        large ? 'text-xl leading-snug font-medium' : 'text-base',
      )}
    >
      {row.text}
    </span>
  )
  return (
    <article className="flex gap-3 py-3">
      <Votes row={row} run={run} />
      <div className="min-w-0 flex-1">
        <p className="mb-1 flex items-center gap-2 text-sm">
          <Face name={row.name} town={row.townsperson !== null} />
          <span className="truncate font-semibold">{row.name}</span>
          {row.mine && <span className="text-muted-foreground">You</span>}
          {row.to && (
            <span className="truncate text-muted-foreground">to {row.to}</span>
          )}
          <time className="ml-auto shrink-0 text-xs text-muted-foreground">
            {stamp.format(row.at)}
          </time>
        </p>
        {onOpen ? (
          <button
            type="button"
            id={id}
            onClick={onOpen}
            className="block w-full rounded text-left hover:text-primary focus-visible:outline-3 focus-visible:outline-ring"
          >
            {text}
          </button>
        ) : (
          text
        )}
        <p className="mt-1.5 flex gap-4 text-xs text-muted-foreground">
          {onOpen && (
            <button type="button" className={small} onClick={onOpen}>
              {row.comments === 1
                ? '1 comment'
                : `${formatCount(row.comments)} comments`}
            </button>
          )}
          {row.mine ? (
            <button
              type="button"
              className={cn(small, sure && 'text-destructive')}
              onBlur={() => setSure(false)}
              onClick={() =>
                sure ? void run(() => remove({ id })) : setSure(true)
              }
            >
              {sure ? 'Delete for good?' : 'Delete'}
            </button>
          ) : (
            <>
              <button
                type="button"
                className={small}
                onClick={() =>
                  void run(() => hide({ id, hidden: true })).then(
                    (done) => done && onHidden(id),
                  )
                }
              >
                Hide
              </button>
              {!row.townsperson && (
                <button
                  type="button"
                  className={small}
                  onClick={() =>
                    void run(() => report({ id })).then(
                      (done) => done && onHidden(id),
                    )
                  }
                >
                  Report
                </button>
              )}
            </>
          )}
        </p>
      </div>
    </article>
  )
}

function Votes({ row, run }: { row: Written; run: Run }) {
  const vote = useMutation(api.forum.vote)
  const arrow = (value: 1 | -1) => (
    <button
      type="button"
      aria-label={value === 1 ? 'I hate that too' : 'I like that'}
      title={value === 1 ? 'I hate that too' : 'I like that'}
      aria-pressed={row.myVote === value}
      onClick={() =>
        void run(() =>
          vote({ id: row._id, value: row.myVote === value ? 0 : value }),
        )
      }
      className={cn(
        'grid size-7 place-items-center rounded-lg hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring',
        row.myVote !== value
          ? 'text-muted-foreground/60'
          : value === 1
            ? 'text-destructive'
            : 'text-primary',
      )}
    >
      <VoteIcon down={value === -1} />
    </button>
  )
  return (
    <div className="grid w-8 shrink-0 content-start justify-items-center">
      {row.mine ? null : arrow(1)}
      <span
        aria-label={`${row.score} points`}
        className="text-sm font-semibold tabular-nums"
      >
        {formatCount(row.score)}
      </span>
      {row.mine ? null : arrow(-1)}
    </div>
  )
}

/** Filled for people from the town, so that no player can pass for one. */
const Face = ({ name, town }: { name: string; town: boolean }) => (
  <span
    role="img"
    aria-label={town ? 'From the town' : 'Player'}
    title={town ? 'From the town' : 'Player'}
    className={cn(
      'grid size-6 shrink-0 place-items-center rounded-full border-2 border-primary text-xs font-semibold',
      town ? 'bg-primary text-primary-foreground' : 'text-primary',
    )}
  >
    {[...name][0]?.toUpperCase()}
  </span>
)
