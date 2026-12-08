"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorPanel({
  title = "Что-то пошло не так",
  message,
  hint,
  onRetry,
}: {
  title?: string;
  message: string;
  hint?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-xl border border-[oklch(0.88_0.06_20)] bg-[oklch(0.985_0.012_20)] p-5">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-error" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-[13px] text-foreground/80">{message}</p>
          {hint && <p className="mt-1.5 font-mono text-[12px] text-muted-foreground">{hint}</p>}
          {onRetry && (
            <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              Повторить
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
