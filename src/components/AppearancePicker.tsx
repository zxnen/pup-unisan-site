import { useAppearance, type AppearanceMode } from '../lib/appearance'

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'h-4 w-4',
  'aria-hidden': true,
} as const

const OPTIONS: { mode: AppearanceMode; label: string; icon: React.ReactNode }[] = [
  {
    mode: 'light',
    label: 'Light',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" />
      </svg>
    ),
  },
  {
    mode: 'dark',
    label: 'Dark',
    icon: (
      <svg {...iconProps}>
        <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z" />
      </svg>
    ),
  },
  {
    mode: 'system',
    label: 'System',
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="4.5" width="18" height="12" rx="2" />
        <path d="M9 20.5h6M12 16.5v4" />
      </svg>
    ),
  },
]

/** Segmented Light / Dark / System picker. `onDark` styles it for the
 *  maroon header / admin top bar; the default styles it for page content
 *  (My account), where the global .dark overrides handle dark mode. */
export default function AppearancePicker({
  onDark = false,
  showLabels = false,
}: {
  onDark?: boolean
  showLabels?: boolean
}) {
  const { mode, setMode } = useAppearance()
  return (
    <div
      role="group"
      aria-label="Appearance: light, dark, or system"
      className={`pointer-events-auto relative z-10 inline-flex items-center gap-0.5 rounded-full border p-0.5 ${
        onDark ? 'border-gold-500/70 bg-maroon-900/60' : 'border-gray-300 bg-white'
      }`}
    >
      {OPTIONS.map((option) => {
        const active = mode === option.mode
        return (
          <button
            key={option.mode}
            type="button"
            aria-pressed={active}
            aria-label={`${option.label} appearance`}
            title={`${option.label}${option.mode === 'system' ? ' (follow device)' : ''}`}
            onClick={() => setMode(option.mode)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-semibold ${
              active
                ? 'bg-gold-500 text-maroon-900'
                : onDark
                  ? 'text-white hover:bg-maroon-700 hover:text-gold-300'
                  : 'text-black hover:bg-[#6e1124]/10'
            }`}
          >
            {option.icon}
            {showLabels ? <span>{option.label}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
