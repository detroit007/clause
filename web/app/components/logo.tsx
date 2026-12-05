/** Brand mark: a bracket "C" on an indigo tile. Replace the SVG to rebrand (and app/icon.svg). */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="clause-tile" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#clause-tile)" />
      <path
        d="M20.5 10.5h-5a5.5 5.5 0 0 0 0 11h5"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="21.5" cy="16" r="1.7" fill="#c7d2fe" />
    </svg>
  );
}
