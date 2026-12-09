/** App mark: a shopping bag with a small "agent" node — not Shopify's logo. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="oklch(0.24 0.03 140)" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="oklch(0.79 0.155 128 / 0.35)" />
      <path d="M10.5 12.5h11l-1 9.2a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z" fill="none" stroke="oklch(0.79 0.155 128)" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M13.2 12.5v-1a2.8 2.8 0 0 1 5.6 0v1" fill="none" stroke="oklch(0.79 0.155 128)" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="16" cy="17.8" r="1.9" fill="oklch(0.95 0.02 120)" />
    </svg>
  );
}
