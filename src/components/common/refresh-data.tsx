"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";
import {
  refreshProductDataAction,
  type ActionResult,
} from "@/app/actions/tasks";
import { callAction } from "@/lib/guard-action";
import { cn } from "@/lib/utils";

/** «Обновить» for stale numbers: queues the agent that collected them. */
export function RefreshData({
  productId,
  agentId,
}: {
  productId: string;
  agentId: "market-analyst" | "supplier-manager" | "profit-analyst";
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  if (result?.ok)
    return (
      <span
        className="text-[11px] text-muted-foreground"
        role="status"
        data-testid="refresh-result"
      >
        в очереди
        {result.id && (
          <>
            {" · "}
            <Link
              href={`/tasks/${result.id}`}
              className="underline underline-offset-2"
            >
              задача
            </Link>
          </>
        )}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={pending}
        data-testid="refresh-data"
        className="inline-flex items-center gap-0.5 rounded px-1 text-[11px] text-status-approval underline-offset-2 hover:underline disabled:opacity-60"
        onClick={() =>
          start(async () =>
            setResult(
              await callAction(() =>
                refreshProductDataAction(productId, agentId),
              ),
            ),
          )
        }
      >
        {pending ? (
          <LoaderCircle className="size-3 animate-spin" />
        ) : (
          <RefreshCw className="size-3" />
        )}{" "}
        Обновить
      </button>
      {result && !result.ok && (
        <span className={cn("text-[11px] text-status-error")}>
          {result.message}
        </span>
      )}
    </span>
  );
}
