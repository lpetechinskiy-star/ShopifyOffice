"use client";

import { useEffect, useState } from "react";

export function OfficeWindow() {
  return (
    <svg viewBox="0 0 120 170" className="h-full w-auto" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.9 0.04 230)" />
          <stop offset="100%" stopColor="oklch(0.96 0.02 80)" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="112" height="158" rx="8" fill="oklch(0.985 0.003 85)" />
      <rect x="10" y="10" width="100" height="146" rx="4" fill="url(#sky)" />
      <path d="M10 118 Q35 100 60 112 T110 104 L110 156 L10 156 Z" fill="oklch(0.86 0.04 160)" opacity="0.55" />
      <path d="M10 132 Q45 116 80 128 T110 124 L110 156 L10 156 Z" fill="oklch(0.8 0.05 160)" opacity="0.5" />
      <rect x="58.5" y="10" width="3" height="146" fill="oklch(0.985 0.003 85)" />
      <rect x="10" y="80" width="100" height="3" fill="oklch(0.985 0.003 85)" />
      <rect x="0" y="160" width="120" height="8" rx="2" fill="oklch(0.97 0.004 85)" />
    </svg>
  );
}

export function OfficePlant() {
  return (
    <svg viewBox="0 0 80 160" className="h-full w-auto" aria-hidden>
      <path d="M22 112 L58 112 L54 156 L26 156 Z" fill="oklch(0.9 0.012 80)" />
      <rect x="20" y="108" width="40" height="7" rx="2" fill="oklch(0.94 0.01 80)" />
      <g fill="oklch(0.6 0.1 155)">
        <ellipse cx="30" cy="70" rx="7" ry="22" transform="rotate(-24 30 70)" />
        <ellipse cx="52" cy="66" rx="7" ry="24" transform="rotate(22 52 66)" />
      </g>
      <g fill="oklch(0.67 0.11 150)">
        <ellipse cx="40" cy="58" rx="7" ry="28" />
        <ellipse cx="22" cy="92" rx="6" ry="16" transform="rotate(-50 22 92)" />
        <ellipse cx="59" cy="92" rx="6" ry="16" transform="rotate(48 59 92)" />
      </g>
    </svg>
  );
}

/** Wall clock showing the real local time. */
export function OfficeClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    const first = setTimeout(update, 0);
    const id = setInterval(update, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  const h = now ? (now.getHours() % 12) + now.getMinutes() / 60 : 10;
  const m = now ? now.getMinutes() : 10;
  return (
    <svg viewBox="0 0 48 48" className="size-11" role="img" aria-label={now ? `Время ${now.toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })}` : "Часы"}>
      <circle cx="24" cy="24" r="22" fill="oklch(0.99 0.002 85)" stroke="oklch(0.3 0.01 270)" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x="23.4" y="5" width="1.2" height={i % 3 === 0 ? 4 : 2.4} rx="0.6" fill="oklch(0.45 0.01 270)" transform={`rotate(${i * 30} 24 24)`} />
      ))}
      <rect x="23.1" y="13" width="1.8" height="12" rx="0.9" fill="oklch(0.25 0.01 270)" transform={`rotate(${h * 30} 24 24)`} />
      <rect x="23.4" y="8" width="1.2" height="17" rx="0.6" fill="oklch(0.25 0.01 270)" transform={`rotate(${m * 6} 24 24)`} />
      <circle cx="24" cy="24" r="1.8" fill="oklch(0.6 0.12 165)" />
    </svg>
  );
}
