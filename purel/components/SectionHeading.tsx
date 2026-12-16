import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  lead,
  id,
  align = "left",
  className,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
  id?: string;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      <h2 id={id} className="text-title font-semibold text-balance">
        {title}
      </h2>
      {lead && <p className="mt-5 text-[1.0625rem] leading-relaxed text-muted text-pretty md:text-lg">{lead}</p>}
    </div>
  );
}
