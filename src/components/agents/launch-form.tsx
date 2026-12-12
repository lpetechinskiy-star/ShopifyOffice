"use client";

import Link from "next/link";
import { guardAction } from "@/lib/guard-action";
import { useActionState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { launchAgentAction, type ActionResult } from "@/app/actions/tasks";
import type { AgentId } from "@/lib/agents/registry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Queues one task for an agent. Used on the agent page (test task), product
 * pages and module pages. The result is a real task visible in Tasks.
 */
export function LaunchForm({
  agentId,
  productIds = [],
  productOptions,
  textLabel,
  textPlaceholder,
  showText = true,
  showUrls = true,
  showStoreUrl = false,
  submitLabel = "Запустить",
  className,
  compact = false,
}: {
  agentId: AgentId;
  productIds?: string[];
  /** Lets the user pick one product from the database instead of typing a name */
  productOptions?: { id: string; name: string }[];
  textLabel?: string;
  textPlaceholder?: string;
  showText?: boolean;
  showUrls?: boolean;
  showStoreUrl?: boolean;
  submitLabel?: string;
  className?: string;
  compact?: boolean;
}) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(guardAction<ActionResult | null, FormData>(launchAgentAction), null);
  return (
    <form action={action} className={cn("space-y-2", className)} data-testid={`launch-${agentId}`}>
      <input type="hidden" name="agentId" value={agentId} />
      {productOptions ? (
        <label className="block">
          <span className="mb-1 block text-[12px] text-muted-foreground">Товар из базы</span>
          <select name="productIds" defaultValue="" className="h-9 w-full rounded-lg border bg-background px-2 text-[13px]">
            <option value="">— указать название ниже —</option>
            {productOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="productIds" value={productIds.join(",")} />
      )}
      {showText && (
        <label className="block">
          {textLabel && <span className="mb-1 block text-[12px] text-muted-foreground">{textLabel}</span>}
          <Input name="text" placeholder={textPlaceholder} maxLength={200} className="text-[13px]" />
        </label>
      )}
      {showUrls && !compact && (
        <label className="block">
          <span className="mb-1 block text-[12px] text-muted-foreground">Ссылки (необязательно, по одной в строке)</span>
          <Textarea name="urls" rows={2} placeholder="https://…" className="resize-none font-mono text-[12px]" />
        </label>
      )}
      {showStoreUrl && (
        <label className="block">
          <span className="mb-1 block text-[12px] text-muted-foreground">Адрес вашего магазина (публичные страницы, необязательно)</span>
          <Input name="storeUrl" placeholder="https://….myshopify.com" className="font-mono text-[12px]" />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Play />}
          {submitLabel}
        </Button>
        {state && (
          <span role="status" className={cn("text-[12px]", state.ok ? "text-brand" : "text-status-error")}>
            {state.message}{" "}
            {state.id && (
              <Link href={`/tasks/${state.id}`} className="underline underline-offset-2">
                открыть
              </Link>
            )}
          </span>
        )}
      </div>
    </form>
  );
}
