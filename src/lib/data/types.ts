/**
 * Serializable DTOs shared by server data loaders, API routes and client
 * components. Dates are ISO strings.
 */
import type { AgentActivity } from "@/lib/domain/agent-status";
import type { SystemHealth } from "@/lib/domain/health";
import type { TaskStatus } from "@/lib/domain/task";
import type { AgentId } from "@/lib/agents/registry";

export interface TaskSummary {
  id: string;
  title: string;
  status: TaskStatus;
  priority: number;
  progress: number;
  currentStep: string | null;
  agentId: string | null;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface AgentOverview {
  id: AgentId;
  enabled: boolean;
  activity: AgentActivity;
  activeTask: TaskSummary | null;
  queuedCount: number;
  pendingApprovals: number;
}

export interface WallScreenData {
  workingTasks: (TaskSummary & { agentName: string | null })[];
  queuedCount: number;
  activeAgents: number;
  recentCompleted: (TaskSummary & { agentName: string | null })[];
  products: {
    total: number;
    latest: {
      id: string;
      name: string;
      status: string;
      researchedAt: string;
    }[];
  };
  pendingApprovals: number;
  failedLast24h: number;
  /**
   * Activity over the last 24 hours in 12 two-hour buckets, oldest first:
   * tasks started, tasks queued, approvals requested, tasks failed.
   */
  trends: {
    working: number[];
    queued: number[];
    approvals: number[];
    failed: number[];
  };
  errors: { id: string; message: string; at: string; source: string }[];
  warnings: { id: string; message: string }[];
  /** The worker is waiting out Gemini's rate limit until then (ISO), or null. */
  llmLimitUntil: string | null;
}

export interface OverviewKpis {
  activeAgents: number;
  enabledAgents: number;
  tasksToday: number;
  completedToday: number;
  completedTotal: number;
  failedToday: number;
  /** Components in state "ok" out of all checked */
  healthyComponents: number;
  totalComponents: number;
}

export interface WorkflowSummary {
  id: string;
  title: string;
  status: TaskStatus;
  progress: number;
  steps: number;
  doneSteps: number;
  createdAt: string;
}

export interface OfficeSnapshot {
  generatedAt: string;
  demo: boolean;
  agents: AgentOverview[];
  screen: WallScreenData;
  health: SystemHealth;
  kpis: OverviewKpis;
  workflows: WorkflowSummary[];
}

export interface AgentStats {
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  /** completed / (completed + failed), null when nothing finished yet */
  successRate: number | null;
  avgDurationMs: number | null;
}

export interface SourceSummary {
  id: string;
  url: string;
  title: string | null;
  method: string;
  reliability: string;
  retrievedAt: string;
}

export interface AgentDetail {
  overview: AgentOverview;
  settings: {
    enabled: boolean;
    temperature: number | null;
    maxRetries: number;
    notes: string;
    updatedAt: string;
  };
  queue: TaskSummary[];
  history: TaskSummary[];
  results: (TaskSummary & { resultPreview: string | null })[];
  sources: SourceSummary[];
  errors: {
    id: string;
    message: string;
    at: string;
    taskId: string | null;
    taskTitle: string | null;
  }[];
  stats: AgentStats;
}
