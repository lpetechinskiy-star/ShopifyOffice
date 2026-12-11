"use server";

import { count } from "@/lib/format";
import "@/lib/zod-ru";
import { refresh } from "next/cache";
import { z } from "zod";
import { createWorkflowFromGoal } from "@/server/orchestrator/planner";
import { DuplicateTaskError } from "@/server/queue/queue";
import { INTENTS } from "@/server/orchestrator/plans";

export interface MissionState {
  ok: boolean;
  message: string | null;
  workflowId: string | null;
  fieldErrors: Record<string, string>;
}

const FormSchema = z.object({
  goal: z.string().trim().min(5, "Опишите задачу подробнее (минимум 5 символов)").max(2000, "Слишком длинное описание"),
  intent: z.enum(["auto", ...INTENTS]).default("auto"),
  urls: z
    .string()
    .default("")
    .transform((v) => v.split(/\s+/).map((u) => u.trim()).filter(Boolean))
    .pipe(z.array(z.url({ protocol: /^https?$/, error: "Укажите ссылки вида https://…" })).max(10, "Не больше 10 ссылок")),
});

/** Creates an orchestrated workflow from the Overview / Tasks mission form. */
export async function createMission(_prev: MissionState, form: FormData): Promise<MissionState> {
  const parsed = FormSchema.safeParse({
    goal: form.get("goal") ?? "",
    intent: form.get("intent") || "auto",
    urls: form.get("urls") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, message: "Проверьте поля формы.", workflowId: null, fieldErrors };
  }
  try {
    const res = await createWorkflowFromGoal({ goal: parsed.data.goal, intent: parsed.data.intent, urls: parsed.data.urls });
    refresh();
    const planning = res.planning === "keywords" ? " Модель недоступна — тип задачи определён по ключевым словам." : "";
    return { ok: true, message: `Миссия создана: ${count(res.steps, "шаг", "шага", "шагов")} в очереди.${planning}`, workflowId: res.workflowId, fieldErrors: {} };
  } catch (err) {
    if (err instanceof DuplicateTaskError) {
      return { ok: false, message: "Такая миссия уже выполняется.", workflowId: err.existingId, fieldErrors: {} };
    }
    console.error("[missions] create failed", err);
    return { ok: false, message: "Не удалось создать миссию: база данных недоступна.", workflowId: null, fieldErrors: {} };
  }
}
