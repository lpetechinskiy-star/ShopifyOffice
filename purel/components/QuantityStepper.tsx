"use client";

import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils";

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  size = "md",
  label = "Quantity",
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max: number;
  size?: "sm" | "md";
  label?: string;
}) {
  const btn = cn(
    "grid place-items-center rounded-full text-teal transition hover:bg-mist disabled:text-line-strong disabled:hover:bg-transparent",
    size === "md" ? "size-11" : "size-9",
  );
  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-center rounded-full border border-line bg-paper", size === "md" ? "p-0.5" : "")}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        <Minus className="size-4" strokeWidth={1.8} aria-hidden="true" />
      </button>
      <output aria-live="polite" aria-label={`${label}: ${value}`} className={cn("text-center font-medium tabular-nums", size === "md" ? "w-8" : "w-6 text-sm")}>
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <Plus className="size-4" strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
}
