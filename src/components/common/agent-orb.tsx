import { getAgentDefinition } from "@/lib/agents/registry";
import { cn } from "@/lib/utils";

/** The agent's own colour: one value for the office, feed, board and orbs. */
export function agentColor(id: string | null | undefined): string {
  return (id && getAgentDefinition(id)?.appearance.accent) || "#8a8a8a";
}

/**
 * A glowing sphere in the agent's colour (radial gradient). It breathes
 * while the agent works; still otherwise, and still for reduced motion.
 */
export function AgentOrb({
  id,
  working = false,
  dim = false,
  className,
}: {
  id: string;
  working?: boolean;
  /** off duty: the same orb, quieter */
  dim?: boolean;
  className?: string;
}) {
  const c = agentColor(id);
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block size-9 shrink-0 rounded-full",
        working && "motion-safe:animate-[orb-pulse_2.4s_ease-in-out_infinite]",
        dim && "opacity-55 saturate-50",
        className,
      )}
      style={{
        background: `radial-gradient(circle at 34% 30%, #ffffffcc 0%, ${c} 26%, ${c}99 52%, ${c}22 78%, transparent 80%)`,
        boxShadow: working ? `0 0 18px -2px ${c}aa` : `0 0 12px -6px ${c}88`,
      }}
    />
  );
}
