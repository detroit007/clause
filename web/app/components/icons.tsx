/** Sidebar toggle: a wide rounded panel with a short rail marker. */
export function SidebarIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.75" y="3.75" width="16.5" height="12.5" rx="3" />
      <path d="M5.75 8v4" />
    </svg>
  );
}
