"use client";

/** Last-resort boundary for errors in the root layout itself. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ru">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 48, background: "#f8f7f4", color: "#1f1f24" }}>
        <h1 style={{ fontSize: 18, fontWeight: 600 }}>Приложение столкнулось с критической ошибкой</h1>
        <p style={{ fontSize: 14, opacity: 0.8 }}>{error.message || "Неизвестная ошибка"}</p>
        <button
          onClick={reset}
          style={{ marginTop: 16, padding: "8px 14px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer" }}
        >
          Перезагрузить
        </button>
      </body>
    </html>
  );
}
