"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, PlugZap } from "lucide-react";
import { testOllamaAction, type OllamaTestResult } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";

/** Sends one short prompt to the selected model; shows the real reply or the real error. */
export function OllamaTest() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<OllamaTestResult | null>(null);
  return (
    <div className="space-y-2" data-testid="ollama-test">
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => start(async () => setResult(await testOllamaAction()))}>
        {pending ? <LoaderCircle className="animate-spin" /> : <PlugZap />} Проверить модель
      </Button>
      {result && (
        <div role="status" className={`rounded-lg border px-3 py-2 text-[12.5px] ${result.ok ? "border-brand/30 bg-brand-soft" : "border-status-error/30 bg-status-error/8"}`}>
          <div className="font-medium">{result.message}{result.durationMs !== undefined && ` · ${formatDuration(result.durationMs)}`}</div>
          {result.reply && <div className="mt-0.5 text-muted-foreground">Ответ: «{result.reply}»</div>}
          {result.hint && <div className="mt-0.5 text-muted-foreground">{result.hint}</div>}
        </div>
      )}
    </div>
  );
}
