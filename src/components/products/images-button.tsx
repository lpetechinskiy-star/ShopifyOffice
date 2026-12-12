"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ImageDown, LoaderCircle } from "lucide-react";
import { fetchAllImagesAction, findImagesAction } from "@/app/actions/images";
import type { ActionResult } from "@/app/actions/tasks";
import { callAction } from "@/lib/guard-action";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * «Найти картинки» for one product, or «Подтянуть картинки» for every
 * product without one. Queues a worker task and links to it.
 */
export function ImagesButton({
  productId,
  label,
  size = "sm",
  variant = "outline",
}: {
  productId?: string;
  label: string;
  size?: "sm" | "default";
  variant?: "outline" | "secondary";
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size={size}
        variant={variant}
        disabled={pending}
        data-testid={productId ? "find-images" : "fetch-all-images"}
        onClick={() =>
          start(async () =>
            setResult(
              await callAction(() =>
                productId
                  ? findImagesAction(productId)
                  : fetchAllImagesAction(),
              ),
            ),
          )
        }
      >
        {pending ? <LoaderCircle className="animate-spin" /> : <ImageDown />}{" "}
        {label}
      </Button>
      {result && (
        <span
          role="status"
          className={cn(
            "text-[12px]",
            result.ok ? "text-muted-foreground" : "text-status-error",
          )}
          data-testid="images-result"
        >
          {result.message}
          {result.id && (
            <>
              {" · "}
              <Link
                href={`/tasks/${result.id}`}
                className="underline underline-offset-2 hover:text-foreground"
              >
                задача
              </Link>
            </>
          )}
        </span>
      )}
    </span>
  );
}
