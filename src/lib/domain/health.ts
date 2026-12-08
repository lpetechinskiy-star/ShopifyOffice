export type HealthState = "ok" | "warning" | "offline" | "error" | "not_configured";

export interface ComponentHealth {
  id: "database" | "ollama" | "worker" | "browser";
  label: string;
  state: HealthState;
  summary: string;
  /** What the user can do about it */
  hint?: string;
  details?: Record<string, string | number | boolean | string[] | null>;
}

export type OverallState = "operational" | "degraded" | "down";

export interface SystemHealth {
  checkedAt: string;
  overall: OverallState;
  overallSummary: string;
  components: ComponentHealth[];
}

export function deriveOverall(components: ComponentHealth[]): { overall: OverallState; summary: string } {
  const dbState = components.find((c) => c.id === "database")?.state;
  if (dbState !== "ok") {
    return { overall: "down", summary: "База данных недоступна — приложение не может сохранять данные." };
  }
  const problems = components.filter((c) => c.state !== "ok");
  if (problems.length === 0) return { overall: "operational", summary: "Все компоненты работают." };
  return {
    overall: "degraded",
    summary: `Требуют внимания: ${problems.map((p) => p.label).join(", ")}.`,
  };
}
