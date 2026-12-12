"use client";

import { guardAction } from "@/lib/guard-action";
import { useActionState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { saveSettingsAction, type SettingsState } from "@/app/actions/settings";
import type { SettingsGroup } from "@/server/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface SettingsField {
  name: string;
  label: string;
  type: "number" | "text" | "checkbox" | "select" | "segmented";
  value: string | number | boolean | null;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  options?: { value: string; label: string }[];
  suffix?: string;
}

const initial: SettingsState = { ok: false, message: null, fieldErrors: {} };

export function SettingsForm({
  group,
  fields,
  submitLabel = "Сохранить",
  columns = 2,
}: {
  group: SettingsGroup;
  fields: SettingsField[];
  submitLabel?: string;
  columns?: 1 | 2 | 3;
}) {
  const [state, action, pending] = useActionState(
    guardAction(saveSettingsAction.bind(null, group)),
    initial,
  );
  return (
    <form
      action={action}
      className="space-y-3"
      data-testid={`settings-${group}`}
    >
      <div
        className={cn(
          "grid gap-3",
          columns === 2 && "sm:grid-cols-2",
          columns === 3 && "sm:grid-cols-3",
        )}
      >
        {fields.map((f) => (
          <label
            key={f.name}
            className={cn(
              "block",
              f.type === "checkbox" &&
                "flex items-center gap-2 sm:col-span-full",
            )}
          >
            {f.type === "checkbox" ? (
              <>
                <input
                  type="checkbox"
                  name={f.name}
                  defaultChecked={Boolean(f.value)}
                  className="size-4 accent-[var(--brand)]"
                />
                <span className="text-[13px]">{f.label}</span>
              </>
            ) : (
              <>
                <span className="mb-1 block text-[12px] text-muted-foreground">
                  {f.label}
                </span>
                {f.type === "segmented" ? (
                  <div
                    role="radiogroup"
                    aria-label={f.label}
                    className="inline-flex rounded-lg border bg-background p-0.5"
                    data-testid={`field-${f.name}`}
                  >
                    {f.options?.map((o) => (
                      <label key={o.value} className="cursor-pointer">
                        <input
                          type="radio"
                          name={f.name}
                          value={o.value}
                          defaultChecked={String(f.value) === o.value}
                          className="peer sr-only"
                        />
                        <span className="block rounded-md px-3 py-1.5 text-[13px] text-muted-foreground transition-colors peer-checked:bg-white/[0.08] peer-checked:text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring/40">
                          {o.label}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : f.type === "select" ? (
                  <select
                    name={f.name}
                    defaultValue={f.value === null ? "" : String(f.value)}
                    className="h-9 w-full rounded-lg border bg-background px-2 text-[13px]"
                  >
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="relative">
                    <Input
                      name={f.name}
                      type={f.type}
                      inputMode={f.type === "number" ? "decimal" : undefined}
                      defaultValue={f.value === null ? "" : String(f.value)}
                      min={f.min}
                      max={f.max}
                      step={f.step ?? "any"}
                      placeholder={f.placeholder}
                      aria-invalid={Boolean(state.fieldErrors[f.name])}
                      className={cn("text-[13px]", f.suffix && "pr-10")}
                    />
                    {f.suffix && (
                      <span className="pointer-events-none absolute top-2 right-3 text-[12px] text-muted-foreground">
                        {f.suffix}
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
            {f.hint && f.type !== "checkbox" && (
              <span className="mt-1 block text-[11.5px] text-muted-foreground">
                {f.hint}
              </span>
            )}
            {state.fieldErrors[f.name] && (
              <span className="mt-1 block text-[12px] text-status-error">
                {state.fieldErrors[f.name]}
              </span>
            )}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Save />}{" "}
          {submitLabel}
        </Button>
        {state.message && (
          <span
            role="status"
            className={cn(
              "text-[12.5px]",
              state.ok ? "text-brand" : "text-status-error",
            )}
          >
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
