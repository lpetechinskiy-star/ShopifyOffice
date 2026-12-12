"use client";

import { guardAction } from "@/lib/guard-action";
import { useActionState, useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { saveAgentSettings, type SaveSettingsState } from "@/app/agents/[slug]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const INITIAL: SaveSettingsState = { ok: false, message: null, fieldErrors: {}, savedAt: null };

export function AgentSettingsForm({
  agentId,
  defaults,
}: {
  agentId: string;
  defaults: { enabled: boolean; temperature: number | null; maxRetries: number; notes: string };
}) {
  const [state, action, pending] = useActionState(guardAction(saveAgentSettings.bind(null, agentId)), INITIAL);
  const [enabled, setEnabled] = useState(defaults.enabled);
  const err = state.fieldErrors;

  return (
    <form action={action} className="space-y-4" data-testid="agent-settings-form" noValidate>
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="enabled">Агент включён</Label>
          <p className="mt-1 text-[12px] text-muted-foreground">Отключённый агент не получает новые задачи.</p>
        </div>
        <Switch id="enabled" name="enabled" checked={enabled} onCheckedChange={setEnabled} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="temperature">Температура</Label>
          <Input
            id="temperature"
            name="temperature"
            inputMode="decimal"
            placeholder="Глобальная"
            defaultValue={defaults.temperature ?? ""}
            aria-invalid={Boolean(err.temperature)}
          />
          {err.temperature && <p className="text-[11.5px] text-destructive">{err.temperature}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="maxRetries">Повторов при сбое</Label>
          <Input
            id="maxRetries"
            name="maxRetries"
            inputMode="numeric"
            defaultValue={defaults.maxRetries}
            aria-invalid={Boolean(err.maxRetries)}
          />
          {err.maxRetries && <p className="text-[11.5px] text-destructive">{err.maxRetries}</p>}
        </div>
      </div>
      <p className="-mt-2 text-[11.5px] text-muted-foreground">
        Пусто = глобальная температура модели (0–2). Повторы: 0–5. Применяются к следующим задачам агента.
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Дополнительные инструкции</Label>
        <Textarea
          id="notes"
          name="notes"
          rows={3}
          defaultValue={defaults.notes}
          placeholder="Например: фокус на товарах для дома до $40"
          aria-invalid={Boolean(err.notes)}
        />
        {err.notes && <p className="text-[11.5px] text-destructive">{err.notes}</p>}
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <LoaderCircle className="size-3.5 animate-spin" />}
          Сохранить
        </Button>
        {state.message && (
          <p
            role="status"
            className={state.ok ? "flex items-center gap-1 text-[12px] text-[oklch(0.45_0.1_158)]" : "text-[12px] text-destructive"}
          >
            {state.ok && <Check className="size-3.5" />}
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
