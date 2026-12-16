import { cn } from "@/lib/utils";

/**
 * Section title. Pass `accent` to set the closing words of the title in the
 * editorial serif (it must be the end of `title`).
 */
export function SectionHeading({
  eyebrow,
  title,
  accent,
  lead,
  id,
  align = "left",
  tone = "dark",
  className,
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  lead?: string;
  id?: string;
  align?: "left" | "center";
  tone?: "dark" | "light";
  className?: string;
}) {
  const split = accent && title.endsWith(accent) ? title.length - accent.length : -1;
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className={cn("eyebrow mb-5", tone === "light" && "eyebrow-light")}>{eyebrow}</p>}
      <h2 id={id} className={cn("text-title font-semibold text-balance", tone === "light" && "text-white")}>
        {split >= 0 ? (
          <>
            {title.slice(0, split)}
            <span className={cn("accent text-[1.08em]", tone === "light" && "!text-mint")}>{accent}</span>
          </>
        ) : (
          title
        )}
      </h2>
      {lead && (
        <p className={cn("mt-5 text-[1.0625rem] leading-relaxed text-pretty md:text-lg", tone === "light" ? "text-white/70" : "text-muted")}>{lead}</p>
      )}
    </div>
  );
}
