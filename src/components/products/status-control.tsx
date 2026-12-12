"use client";

import { callAction } from "@/lib/guard-action";
import { useState, useTransition } from "react";
import { setProductStatusAction } from "@/app/actions/tasks";
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABEL, type ProductStatus } from "@/lib/domain/product";
import { cn } from "@/lib/utils";

export function ProductStatusControl({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [current, setCurrent] = useState(status);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <div role="radiogroup" aria-label="Статус товара" className="flex flex-wrap gap-1.5" data-testid="product-status">
        {PRODUCT_STATUSES.map((s: ProductStatus) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={current === s}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await callAction(() => setProductStatusAction(id, s));
                if (r.ok) setCurrent(s);
                setError(r.ok ? null : r.message);
              })
            }
            className={cn("rounded-full border px-2.5 py-1 text-[12px] transition-colors", current === s ? "border-brand/60 bg-brand-soft text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {PRODUCT_STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-[12px] text-status-error">{error}</p>}
    </div>
  );
}
