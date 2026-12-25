import { createFileRoute } from '@tanstack/react-router'
import { ConfirmEmail } from '~/game/features/email/confirm'
import { Loading } from '~/game/loading'

export const Route = createFileRoute('/confirm-email')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { code?: string } =>
    search.code === undefined ? {} : { code: String(search.code) },
  pendingComponent: () => <Loading />,
  component: () => <ConfirmEmail code={Route.useSearch().code} />,
})
