"use client";

import { callAction } from "@/lib/guard-action";
import { useState, useTransition } from "react";
import { LoaderCircle, PlugZap } from "lucide-react";
import {
  testCjAction,
  testModelAction,
  testTavilyAction,
  type ModelTestResult,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";

const ACTIONS = {
  model: testModelAction,
  tavily: testTavilyAction,
  cj: testCjAction,
} as const;

/**
 * «Проверить»: one short request to the selected model (or a free account
 * call for Tavily / CJ); the real answer or the real error.
 */
export function ModelTest({ kind = "model" }: { kind?: keyof typeof ACTIONS }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ModelTestResult | null>(null);
  return (
    <div className="space-y-2" data-testid={kind === "model" ? "model-test" : `${kind}-test`}>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => setResult(await callAction(ACTIONS[kind])))
        }
      >
        {pending ? <LoaderCircle className="animate-spin" /> : <PlugZap />}{" "}
        Проверить
      </Button>
      {result && (
        <div
          role="status"
          data-testid={kind === "model" ? "model-test-result" : `${kind}-test-result`}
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
