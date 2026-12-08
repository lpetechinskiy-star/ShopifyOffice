/**
 * Centralised error shape. Every API error returns a human-readable message
 * and, where possible, a hint on how to fix it — errors are never swallowed.
 */
export interface ApiErrorBody {
  error: { code: string; message: string; hint?: string };
}

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 500,
    public readonly hint?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function toApiError(err: unknown): { status: number; body: ApiErrorBody } {
  if (err instanceof AppError) {
    return { status: err.status, body: { error: { code: err.code, message: err.message, hint: err.hint } } };
  }
  const message = err instanceof Error ? err.message : String(err);
  if (/no such table|does not exist in the current database/i.test(message)) {
    return {
      status: 503,
      body: { error: { code: "DB_SCHEMA_MISSING", message: "Схема базы данных не применена.", hint: "Выполните: npm run db:migrate" } },
    };
  }
  if (/Database unavailable|SQLITE_CANTOPEN|unable to open database/i.test(message)) {
    return {
      status: 503,
      body: { error: { code: "DB_UNAVAILABLE", message: "База данных недоступна.", hint: "Проверьте DATABASE_URL и папку data/." } },
    };
  }
  console.error("[api] unexpected error", err);
  return { status: 500, body: { error: { code: "INTERNAL", message: "Внутренняя ошибка сервера.", hint: message.slice(0, 200) } } };
}

export function jsonError(err: unknown): Response {
  const { status, body } = toApiError(err);
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
