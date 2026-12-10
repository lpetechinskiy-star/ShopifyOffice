import { describe, expect, it } from "vitest";
import { deriveOverall, type ComponentHealth } from "@/lib/domain/health";
import { parseTaskStatus } from "@/lib/domain/task";
import { AGENTS, AGENT_IDS, TOOLS, isAgentId } from "@/lib/agents/registry";
import { formatDuration, formatPercent } from "@/lib/format";

const c = (id: ComponentHealth["id"], state: ComponentHealth["state"]): ComponentHealth => ({ id, label: id, state, summary: "" });

describe("deriveOverall", () => {
  it("is down without a database", () => {
    expect(deriveOverall([c("database", "error"), c("ollama", "ok")]).overall).toBe("down");
  });
  it("is degraded when any component is not ok", () => {
    const r = deriveOverall([c("database", "ok"), c("ollama", "offline")]);
    expect(r.overall).toBe("degraded");
    expect(r.summary).toContain("ollama");
  });
  it("is operational when everything is ok", () => {
    expect(deriveOverall([c("database", "ok"), c("ollama", "ok"), c("worker", "ok")]).overall).toBe("operational");
  });
});

describe("parseTaskStatus", () => {
  it("accepts known statuses and rejects unknown ones loudly", () => {
    expect(parseTaskStatus("waiting_approval")).toBe("waiting_approval");
    expect(() => parseTaskStatus("done")).toThrow(/Неизвестный статус задачи/);
  });
});

describe("agent registry", () => {
  it("defines exactly six unique agents", () => {
    expect(AGENTS).toHaveLength(6);
    expect(new Set(AGENTS.map((a) => a.id)).size).toBe(6);
    expect(AGENTS.map((a) => a.id)).toEqual([...AGENT_IDS]);
  });
  it("only grants tools that exist", () => {
    for (const a of AGENTS) for (const t of a.allowedTools) expect(TOOLS[t]).toBeDefined();
  });
  it("lets only approval-capable agents request external actions", () => {
    expect(AGENTS.find((a) => a.id === "profit-analyst")!.allowedTools).not.toContain("approval.request");
  });
  it("validates ids", () => {
    expect(isAgentId("market-analyst")).toBe(true);
    expect(isAgentId("ceo")).toBe(false);
  });
});

describe("format helpers", () => {
  it("formats empty values as a dash instead of inventing numbers", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatPercent(null)).toBe("—");
  });
  it("formats durations and percentages", () => {
    expect(formatDuration(1500)).toBe("2 с");
    expect(formatDuration(125_000)).toBe("2 мин 5 с");
    expect(formatPercent(0.756)).toBe("76%");
  });
});
