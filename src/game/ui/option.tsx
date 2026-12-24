import type { ComponentProps } from 'react'

/** One of several answers, or one of several extras. */
export const Option = ({
  children,
  ...input
}: ComponentProps<'input'> & { type: 'radio' | 'checkbox' }) => (
  <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold select-none hover:brightness-97 has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
    <input className="sr-only" {...input} />
    {children}
  </label>
)
