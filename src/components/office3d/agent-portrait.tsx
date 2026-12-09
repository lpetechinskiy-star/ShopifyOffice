"use client";

import { useState } from "react";
import { getAgentDefinition, type AgentId } from "@/lib/agents/registry";
import { cn } from "@/lib/utils";

/**
 * Portrait rendered from the office scene itself (scripts/render-portraits),
 * so the roster, hover cards and agent pages show the same people as the
 * office. Falls back to a monogram when the image is missing.
 */
export function AgentPortrait({
  id,
  className,
}: {
  id: AgentId;
  className?: string;
}) {
  const def = getAgentDefinition(id);
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1d1b18] ring-1 ring-white/[0.08]",
        className,
      )}
      style={{
        boxShadow: `inset 0 0 0 1px ${def?.appearance.accent ?? "#95bf47"}22`,
      }}
    >
      {!failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny static portraits, no optimisation pipeline needed
        <img
          src={`/portraits/${id}.webp`}
          alt=""
          className="size-full object-cover"
          onError={() => setFailed(true)}
          draggable={false}
        />
      ) : (
        <span className="font-display text-[0.8em] font-semibold text-[#e9e4dc]/80">
          {def?.name.slice(0, 1)}
        </span>
      )}
    </span>
  );
}
