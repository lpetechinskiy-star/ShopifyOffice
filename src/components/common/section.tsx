import { cn } from "@/lib/utils";

/** Standard content card with a title row. */
export function Section({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("rounded-xl border bg-card shadow-soft", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold tracking-tight">{title}</h2>
          {description && <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className={cn("px-4 pt-3 pb-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function JsonBlock({ value, maxHeight = 320 }: { value: unknown; maxHeight?: number }) {
  if (value === null || value === undefined) return <p className="text-[12px] text-muted-foreground">—</p>;
  return (
    <pre className="overflow-auto rounded-lg bg-background/70 p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-foreground/85" style={{ maxHeight }}>
      {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11.5px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[13px]">{children}</dd>
    </div>
  );
}

/** Small select used in GET filter forms. */
export function FilterSelect({ name, defaultValue, options, label }: { name: string; defaultValue?: string; options: { value: string; label: string }[]; label: string }) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} aria-label={label} className="h-8 rounded-lg border bg-background px-2 text-[12.5px]">
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
