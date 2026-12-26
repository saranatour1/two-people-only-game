import { createFileRoute } from '@tanstack/react-router'
import { SignInWithLink } from '~/game/features/email/sign-in'
import { Loading } from '~/game/loading'

export const Route = createFileRoute('/sign-in-with-link')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { code?: string } =>
    search.code === undefined ? {} : { code: String(search.code) },
  pendingComponent: () => <Loading />,
  component: () => <SignInWithLink code={Route.useSearch().code} />,
})
