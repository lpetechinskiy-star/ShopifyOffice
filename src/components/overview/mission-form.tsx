"use client";

import Link from "next/link";
import { guardAction } from "@/lib/guard-action";
import { useActionState, useState } from "react";
import { ArrowRight, Link2, LoaderCircle, Sparkles } from "lucide-react";
import { createMission, type MissionState } from "@/app/actions/missions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const INTENT_OPTIONS = [
  { value: "auto", label: "Определить автоматически" },
  { value: "product_research", label: "Полное исследование товаров" },
  { value: "market_analysis", label: "Анализ рынка" },
  { value: "supplier_search", label: "Поиск поставщиков" },
  { value: "ad_strategy", label: "Рекламная стратегия" },
  { value: "profit", label: "Юнит-экономика" },
  { value: "store", label: "Подготовка магазина" },
];

const EXAMPLES = [
  "Найди 3 товара для дома с круглогодичным спросом для рынка США",
  "Проанализируй рынок портативных блендеров",
  "Посчитай юнит-экономику LED-зеркала",
];

const initial: MissionState = {
  ok: false,
  message: null,
  workflowId: null,
  fieldErrors: {},
};

export function MissionForm({ className }: { className?: string }) {
  const [state, action, pending] = useActionState(guardAction(createMission), initial);
  const [goal, setGoal] = useState("");
  const [showUrls, setShowUrls] = useState(false);

  return (
    <form
      action={action}
      className={cn("rounded-xl border bg-card p-4 shadow-soft", className)}
      data-testid="mission-form"
    >
      <div className="mb-2 flex items-center gap-2">
        <Sparkles className="size-4 text-brand" strokeWidth={1.75} />
        <h2 className="text-[14px] font-semibold">Новая миссия</h2>
      </div>
      <p className="mb-3 text-[12.5px] leading-relaxed text-muted-foreground">
        Оркестратор определит тип задачи, составит план с зависимостями и
        раздаст шаги агентам. Внешних действий без вашего подтверждения не
        будет.
      </p>
      <Textarea
        name="goal"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
        placeholder="Например: найди товары для владельцев собак с проблемой шерсти на мебели"
        rows={3}
        aria-invalid={Boolean(state.fieldErrors.goal)}
        className="resize-none text-[13.5px]"
      />
      {state.fieldErrors.goal && (
        <p className="mt-1 text-[12px] text-status-error">
          {state.fieldErrors.goal}
        </p>
      )}
      {!goal && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setGoal(e)}
              className="rounded-full border px-2.5 py-1 text-[12px] text-muted-foreground hover:border-brand/40 hover:text-foreground"
            >
              {e}
            </button>
          ))}
        </div>
      )}
      {showUrls && (
        <div className="mt-2">
          <Textarea
            name="urls"
            rows={2}
            placeholder="https://… (по одной ссылке в строке: страницы товаров, конкурентов, поставщиков)"
            className="resize-none font-mono text-[12px]"
          />
          {state.fieldErrors.urls && (
            <p className="mt-1 text-[12px] text-status-error">
              {state.fieldErrors.urls}
            </p>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          name="intent"
          defaultValue="auto"
          className="h-8 rounded-lg border bg-background px-2 text-[12.5px] text-foreground"
          aria-label="Тип задачи"
        >
          {INTENT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {!showUrls && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowUrls(true)}
          >
            <Link2 /> Добавить ссылки
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          className="ml-auto"
          disabled={pending || goal.trim().length < 5}
        >
          {pending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
          {pending ? "Планирование…" : "Запустить"}
        </Button>
      </div>
      {state.message && (
        <div
          role="status"
          className={cn(
            "mt-3 rounded-lg px-3 py-2 text-[12.5px]",
            state.ok
              ? "bg-brand-soft text-brand"
              : "bg-status-error/10 text-status-error",
          )}
        >
          {state.message}{" "}
          {state.workflowId && (
            <Link
              href={`/tasks/${state.workflowId}`}
              className="font-medium underline underline-offset-2"
            >
              Открыть план
            </Link>
          )}
        </div>
      )}
    </form>
  );
}
