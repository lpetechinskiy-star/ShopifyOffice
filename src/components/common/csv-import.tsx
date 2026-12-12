"use client";

import { guardAction } from "@/lib/guard-action";
import { useActionState } from "react";
import { LoaderCircle, Upload } from "lucide-react";
import { importCsvAction } from "@/app/actions/imports";
import type { ActionResult } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CsvImport({ kind, columns }: { kind: "products" | "suppliers"; columns: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(guardAction<ActionResult | null, FormData>(importCsvAction), null);
  return (
    <form action={action} className="space-y-2" data-testid={`csv-import-${kind}`}>
      <input type="hidden" name="kind" value={kind} />
      <p className="text-[12.5px] text-muted-foreground">
        Колонки (первая строка): <span className="font-mono text-[11.5px] text-foreground/80">{columns}</span>. До 500 строк, 1 МБ.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input type="file" name="file" accept=".csv,text/csv" required className="max-w-full text-[12.5px] file:mr-2 file:rounded-md file:border file:bg-secondary file:px-2.5 file:py-1 file:text-[12px] file:text-foreground" />
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Upload />} Импорт
        </Button>
      </div>
      {state && <p role="status" className={cn("text-[12.5px]", state.ok ? "text-brand" : "text-status-error")}>{state.message}</p>}
    </form>
  );
}
