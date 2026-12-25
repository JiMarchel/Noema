import { cn } from '#/lib/utils'

export function NoemaLogo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      {/* Theme-aware rounded backdrop */}
      <rect width="64" height="64" rx="16" fill="var(--primary)" />

      {/* Cute panda ears */}
      <circle cx="17.5" cy="19.5" r="7.5" fill="#262522" />
      <circle cx="46.5" cy="19.5" r="7.5" fill="#262522" />
      <circle cx="17.5" cy="19.5" r="3.5" fill="#46423C" />
      <circle cx="46.5" cy="19.5" r="3.5" fill="#46423C" />

      {/* Chubby round panda head */}
      <ellipse cx="32" cy="36" rx="20.5" ry="18" fill="#FAF9F5" />

      {/* Panda eye patches */}
      <ellipse
        cx="23.5"
        cy="34.5"
        rx="5.4"
        ry="6.4"
        transform="rotate(-16 23.5 34.5)"
        fill="#262522"
      />
      <ellipse
        cx="40.5"
        cy="34.5"
        rx="5.4"
        ry="6.4"
        transform="rotate(16 40.5 34.5)"
        fill="#262522"
      />

      {/* Bright friendly eyes */}
      <circle cx="24.2" cy="33.8" r="2.1" fill="#FAF9F5" />
      <circle cx="39.8" cy="33.8" r="2.1" fill="#FAF9F5" />
      <circle cx="24.9" cy="33.1" r="0.8" fill="#FFFFFF" />
      <circle cx="40.5" cy="33.1" r="0.8" fill="#FFFFFF" />

      {/* Subtle warm blush */}
      <ellipse
        cx="18.5"
        cy="40.5"
        rx="3"
        ry="1.8"
        fill="#E69A83"
        fillOpacity="0.55"
      />
      <ellipse
        cx="45.5"
        cy="40.5"
        rx="3"
        ry="1.8"
        fill="#E69A83"
        fillOpacity="0.55"
      />

      {/* Button nose & gentle smile */}
      <ellipse cx="32" cy="39.8" rx="3.1" ry="2.2" fill="#262522" />
      <path
        d="M28.5 43.2C29.6 44.5 31 44.5 32 43.2C33 44.5 34.4 44.5 35.5 43.2"
        stroke="#262522"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
