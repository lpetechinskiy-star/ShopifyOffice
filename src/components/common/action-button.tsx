"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import type { ActionResult } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Runs a bound server action and shows its honest result next to the button. */
export function ActionButton({
  action,
  children,
  variant = "outline",
  size = "sm",
  confirm,
  className,
  goTo,
  testId,
}: {
  action: () => Promise<ActionResult>;
  children: React.ReactNode;
  variant?: "default" | "outline" | "ghost" | "destructive" | "secondary";
  size?: "sm" | "default";
  confirm?: string;
  className?: string;
  /** Navigate to `${goTo}/${result.id}` on success */
  goTo?: string;
  testId?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const router = useRouter();
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={pending}
        data-testid={testId}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => {
            const r = await action();
            setResult(r);
            if (r.ok && goTo && r.id) router.push(`${goTo}/${r.id}`);
          });
        }}
      >
        {pending && <LoaderCircle className="animate-spin" />}
        {children}
      </Button>
      {result && (
        <span role="status" className={cn("text-[12px]", result.ok ? "text-brand" : "text-status-error")}>
          {result.message}
        </span>
      )}
    </span>
  );
}
