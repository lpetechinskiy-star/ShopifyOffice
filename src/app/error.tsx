"use client";

import { useEffect } from "react";
import { ErrorPanel } from "@/components/common/error-panel";

/** Route-level error boundary: shows the error instead of a blank screen. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[ui] route error", error);
  }, [error]);

  const dbProblem = /no such table|database|SQLITE/i.test(error.message);
  return (
    <div className="mx-auto max-w-xl py-16">
      <ErrorPanel
        title={dbProblem ? "Ошибка базы данных" : "Не удалось отобразить страницу"}
        message={dbProblem ? "Приложение не смогло прочитать локальную базу SQLite." : error.message || "Неизвестная ошибка."}
        hint={dbProblem ? "Выполните npm run db:migrate и перезапустите приложение." : error.digest ? `digest: ${error.digest}` : null}
        onRetry={reset}
      />
    </div>
  );
}
