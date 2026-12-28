import type { ReactNode } from 'react'

type IconProps = { className?: string }

function Icon({
  className = 'size-5',
  children,
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const ArrowIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Icon>
)
export const CoinIcon = ({ className = 'size-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="10"
      fill="#ffc93c"
      stroke="#2a1e20"
      strokeWidth="2.5"
    />
    <path
      d="M15.5 8.5a4.5 4.5 0 1 0 0 7M6.5 11h6M6.5 13.5h6"
      fill="none"
      stroke="#2a1e20"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
)
export const ClockIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </Icon>
)
export const ChevronIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 9.5l6 6 6-6" />
  </Icon>
)
export const HangerIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9.5 6.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8" />
    <path d="M12 10.5 3.2 16.4A1.4 1.4 0 0 0 4 19h16a1.4 1.4 0 0 0 .8-2.6z" />
  </Icon>
)
export const BarsIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 4h16M4 20h16M6 4v16M10 4v16M14 4v16M18 4v16" />
  </Icon>
)
export const RunIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="15" cy="4.5" r="1.8" />
    <path d="M7 10l3.5-2.5L14 9l-2.5 5 4 2.5-1 4.5M11.5 14L9 18H4.5M14 9l2 2.5h3.5" />
  </Icon>
)
export const PhoneIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2" />
  </Icon>
)
export const ShopIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 8h14l-1 12.5H6zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" />
  </Icon>
)
export const BowlIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 12h18l-2.5 7h-13z" />
    <path d="M8 8c0-1.5 1-1.5 1-3M12 8c0-1.5 1-1.5 1-3M16 8c0-1.5 1-1.5 1-3" />
  </Icon>
)
export const PlayIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="11" cy="12" r="7" />
    <path d="M5 9c4 0 8 3 9 9M9 5.5c1 4 4 6 8.5 6M17 17c2 0 2 3 4 3" />
  </Icon>
)
export const HeartIcon = ({ className = 'size-5' }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="#cf3527"
    aria-hidden="true"
  >
    <path d="M12 20.5S3.5 15.5 3.5 9.3A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.3c0 6.2-8.5 11.2-8.5 11.2z" />
  </svg>
)
export const FullScreenIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
  </Icon>
)
export const DotsIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.6" />
  </Icon>
)
export const InviteIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="10" cy="7" r="3" />
    <path d="M3.8 20c0-4 2.5-6.5 6.2-6.5s6.2 2.5 6.2 6.5M19 7v6M16 10h6" />
  </Icon>
)
export const CrossIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
)
export const CheckIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
)
export const BoxIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
  </Icon>
)
export const SoundIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
  </Icon>
)
export const SoundOffIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" />
  </Icon>
)
export const MinusIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12h14" />
  </Icon>
)
export const PlusIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12h14M12 5v14" />
  </Icon>
)
export const DiaryIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14" />
  </Icon>
)
export const DoorIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M14 4H5v16h9M10 12h11M17.5 8.5L21 12l-3.5 3.5" />
  </Icon>
)
export const EnvelopeIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 6h17v12h-17zM4 7l8 6 8-6" />
  </Icon>
)
export const LinkIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7L12 17" />
  </Icon>
)
export const PersonIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM5.5 20.5c0-4.4 2.6-7.2 6.5-7.2s6.5 2.8 6.5 7.2" />
  </Icon>
)
export const MapIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 4L3.5 6.5v13L9 17l6 3 5.5-2.5v-13L15 7zM9 4v13M15 7v13" />
  </Icon>
)
export const WorkIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 8h17v11h-17zM9 8V5h6v3M3.5 13h17" />
  </Icon>
)
export const RingsIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="8.5" cy="14.5" r="5.5" />
    <circle cx="15.5" cy="14.5" r="5.5" />
    <path d="M7 5.5 8.5 4 10 5.5 8.5 7.5z" />
  </Icon>
)
export const StampIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9.5 13c1-2.5-1-4-1-6a3.5 3.5 0 0 1 7 0c0 2-2 3.5-1 6M5 13h14v4H5zM5 20.5h14" />
  </Icon>
)
export const MedalIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="15" r="6" />
    <path d="M9 9.5 6 3h4.5L12 6.5 13.5 3H18l-3 6.5M12 12.5l.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.2z" />
  </Icon>
)
export const HomeIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 11.5 12 4l8 7.5M6 10v10h12V10M10 20v-5.5h4V20" />
  </Icon>
)
export const FoodIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 3c-2 1-3 3.5-3 7h3zM17 3v18" />
  </Icon>
)
export const BeerIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 8.5h10.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM15.5 11H18a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2h-2.5M8.5 12v5.5M12 12v5.5M5 8.5A2.6 2.6 0 0 1 7 4a3.5 3.5 0 0 1 6.5 0 2.6 2.6 0 0 1 2 4.5" />
  </Icon>
)
export const TrainIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.5 3.5h11v13h-11zM6.5 11h11M9.5 14h.1M14.5 14h.1M8.5 16.5l-2 4M15.5 16.5l2 4" />
  </Icon>
)
export const CarIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 17H3v-4.5l2.2-1.3L7.5 6.5h8l3 4.7 2.5 1.3V17h-2M9 17h6M5.2 11.2h13.3" />
    <circle cx="7" cy="17" r="2" />
    <circle cx="17" cy="17" r="2" />
  </Icon>
)
export const FlagIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 21V4h14v10H5M12 4v10M5 9h14" />
  </Icon>
)
export const BikeIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="6" cy="16" r="3.8" />
    <circle cx="18" cy="16" r="3.8" />
    <path d="M6 16l3.2-7.5h6L18 16M9.2 8.5L12 16H6M12 16l3.4-6M7.5 6.5h3M13.5 5.5h1.6l.6 3" />
  </Icon>
)
export const ScooterIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="6" cy="18" r="2.3" />
    <circle cx="18.5" cy="18" r="2.3" />
    <path d="M8.3 18h6.2c0-2.6 1.4-4.3 3.2-4.9L15.5 4H12" />
  </Icon>
)
export const TreeIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3a5 5 0 0 0-4.6 7A4 4 0 0 0 9 17.5h6A4 4 0 0 0 16.6 10 5 5 0 0 0 12 3zM12 11.5V21M9 21h6" />
  </Icon>
)
export const FishIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 12c3-4.5 9.5-6 14-1.5L21 7v10l-4-3.5C12.5 18 6 16.5 3 12zM7.5 11h.1M11 9c1 2 1 4 0 6" />
  </Icon>
)
export const TicketIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 7h17v3.2a1.9 1.9 0 0 0 0 3.6V17h-17v-3.2a1.9 1.9 0 0 0 0-3.6zM14.5 7v2M14.5 11v2M14.5 15v2" />
  </Icon>
)
export const CoasterIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 19c4 0 4-14 8-14s3 9 6 9 2-3 4-3M7 13v6M11 5v14M15.5 13.5V19M20 11v8M3 20h18" />
  </Icon>
)
export const WheelIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 11l-5 10h10zM12 3.5v15M4.5 11h15M6.7 5.7l10.6 10.6M17.3 5.7L6.7 16.3" />
    <circle cx="12" cy="11" r="7.5" />
  </Icon>
)
export const CarouselIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3l9 6H3zM12 9v12M6 9v7M18 9v7M4.5 21h15M5 13.5h2M17 13.5h2" />
  </Icon>
)
export const TowerIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 21V6M14 21V6M8.5 6h7L12 2.5zM10 10l4 4M14 10l-4 4M7.5 16.5h9v2.5h-9zM6 21h12" />
  </Icon>
)
export const BoatIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 14h16l-2.5 5h-11zM12 14V4M12 5l6 6.5h-6M3 21.5c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
  </Icon>
)
export const DiceIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.5 4.5h15v15h-15zM8.5 8.5h.1M15.5 15.5h.1M12 12h.1M15.5 8.5h.1M8.5 15.5h.1" />
  </Icon>
)
export const PinsIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M13 4.6a2.2 2.2 0 014.4 0c0 1.9-.9 2.6-.9 4.2 0 2 2.2 3.6 2.2 7 0 2.2-.7 4-1.4 5.2h-4.2c-.7-1.2-1.4-3-1.4-5.2 0-3.4 2.2-5 2.2-7 0-1.6-.9-2.3-.9-4.2zM13.6 8.6h3.2" />
    <circle cx="7" cy="16.5" r="4.2" />
  </Icon>
)
export const ShieldIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3l7.5 2.5v6c0 4.5-3 7.7-7.5 9.5-4.5-1.8-7.5-5-7.5-9.5v-6z" />
  </Icon>
)
export const SearchIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5l5 5" />
  </Icon>
)
export const EyeIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.75" />
  </Icon>
)
export const TrashIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 6.5h16M9 6.5V4h6v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6" />
  </Icon>
)
export const BottleIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M10 2.5h4V7c0 1.5 2.5 2 2.5 5v9h-9v-9c0-3 2.5-3.5 2.5-5zM7.5 13h9M7.5 17.5h9" />
  </Icon>
)
export const PinIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 21c4.5-5 6.5-8.2 6.5-11.5a6.5 6.5 0 0 0-13 0C5.5 12.8 7.5 16 12 21z" />
    <circle cx="12" cy="9.5" r="2.3" />
  </Icon>
)
export const HandIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11V4a1.5 1.5 0 0 1 3 0v7V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V15a6.5 6.5 0 0 1-6.5 6.5h-1A6.5 6.5 0 0 1 7 18.6L3.6 14a1.6 1.6 0 0 1 2.5-2z" />
  </Icon>
)
export const HandsIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5l6 3v5.5l-6 3-6-3V6.5zM6 6.5l6 3 6-3M12 9.5V15M3.5 14v2.5c0 2.5 2 4 4.5 4h8c2.5 0 4.5-1.5 4.5-4V14" />
  </Icon>
)
