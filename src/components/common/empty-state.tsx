import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title = "Пока недостаточно данных",
  description,
  icon: Icon = Inbox,
  className,
  compact = false,
}: {
  title?: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed bg-muted/40 text-center",
        compact ? "gap-1 px-4 py-5" : "gap-2 px-6 py-10",
        className,
      )}
    >
      <Icon className={cn("text-muted-foreground/70", compact ? "size-4" : "size-5")} strokeWidth={1.75} />
      <p className="text-[13px] font-medium">{title}</p>
      {description && <p className="max-w-sm text-[12px] leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  );
}
