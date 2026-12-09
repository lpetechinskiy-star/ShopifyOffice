import { describe, expect, it } from "vitest";
import { deriveAgentActivity, type AgentActivityInput } from "@/lib/domain/agent-status";

const base: AgentActivityInput = {
  enabled: true,
  workingTasks: 0,
  queuedTasks: 0,
  waitingApprovalTasks: 0,
  pendingApprovals: 0,
  lastFinishedStatus: null,
};

describe("deriveAgentActivity", () => {
  it("is idle with no tasks", () => {
    expect(deriveAgentActivity(base)).toBe("idle");
  });

  it("is working only when a task is actually working", () => {
    expect(deriveAgentActivity({ ...base, workingTasks: 1 })).toBe("working");
    expect(deriveAgentActivity({ ...base, queuedTasks: 3 })).toBe("queued");
  });

  it("keeps showing real work even if the agent was disabled meanwhile", () => {
    expect(deriveAgentActivity({ ...base, enabled: false, workingTasks: 1 })).toBe("working");
  });

  it("prioritises approvals over the queue", () => {
    expect(deriveAgentActivity({ ...base, queuedTasks: 2, pendingApprovals: 1 })).toBe("waiting_approval");
    expect(deriveAgentActivity({ ...base, waitingApprovalTasks: 1 })).toBe("waiting_approval");
  });

  it("reports disabled agents without work", () => {
    expect(deriveAgentActivity({ ...base, enabled: false, queuedTasks: 2 })).toBe("disabled");
  });

  it("flags a failed last task, but not a cancelled one", () => {
    expect(deriveAgentActivity({ ...base, lastFinishedStatus: "failed" })).toBe("error");
    expect(deriveAgentActivity({ ...base, lastFinishedStatus: "cancelled" })).toBe("idle");
    expect(deriveAgentActivity({ ...base, lastFinishedStatus: "completed" })).toBe("idle");
  });
});
