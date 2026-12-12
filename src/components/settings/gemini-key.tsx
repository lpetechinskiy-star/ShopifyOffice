"use client";

import { guardAction } from "@/lib/guard-action";
import { useActionState } from "react";
import { KeyRound, LoaderCircle } from "lucide-react";
import { saveApiKeyAction, type KeyState } from "@/app/actions/settings";
import type { SecretName } from "@/server/ai/secrets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface KeyFieldText {
  label: string;
  env: string;
  placeholder: string;
  help: string;
}

export const KEY_TEXT: Record<SecretName, KeyFieldText> = {
  gemini: {
    label: "API-ключ Gemini",
    env: "GEMINI_API_KEY",
    placeholder: "Вставьте ключ из aistudio.google.com",
    help: "Бесплатный ключ: aistudio.google.com → Get API key.",
  },
  tavily: {
    label: "API-ключ Tavily",
    env: "TAVILY_API_KEY",
    placeholder: "tvly-…",
    help: "Ключ: app.tavily.com (бесплатно 1000 кредитов в месяц).",
  },
  cj: {
    label: "API-ключ CJ Dropshipping",
    env: "CJ_API_KEY",
    placeholder: "Ключ из CJ: Developer → API Key",
    help: "Бесплатный аккаунт cjdropshipping.com → Developer → API Key.",
  },
};

/**
 * An API key field (Gemini, Tavily, CJ). The key goes to the server once and
 * stays in the local database; the page only ever gets back its last 4
 * characters.
 */
export function ApiKeyForm({
  service,
  mask,
  fromEnv,
}: {
  service: SecretName;
  mask: string | null;
  fromEnv: boolean;
}) {
  const text = KEY_TEXT[service];
  const [state, action, pending] = useActionState<KeyState, FormData>(
    guardAction(saveApiKeyAction.bind(null, service)),
    { ok: false, message: null, mask },
  );
  const shown = state.mask;
  return (
    <form action={action} className="space-y-1.5" data-testid={`${service}-key`}>
      <label className="block">
        <span className="mb-1 block text-[12px] text-muted-foreground">
          {text.label}
        </span>
        <div className="flex gap-2">
          <Input
            name="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            disabled={fromEnv}
            placeholder={
              shown
                ? `Сохранён ${shown}`
                : text.placeholder
            }
            className="font-mono text-[13px]"
            data-testid={`${service}-key-input`}
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={pending || fromEnv}
          >
            {pending ? <LoaderCircle className="animate-spin" /> : <KeyRound />}{" "}
            Сохранить
          </Button>
          {shown && !fromEnv && (
            <Button
              type="submit"
              size="sm"
              variant="ghost"
              name="remove"
              value="1"
              disabled={pending}
            >
              Удалить
            </Button>
          )}
        </div>
      </label>
      <p className="text-[11.5px] text-muted-foreground">
        {fromEnv
          ? `Ключ ${shown} задан в .env.local (${text.env}).`
          : shown
            ? `Сохранён ключ ${shown}. Хранится только в локальной базе на этом компьютере.`
            : `${text.help} Хранится только в локальной базе.`}
      </p>
      {state.message && (
        <p
          role="status"
          className={cn(
            "text-[12.5px]",
            state.ok ? "text-brand" : "text-status-error",
          )}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export function GeminiKeyForm(props: { mask: string | null; fromEnv: boolean }) {
  return <ApiKeyForm service="gemini" {...props} />;
}
