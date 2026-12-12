import { splitError } from "@/lib/error-text";

/**
 * A task error: the short Russian text, and the provider's full text (or
 * any long message) behind «Подробнее» instead of being cut off.
 */
export function ErrorText({ text }: { text: string }) {
  const { summary, detail } = splitError(text);
  return (
    <div className="mt-0.5 space-y-1.5" data-testid="error-text">
      <p className="break-words">{summary}</p>
      {detail && (
        <details className="group" data-testid="error-detail">
          <summary className="cursor-pointer text-[12px] text-muted-foreground select-none hover:text-foreground">
            Подробнее
          </summary>
          <pre className="mt-1.5 max-h-72 overflow-auto rounded-md bg-background/60 p-2 font-mono text-[11.5px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
            {detail}
          </pre>
        </details>
      )}
    </div>
  );
}
