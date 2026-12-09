import { cn } from "@/lib/utils";
import { ShaderCanvas } from "@/components/ui/shader-canvas";

/**
 * Light that sits behind a page's opening block and bleeds to the edges of
 * the content column (it cancels main's padding). Only for hero/header
 * areas, never behind data. Its bottom edge must stop at the header's bottom
 * margin: a positioned header paints above the blocks that follow it, so any
 * further overlap would tint the cards below.
 */
export function AmbientBackdrop({
  focus,
  intensity,
  className,
}: {
  focus?: [number, number];
  intensity?: number;
  className?: string;
}) {
  return (
    <ShaderCanvas
      focus={focus}
      intensity={intensity}
      className={cn("-inset-x-4 -top-5 -bottom-5 -z-10 md:-inset-x-7 md:-top-6", className)}
    />
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  ambient = false,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  /** Soft animated green light behind the header. For hero-like pages only. */
  ambient?: boolean;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3",
        ambient && "relative isolate",
        className,
      )}
    >
      {ambient && <AmbientBackdrop />}
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-[12px] font-medium text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}
