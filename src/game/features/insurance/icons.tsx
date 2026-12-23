type IconProps = { className?: string }

const Icon = ({ className = 'size-5', path }: IconProps & { path: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
)

export const EnvelopeIcon = (props: IconProps) => (
  <Icon {...props} path="M3 6h18v12.5H3zM3.5 6.5 12 13l8.5-6.5" />
)
export const CameraIcon = (props: IconProps) => (
  <Icon
    {...props}
    path="M3 8h4l1.5-2.5h7L17 8h4v11H3zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z"
  />
)
export const CardIcon = (props: IconProps) => (
  <Icon {...props} path="M3 5.5h18v13H3zM6.5 9.5h4v5h-4zM14 10h4M14 14h4" />
)

/** A Heidschnucke: curly horns, a dark face, and an opinion. */
export const SheepLogo = ({ className = 'size-8' }: IconProps) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M8 13a4 4 0 0 1 3-6 5.4 5.4 0 0 1 10 0 4 4 0 0 1 3 6 4.4 4.4 0 0 1-1.6 7.6 6.6 6.6 0 0 1-12.8 0A4.4 4.4 0 0 1 8 13z"
      fill="#f4efe6"
    />
    <path
      d="M16 11c3.4 0 4.6 2.2 4.2 6-.4 4-2 7.6-4.2 7.6S12.2 21 11.8 17c-.4-3.8.8-6 4.2-6z"
      fill="#3a3036"
    />
    <path
      d="M12.2 12.4C8 10.4 4.6 13 5.4 16.4c.6 2.6 3.8 2.6 4 .4M19.8 12.4c4.2-2 7.6.6 6.8 4-.6 2.6-3.8 2.6-4 .4"
      fill="none"
      stroke="#8c7355"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="14.2" cy="16.4" r=".9" fill="#fff" />
    <circle cx="17.8" cy="16.4" r=".9" fill="#fff" />
  </svg>
)
