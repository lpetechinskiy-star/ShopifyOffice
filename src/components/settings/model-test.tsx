"use client";

import { callAction } from "@/lib/guard-action";
import { useState, useTransition } from "react";
import { LoaderCircle, PlugZap } from "lucide-react";
import { testModelAction, type ModelTestResult } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";

/** «Проверить»: one short request to the selected model; the real reply or the real error. */
export function ModelTest() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ModelTestResult | null>(null);
  return (
    <div className="space-y-2" data-testid="model-test">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => setResult(await callAction(testModelAction)))
        }
      >
        {pending ? <LoaderCircle className="animate-spin" /> : <PlugZap />}{" "}
        Проверить
      </Button>
      {result && (
        <div
          role="status"
          data-testid="model-test-result"
          className={`rounded-lg border px-3 py-2 text-[12.5px] ${result.ok ? "border-brand/30 bg-brand-soft" : "border-status-error/30 bg-status-error/8"}`}
        >
          <div className="font-medium">
            {result.message}
            {result.durationMs !== undefined &&
              ` · ${formatDuration(result.durationMs)}`}
          </div>
          {result.reply && (
            <div className="mt-0.5 text-muted-foreground">
              Ответ: «{result.reply}»
            </div>
          )}
          {result.hint && (
            <div className="mt-0.5 text-muted-foreground">{result.hint}</div>
          )}
        </div>
      )}
    </div>
  );
}
