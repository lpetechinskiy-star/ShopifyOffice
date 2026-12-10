/**
 * Product score (0–100), computed deterministically:
 *   70% — average of five criteria assessed by the model (1–5 each)
 *   30% — evidence coverage: 10 points per distinct accessible source (max 3)
 * Without any source the score is capped at 60 so an AI opinion alone can
 * never look like a validated product.
 */
export const CRITERIA = ["problemSolving", "wowEffect", "audienceClarity", "evergreen", "demoability"] as const;
export type Criterion = (typeof CRITERIA)[number];

export const CRITERION_LABEL: Record<Criterion, string> = {
  problemSolving: "Решает проблему",
  wowEffect: "Wow-эффект",
  audienceClarity: "Понятная аудитория",
  evergreen: "Спрос круглый год",
  demoability: "Демонстрируемость",
};

export interface ScoreBreakdown {
  criteria: Record<Criterion, number>;
  sources: number;
  criteriaPoints: number;
  evidencePoints: number;
  capped: boolean;
  total: number;
}

export function computeScore(criteria: Record<Criterion, number>, sources: number): ScoreBreakdown {
  const values = CRITERIA.map((c) => Math.min(5, Math.max(1, Math.round(criteria[c] ?? 1))));
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const criteriaPoints = Math.round(((avg - 1) / 4) * 70);
  const evidencePoints = Math.min(3, Math.max(0, sources)) * 10;
  let total = criteriaPoints + evidencePoints;
  const capped = sources === 0 && total > 60;
  if (capped) total = 60;
  return {
    criteria: Object.fromEntries(CRITERIA.map((c, i) => [c, values[i]])) as Record<Criterion, number>,
    sources,
    criteriaPoints,
    evidencePoints,
    capped,
    total,
  };
}
