"use client";

import { guardAction } from "@/lib/guard-action";
import { useActionState } from "react";
import { KeyRound, LoaderCircle } from "lucide-react";
import { saveGeminiKeyAction, type KeyState } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * The Gemini API key field. The key goes to the server once and stays in the
 * local database; the page only ever gets back its last 4 characters.
 */
export function GeminiKeyForm({
  mask,
  fromEnv,
}: {
  mask: string | null;
  fromEnv: boolean;
}) {
  const [state, action, pending] = useActionState<KeyState, FormData>(
    guardAction(saveGeminiKeyAction),
    { ok: false, message: null, mask },
  );
  const shown = state.mask;
  return (
    <form action={action} className="space-y-1.5" data-testid="gemini-key">
      <label className="block">
        <span className="mb-1 block text-[12px] text-muted-foreground">
          API-ключ Gemini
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
                : "Вставьте ключ из aistudio.google.com"
            }
            className="font-mono text-[13px]"
            data-testid="gemini-key-input"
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
          ? `Ключ ${shown} задан в .env.local (GEMINI_API_KEY).`
          : shown
            ? `Сохранён ключ ${shown}. Хранится только в локальной базе на этом компьютере.`
            : "Бесплатный ключ: aistudio.google.com → Get API key. Хранится только в локальной базе."}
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
