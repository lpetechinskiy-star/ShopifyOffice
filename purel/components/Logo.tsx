import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * PUREL mark: a lowercase "p" whose bowl is the device itself — the soft
 * squircle with its round control — standing on a stem.
 */
export function LogoMark({ className, tone = "brand" }: { className?: string; tone?: "brand" | "light" }) {
  const id = useId();
  const light = tone === "light";
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={id} x1="5" y1="3" x2="26" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={light ? "#e1eee5" : "#2f7c78"} />
          <stop offset=".6" stopColor={light ? "#b9d8c5" : "#174e50"} />
          <stop offset="1" stopColor={light ? "#8fbfa5" : "#0f3b3d"} />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        fillRule="evenodd"
        d="M17 2.5c8.2 0 11.5 3.3 11.5 11.5S25.2 25.5 17 25.5c-2.6 0-4.6-.3-6.2-1V28a2.5 2.5 0 0 1-5 0V14C5.8 5.8 8.8 2.5 17 2.5Zm0 6.6a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Z"
      />
      <circle cx="17" cy="14" r="2.3" fill={light ? "#f0a889" : "#8fbfa5"} />
    </svg>
  );
}

/** Mark + lowercase wordmark. */
export function Logo({ className, tone = "brand", withMark = true }: { className?: string; tone?: "brand" | "light"; withMark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", tone === "light" ? "text-white" : "text-ink", className)}>
      {withMark && <LogoMark tone={tone} className="size-[26px]" />}
      <span aria-hidden="true" className="text-[1.45rem] font-semibold leading-none tracking-[-0.055em]">purel</span>
      <span className="sr-only">PUREL</span>
    </span>
  );
}
