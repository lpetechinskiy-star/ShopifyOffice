/**
 * Errors raised while executing a task. `retryable` decides whether the
 * queue retries the task (bounded by maxAttempts); `hint` is shown to the user.
 */
export class TaskError extends Error {
  constructor(
    message: string,
    public readonly options: {
      retryable: boolean;
      hint?: string;
      code?: string;
      /** The provider's full error text, shown behind «Подробнее» */
      detail?: string;
    } = { retryable: false },
  ) {
    super(message);
    this.name = "TaskError";
  }
  get retryable() {
    return this.options.retryable;
  }
  get hint() {
    return this.options.hint;
  }
  get detail() {
    return this.options.detail;
  }
  get code() {
    return this.options.code ?? "TASK_ERROR";
  }
}

export class CancelledError extends Error {
  constructor(message = "Задача отменена пользователем") {
    super(message);
    this.name = "CancelledError";
  }
}

export function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "AbortError" || err.name === "TimeoutError")
  );
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
