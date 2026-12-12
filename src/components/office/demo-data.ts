/**
 * DEMO MODE ONLY. Illustrative data used to preview the office animations
 * before real tasks exist. It is never written to the database and the UI
 * marks it with a visible "DEMO" label everywhere it is shown.
 */
import type { OfficeSnapshot, TaskSummary } from "@/lib/data/types";

function task(
  id: string,
  agentId: string,
  title: string,
  progress: number,
  step: string | null,
  status: TaskSummary["status"] = "running",
): TaskSummary {
  const now = new Date().toISOString();
  return {
    id,
    title,
    status,
    priority: 1,
    progress,
    currentStep: step,
    agentId,
    error: null,
    createdAt: now,
    startedAt: now,
    completedAt: status === "completed" ? now : null,
  };
}

export function buildDemoSnapshot(tick: number): OfficeSnapshot {
  const p = (base: number) => Math.min(99, (base + tick * 3) % 100);
  const hunter = task(
    "demo-1",
    "product-hunter",
    "[ДЕМО] Поиск товаров: уход за питомцами",
    p(34),
    "[ДЕМО] Анализ отзывов кандидатов",
  );
  const analyst = task(
    "demo-2",
    "market-analyst",
    "[ДЕМО] Анализ конкурентов: корректор осанки",
    p(62),
    "[ДЕМО] Сравнение цен конкурентов",
  );
  const ads = task(
    "demo-3",
    "ad-strategist",
    "[ДЕМО] Хуки для TikTok",
    p(12),
    "[ДЕМО] Варианты хуков",
  );
  const now = Date.now();
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();

  return {
    generatedAt: new Date().toISOString(),
    demo: true,
    health: {
      checkedAt: new Date().toISOString(),
      overall: "operational",
      overallSummary: "ДЕМО",
      components: [],
    },
    agents: [
      {
        id: "product-hunter",
        enabled: true,
        activity: "working",
        activeTask: hunter,
        queuedCount: 1,
        pendingApprovals: 0,
      },
      {
        id: "market-analyst",
        enabled: true,
        activity: "working",
        activeTask: analyst,
        queuedCount: 0,
        pendingApprovals: 0,
      },
      {
        id: "supplier-manager",
        enabled: true,
        activity: "waiting_approval",
        activeTask: null,
        queuedCount: 0,
        pendingApprovals: 1,
      },
      {
        id: "ad-strategist",
        enabled: true,
        activity: "working",
        activeTask: ads,
        queuedCount: 0,
        pendingApprovals: 0,
      },
      {
        id: "profit-analyst",
        enabled: true,
        activity: "queued",
        activeTask: null,
        queuedCount: 2,
        pendingApprovals: 0,
      },
      {
        id: "store-manager",
        enabled: true,
        activity: "idle",
        activeTask: null,
        queuedCount: 0,
        pendingApprovals: 0,
      },
    ],
    kpis: {
      activeAgents: 3,
      enabledAgents: 6,
      tasksToday: 9,
      completedToday: 4,
      completedTotal: 4,
      failedToday: 0,
      healthyComponents: 4,
      totalComponents: 4,
    },
    workflows: [
      {
        id: "demo-wf",
        title: "[ДЕМО] Найти товары для дома с круглогодичным спросом",
        status: "running",
        progress: 43,
        steps: 7,
        doneSteps: 3,
        createdAt: ago(18),
      },
    ],
    screen: {
      workingTasks: [
        { ...hunter, agentName: "Mira" },
        { ...analyst, agentName: "Theo" },
        { ...ads, agentName: "Luna" },
      ],
      queuedCount: 3,
      activeAgents: 3,
      recentCompleted: [
        {
          ...task(
            "demo-4",
            "profit-analyst",
            "[ДЕМО] Юнит-экономика: LED-зеркало",
            100,
            null,
            "completed",
          ),
          completedAt: ago(12),
          agentName: "Felix",
        },
        {
          ...task(
            "demo-5",
            "store-manager",
            "[ДЕМО] Чек-лист запуска магазина",
            100,
            null,
            "completed",
          ),
          completedAt: ago(40),
          agentName: "Nora",
        },
      ],
      products: {
        total: 7,
        latest: [
          {
            id: "demo-p1",
            name: "[ДЕМО] Самоочищающаяся щётка для питомцев",
            status: "promising",
            researchedAt: ago(25),
          },
        ],
      },
      pendingApprovals: 1,
      failedLast24h: 0,
      llmLimitUntil: null,
      // demo only: an illustrative day, labelled ДЕМО on the board
      trends: {
        working: [1, 0, 0, 0, 1, 2, 3, 2, 4, 3, 2, 3],
        queued: [2, 1, 0, 0, 1, 3, 4, 3, 5, 4, 3, 3],
        approvals: [0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1],
        failed: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      },
      errors: [],
      warnings: [
        {
          id: "demo-w1",
          message: "[ДЕМО] Поставщик: письмо ждёт подтверждения",
        },
      ],
    },
  };
}
