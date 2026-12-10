import "@/lib/zod-ru";
import { z } from "zod";

/** Validation for user-editable per-agent settings (shared by form and server). */
export const AgentSettingsSchema = z.object({
  enabled: z.boolean(),
  temperature: z
    .number()
    .min(0, "Температура не может быть меньше 0")
    .max(2, "Температура не может быть больше 2")
    .nullable(),
  maxRetries: z.number().int("Только целое число").min(0, "Минимум 0").max(5, "Максимум 5"),
  notes: z.string().max(2000, "Не более 2000 символов"),
});

export type AgentSettingsInput = z.infer<typeof AgentSettingsSchema>;

/** Parse an HTML form submission into typed settings. */
export function parseAgentSettingsForm(form: FormData) {
  const temperatureRaw = String(form.get("temperature") ?? "").trim().replace(",", ".");
  const maxRetriesRaw = String(form.get("maxRetries") ?? "").trim();
  return AgentSettingsSchema.safeParse({
    enabled: form.get("enabled") === "on",
    temperature: temperatureRaw === "" ? null : Number(temperatureRaw),
    maxRetries: maxRetriesRaw === "" ? Number.NaN : Number(maxRetriesRaw),
    notes: String(form.get("notes") ?? ""),
  });
}
