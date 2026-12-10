"use server";

import "@/lib/zod-ru";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { isAgentId } from "@/lib/agents/registry";
import { parseAgentSettingsForm } from "@/lib/agents/settings-schema";
import { ensureAgentsSeeded } from "@/lib/data/agents";

export interface SaveSettingsState {
  ok: boolean;
  message: string | null;
  fieldErrors: Record<string, string>;
  savedAt: string | null;
}

export async function saveAgentSettings(
  agentId: string,
  _prev: SaveSettingsState,
  form: FormData,
): Promise<SaveSettingsState> {
  if (!isAgentId(agentId)) {
    return { ok: false, message: "Неизвестный агент.", fieldErrors: {}, savedAt: null };
  }
  const parsed = parseAgentSettingsForm(form);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= key === "maxRetries" && issue.code === "invalid_type" ? "Укажите число от 0 до 5" : issue.message;
    }
    return { ok: false, message: "Проверьте поля формы.", fieldErrors, savedAt: null };
  }
  try {
    await ensureAgentsSeeded();
    await db.agent.update({ where: { id: agentId }, data: parsed.data });
  } catch (err) {
    console.error("[agents] failed to save settings", err);
    return {
      ok: false,
      message: "Не удалось сохранить настройки: база данных недоступна.",
      fieldErrors: {},
      savedAt: null,
    };
  }
  refresh();
  return { ok: true, message: "Настройки сохранены.", fieldErrors: {}, savedAt: new Date().toISOString() };
}
