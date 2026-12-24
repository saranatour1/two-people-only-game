import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Loading } from '~/game/loading'

/** Who the law calls responsible, and how to reach them. Both have to be real. */
const OWNER = '[NAME COMES HERE]'
const CONTACT = '[CONTACT ADDRESS COMES HERE]'
/** Change it whenever what the page says changes. */
const UPDATED = new Date('2026-12-24T12:00:00Z')

export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: 'Privacy · Two people, one pet' }] }),
  // The built page is one file for every address, and starts with the loading screen.
  ssr: false,
  pendingComponent: () => <Loading />,
  component: Privacy,
})

const date = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

function Privacy() {
  return (
    <main className="min-h-dvh bg-room px-4 py-8 sm:py-14">
      <article className="mx-auto grid max-w-2xl gap-7 rounded-3xl bg-card p-6 leading-relaxed text-card-foreground shadow-2xl sm:p-10">
        <header className="grid gap-3">
          <h1 className="text-[2rem] leading-[1.05] font-black tracking-tight">
            Privacy
          </h1>
          <p>
            The game saves what it needs to run and nothing else. It does not
            ask for your real name or your email address. There are no ads, no
            tracking and no cookies.
          </p>
        </header>

        <Part title="Who is responsible">
          <p>
            {OWNER}
            <br />
            {CONTACT}
          </p>
        </Part>

        <Part title="What is saved">
          <List>
            <li>
              Your username and your password. The password is scrambled, so
              nobody can read it.
            </li>
            <li>
              How your character looks, your pet and its name, your flat and
              your money.
            </li>
            <li>
              What you do in the game, with the time, such as going to work or
              feeding the pet. Part of it is written in the diary of your flat.
            </li>
            <li>Where your character stands, and when you were last here.</li>
            <li>
              What you write in the game, such as new names for people in town.
            </li>
          </List>
        </Part>

        <Part title="Who can see it">
          <List>
            <li>
              Whoever shares your flat sees your username, your character, what
              you do and whether you are playing.
            </li>
            <li>
              Whoever has your invite link sees your username and your pet’s
              name, until two people live in the flat.
            </li>
            <li>
              Other players in your building see your character, but not your
              username.
            </li>
            <li>Whoever runs the game can see what is saved.</li>
          </List>
        </Part>

        <Part title="Who helps to run the game">
          <p>
            Cloudflare sends you the page, and Convex runs the server and keeps
            what is saved. Both are companies from the United States. Like every
            website, they see your IP address when you play. Your browser may
            also tell Cloudflare when the page could not load. Read more at{' '}
            <Link href="https://www.cloudflare.com/privacypolicy/">
              Cloudflare
            </Link>{' '}
            and <Link href="https://www.convex.dev/legal/privacy">Convex</Link>.
          </p>
        </Part>

        <Part title="What stays in your browser">
          <p>
            Your browser remembers that you are signed in, your flat as you last
            saw it, so that the game opens faster, and small things such as the
            volume. Deleting your account empties this in the browser you do it
            in.
          </p>
        </Part>

        <Part title="How to delete it">
          <p>
            Open your phone in the game, then <b>Leave</b> and{' '}
            <b>Delete account</b>. Without a flat, use the door at the top
            right. You need your password.
          </p>
          <List>
            <li>
              Your username, password, character and everything else about you
              are deleted right away. Your name leaves the diaries of the flats
              you lived in shortly after.
            </li>
            <li>
              If you live alone, the flat, the pet and the diary are deleted
              too.
            </li>
            <li>
              If you share the flat, the other person keeps it, with the pet,
              the money and the diary. It says “Someone” instead of your name.
            </li>
            <li>
              What stays are a few random numbers that stood for you, with
              nothing left that says who you were. A backup made before can hold
              your data until that backup is deleted.
            </li>
          </List>
          <p>
            Until you delete it, your account stays, even if you never play.
          </p>
        </Part>

        <Part title="Your rights">
          <p>
            In the EU, the game may save this because it cannot run for you
            without it (Art. 6(1)(b) GDPR). IP addresses are needed to deliver
            the page and keep it safe (Art. 6(1)(f) GDPR). You can ask what is
            saved about you, get a copy, and have it corrected, limited or
            deleted. You can object, and you can complain to a data protection
            authority. For any of it, write to the address at the top.
          </p>
        </Part>

        <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <Link href="/">To the game</Link>
          <span>Last changed on {date.format(UPDATED)}</span>
        </footer>
      </article>
    </main>
  )
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-2.5">
    <h2 className="text-xl leading-tight font-black">{title}</h2>
    {children}
  </section>
)

const List = ({ children }: { children: ReactNode }) => (
  <ul className="grid list-disc gap-1.5 pl-5">{children}</ul>
)

const Link = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    className="font-semibold text-primary underline underline-offset-4"
  >
    {children}
  </a>
)
