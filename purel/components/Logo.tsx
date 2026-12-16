import { cn } from "@/lib/utils";

/** PUREL wordmark: a soft squircle (the device seen from the front) beside the name. */
export function Logo({ className, withMark = true }: { className?: string; withMark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-ink", className)}>
      {withMark && (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className="shrink-0">
          <path
            d="M12 1.75c6.9 0 10.25 3.35 10.25 10.25S18.9 22.25 12 22.25 1.75 18.9 1.75 12 5.1 1.75 12 1.75Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <circle cx="12" cy="12" r="4.1" fill="currentColor" />
        </svg>
      )}
      <span className="text-[1.05rem] font-semibold leading-none tracking-[0.22em]">PUREL</span>
    </span>
  );
}
