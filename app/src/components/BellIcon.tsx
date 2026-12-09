export function BellIcon({ className = "", ringing = false }: { className?: string; ringing?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${className} ${ringing ? "ring-bell" : ""}`} aria-hidden>
      <path
        d="M12 3a6 6 0 0 0-6 6v3.6L4.4 15.4A1 1 0 0 0 5.3 17h13.4a1 1 0 0 0 .9-1.6L18 12.6V9a6 6 0 0 0-6-6Z"
        fill="currentColor"
      />
      <path d="M9.5 19a2.5 2.5 0 0 0 5 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
