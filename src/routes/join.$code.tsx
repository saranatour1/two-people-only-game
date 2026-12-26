import { createFileRoute, redirect } from '@tanstack/react-router'
import { Loading } from '~/game/loading'

export const Route = createFileRoute('/join/$code')({
  ssr: false,
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/', search: { join: params.code }, replace: true })
  },
  pendingComponent: () => <Loading />,
})
