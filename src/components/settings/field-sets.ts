import type { SettingsField } from "@/components/settings/settings-form";
import type { AppSettings } from "@/server/settings";
import { GEMINI_MODELS } from "@/server/ai/models";

export function financeFields(f: AppSettings["finance"]): SettingsField[] {
  return [
    {
      name: "paymentFeePercent",
      label: "Комиссия платёжной системы",
      type: "number",
      value: f.paymentFeePercent,
      suffix: "%",
      min: 0,
      max: 20,
    },
    {
      name: "paymentFeeFixed",
      label: "Фиксированная комиссия",
      type: "number",
      value: f.paymentFeeFixed,
      suffix: "$",
      min: 0,
      max: 10,
    },
    {
      name: "platformFeePercent",
      label: "Комиссия платформы",
      type: "number",
      value: f.platformFeePercent,
      suffix: "%",
      min: 0,
      max: 20,
    },
    {
      name: "defaultCpa",
      label: "CPA по умолчанию",
      type: "number",
      value: f.defaultCpa,
      suffix: "$",
      min: 0,
    },
    {
      name: "taxPercent",
      label: "Налоги",
      type: "number",
      value: f.taxPercent,
      suffix: "%",
      min: 0,
      max: 50,
    },
    {
      name: "otherCostPerOrder",
      label: "Прочие расходы на заказ",
      type: "number",
      value: f.otherCostPerOrder,
      suffix: "$",
      min: 0,
    },
  ];
}

export function aiFields(
  a: AppSettings["ai"],
  installed: { name: string; parameterSize: string | null }[] | null,
): SettingsField[] {
  const options = [
    { value: "", label: "— не выбрана —" },
    ...(installed ?? []).map((m) => ({
      value: m.name,
      label: m.parameterSize ? `${m.name} · ${m.parameterSize}` : m.name,
    })),
  ];
  if (a.model && !options.some((o) => o.value === a.model))
    options.push({
      value: a.model,
      label:
        installed === null
          ? `${a.model} (нет связи с Ollama)`
          : `${a.model} (не установлена)`,
    });
  const gemini: { value: string; label: string }[] = GEMINI_MODELS.map((m) => ({
    value: m.id,
    label: m.label,
  }));
  if (!gemini.some((o) => o.value === a.geminiModel))
    gemini.push({ value: a.geminiModel, label: a.geminiModel });
  return [
    {
      name: "provider",
      label: "Провайдер",
      type: "segmented",
      value: a.provider,
      options: [
        { value: "gemini", label: "Gemini" },
        { value: "ollama", label: "Ollama" },
      ],
      hint: "Gemini — облако Google, бесплатный тариф с лимитами. Ollama — локально, запасной вариант.",
    },
    {
      name: "geminiModel",
      label: "Модель Gemini",
      type: "select",
      value: a.geminiModel,
      options: gemini,
      hint: "На бесплатном тарифе — Hydrogen и Flash-Lite.",
    },
    {
      name: "model",
      label: "Модель Ollama",
      type: "select",
      value: a.model ?? "",
      options,
      hint:
        installed === null
          ? "Ollama недоступна — список моделей не получен."
          : installed.length === 0
            ? "Моделей нет. Установите: ollama pull qwen2.5:7b"
            : "Только установленные модели. Загрузка моделей — вручную через ollama pull.",
    },
    {
      name: "temperature",
      label: "Температура",
      type: "number",
      value: a.temperature,
      min: 0,
      max: 2,
      step: 0.05,
      hint: "0 — детерминированно, 0.4 — по умолчанию",
    },
    {
      name: "contextTokens",
      label: "Контекст",
      type: "number",
      value: a.contextTokens,
      min: 1024,
      max: 131072,
      step: 1024,
      suffix: "ток.",
      hint: "Больше — больше памяти. Для 8 ГБ RAM: 4096–8192",
    },
    {
      name: "timeoutSec",
      label: "Тайм-аут запроса",
      type: "number",
      value: a.timeoutSec,
      min: 10,
      max: 900,
      suffix: "с",
    },
  ];
}

export function browserFields(b: AppSettings["browser"]): SettingsField[] {
  return [
    {
      name: "enabled",
      label:
        "Разрешить Playwright (Chromium без окна) для страниц, которые не отдаются обычным HTTP",
      type: "checkbox",
      value: b.enabled,
    },
    {
      name: "maxConcurrentPages",
      label: "Страниц одновременно",
      type: "number",
      value: b.maxConcurrentPages,
      min: 1,
      max: 4,
    },
    {
      name: "pageTimeoutSec",
      label: "Тайм-аут страницы",
      type: "number",
      value: b.pageTimeoutSec,
      min: 5,
      max: 120,
      suffix: "с",
    },
    {
      name: "perHostDelayMs",
      label: "Пауза между запросами к одному сайту",
      type: "number",
      value: b.perHostDelayMs,
      min: 1000,
      max: 60000,
      step: 500,
      suffix: "мс",
      hint: "Вежливый темп: не меньше 1 секунды",
    },
    {
      name: "maxPagesPerTask",
      label: "Страниц на задачу",
      type: "number",
      value: b.maxPagesPerTask,
      min: 1,
      max: 20,
    },
  ];
}

export function searchFields(s: AppSettings["search"]): SettingsField[] {
  return [
    {
      name: "searxngUrl",
      label: "Адрес SearXNG (запасной поиск, необязательно)",
      type: "text",
      value: s.searxngUrl,
      placeholder: "http://127.0.0.1:8080",
      hint: "Свой локальный экземпляр с JSON-форматом. Используется, если нет ключа Tavily или Tavily недоступен.",
    },
    {
      name: "maxResults",
      label: "Результатов на запрос",
      type: "number",
      value: s.maxResults,
      min: 1,
      max: 10,
    },
  ];
}

export function workerFields(w: AppSettings["worker"]): SettingsField[] {
  return [
    {
      name: "maxConcurrentTasks",
      label: "Задач одновременно",
      type: "number",
      value: w.maxConcurrentTasks,
      min: 1,
      max: 4,
      hint: "Для MacBook Air M2 — 2. Применяется worker-ом в течение секунды.",
    },
  ];
}
